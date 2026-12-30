import type { StockTransactionType } from '@e-stock/contracts';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import type { Database } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocations } from '../locations/location-access.js';

/** Entries for the same product wait for each other, so allow more than Prisma's few seconds. */
export const STOCK_TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 15_000 };

/** The quantity to add or take away, or the quantity that must remain after a count. */
export type StockChange = { by: Prisma.Decimal } | { to: Prisma.Decimal };

export interface StockLine {
  locationId: string;
  productId: string;
  change: StockChange;
}

export interface StockPosting {
  type: StockTransactionType;
  requestKey: string;
  reference: string | null;
  reason: string | null;
  reversalOfId?: string;
  /** The transfer that this posting sends or receives. */
  transferId?: string;
  purchaseId?: string;
  saleId?: string;
  /** At most one line for each product at a location. */
  lines: StockLine[];
}

type BalanceKey = Pick<StockLine, 'locationId' | 'productId'>;

/** Every posting locks its rows in this order, so that two postings never wait for each other. */
function compareKeys(a: BalanceKey, b: BalanceKey): number {
  return a.locationId.localeCompare(b.locationId) || a.productId.localeCompare(b.productId);
}

/**
 * The only code that changes stock. Transfers, purchases and sales post through it inside their own
 * transaction, so that a document and its stock are saved together.
 */
@Injectable()
export class StockLedger {
  /** Saves an entry, its movements and the new balances. Throws when any rule is broken. */
  async post(
    database: Database,
    membership: ActiveMembership,
    posting: StockPosting,
  ): Promise<string> {
    const { type, requestKey, reference, reason, lines } = posting;
    const { companyId } = membership;
    const ordered = lines.toSorted(compareKeys);
    const usable = await this.lockPlacesAndProducts(database, membership, ordered);

    const movements = [];
    for (const line of ordered) {
      const { locationId, productId } = line;
      const { current, isNew } = await this.lockBalance(database, companyId, line);
      if (type === 'OPENING_BALANCE' && !isNew) {
        throw new AppException(
          'OPENING_STOCK_EXISTS',
          HttpStatus.CONFLICT,
          'This product already has stock history at this location.',
        );
      }
      const balanceAfter = 'to' in line.change ? line.change.to : current.plus(line.change.by);
      const quantityChange = balanceAfter.minus(current);
      if (quantityChange.isZero()) {
        throw new AppException(
          'STOCK_UNCHANGED',
          HttpStatus.CONFLICT,
          'The counted quantity equals the recorded quantity.',
        );
      }
      if (balanceAfter.isNegative()) {
        throw new AppException(
          'INSUFFICIENT_STOCK',
          HttpStatus.CONFLICT,
          'There is not enough stock at this location.',
        );
      }
      // Goods on the way were in stock before, so they may arrive even if the product is retired.
      const isNewStock = quantityChange.isPositive() && type !== 'TRANSFER_IN';
      if (isNewStock && !usable(line)) {
        throw new AppException(
          'STOCK_NOT_IN_USE',
          HttpStatus.CONFLICT,
          'This product or location is not in use, so it accepts no new stock.',
        );
      }
      movements.push({ locationId, productId, quantityChange, balanceAfter });
    }

    // Taken after the locks, so that the history of a balance is in the order it happened.
    const postedAt = new Date();
    const { id: transactionId } = await database.stockTransaction.create({
      data: {
        companyId,
        type,
        requestKey,
        reference,
        reason,
        reversalOfId: posting.reversalOfId ?? null,
        transferId: posting.transferId ?? null,
        purchaseId: posting.purchaseId ?? null,
        saleId: posting.saleId ?? null,
        postedById: membership.id,
        postedAt,
      },
    });
    await database.stockMovement.createMany({
      data: movements.map((movement) => ({ ...movement, companyId, transactionId, postedAt })),
    });
    for (const { locationId, productId, balanceAfter } of movements) {
      await database.stockBalance.update({
        where: { locationId_productId: { locationId, productId }, companyId },
        data: { quantity: balanceAfter },
      });
    }
    return transactionId;
  }

  /**
   * Stops others from taking the locations and products out of use until this posting is saved.
   * Returns whether a line may receive stock.
   */
  private async lockPlacesAndProducts(
    database: Database,
    membership: ActiveMembership,
    lines: StockLine[],
  ): Promise<(line: StockLine) => boolean> {
    const { companyId } = membership;
    const locationIds = [...new Set(lines.map(({ locationId }) => locationId))];
    const productIds = [...new Set(lines.map(({ productId }) => productId))];
    await database.$queryRaw`
      SELECT id FROM stock_locations
      WHERE company_id = ${companyId}::uuid AND id = ANY(${locationIds}::uuid[])
      ORDER BY id FOR SHARE`;
    await database.$queryRaw`
      SELECT id FROM products
      WHERE company_id = ${companyId}::uuid AND id = ANY(${productIds}::uuid[])
      ORDER BY id FOR SHARE`;

    const locations = await database.stockLocation.findMany({
      where: { ...visibleLocations(membership), id: { in: locationIds } },
      select: { id: true, status: true },
    });
    const products = await database.product.findMany({
      where: { companyId, id: { in: productIds } },
      select: { id: true, status: true },
    });
    if (locations.length < locationIds.length || products.length < productIds.length) {
      throw new NotFoundException('This product or location is not available to you.');
    }
    const inUse = new Set(
      [...locations, ...products].filter(({ status }) => status === 'ACTIVE').map(({ id }) => id),
    );
    return ({ locationId, productId }) => inUse.has(locationId) && inUse.has(productId);
  }

  /** Creates the balance when this is the first movement, and locks it until the entry is saved. */
  private async lockBalance(
    database: Database,
    companyId: string,
    { locationId, productId }: BalanceKey,
  ): Promise<{ current: Prisma.Decimal; isNew: boolean }> {
    const { count } = await database.stockBalance.createMany({
      data: [{ companyId, locationId, productId }],
      skipDuplicates: true,
    });
    const [row] = await database.$queryRaw<{ quantity: Prisma.Decimal }[]>`
      SELECT quantity FROM stock_balances
      WHERE location_id = ${locationId}::uuid AND product_id = ${productId}::uuid
      FOR UPDATE`;
    if (!row) {
      throw new Error('The stock balance is missing after it was created.');
    }
    return { current: new Prisma.Decimal(row.quantity), isNew: count === 1 };
  }
}

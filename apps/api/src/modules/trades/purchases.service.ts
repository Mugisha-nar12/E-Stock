import { randomUUID } from 'node:crypto';
import {
  PAGE_SIZE,
  roleHasPermission,
  validationMessages,
  type NewTrade,
  type Page,
  type Trade,
  type TradeDetails,
  type TradeQuery,
} from '@e-stock/contracts';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { purchaseReference } from '../../common/references.js';
import { isUniqueViolation } from '../../database/errors.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import { Prisma, type Product } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocations } from '../locations/location-access.js';
import { findShortages, refuseItems } from '../stock/item-checks.js';
import { STOCK_TRANSACTION_OPTIONS, StockLedger } from '../stock/stock-ledger.js';
import {
  lockLocation,
  lockProducts,
  requireContactInUse,
  requirePastDate,
} from './trade-checks.js';
import { priceItems, type TradeLine } from './trade-lines.js';
import { saveOnce } from './trade-request.js';
import { itemProduct, named, person, toDate, toDetails, toItem, toTrade } from './trade-view.js';

const summary = {
  location: named,
  supplier: named,
  createdBy: person,
  _count: { select: { items: true } },
} satisfies Prisma.PurchaseInclude;

const details = {
  ...summary,
  cancelledBy: person,
  items: { include: { product: itemProduct }, orderBy: { position: 'asc' } },
} satisfies Prisma.PurchaseInclude;

type PurchaseRecord = Prisma.PurchaseGetPayload<{ include: typeof summary }>;

function namesOf({ number, supplier, purchaseDate }: PurchaseRecord) {
  return { reference: purchaseReference(number), contact: supplier, date: purchaseDate };
}

function toConflict(error: unknown): unknown {
  if (isUniqueViolation(error, 'purchases_one_per_invoice')) {
    return new AppException(
      'INVOICE_ALREADY_RECORDED',
      HttpStatus.CONFLICT,
      'A purchase with this invoice number from this supplier already exists.',
    );
  }
  return error;
}

/** Purchases add their products to the stock and set the price at which the stock is valued. */
@Injectable()
export class PurchasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedger,
    private readonly audit: AuditService,
  ) {}

  /** The latest date first. */
  async list(
    membership: ActiveMembership,
    { status, locationId, page }: TradeQuery,
  ): Promise<Page<Trade>> {
    const where = {
      companyId: membership.companyId,
      location: { ...visibleLocations(membership), ...(locationId && { id: locationId }) },
      ...(status && { status }),
    } satisfies Prisma.PurchaseWhereInput;
    const [purchases, total] = await this.prisma.$transaction([
      this.prisma.purchase.findMany({
        where,
        include: summary,
        orderBy: [{ purchaseDate: 'desc' }, { number: 'desc' }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.purchase.count({ where }),
    ]);
    return { items: purchases.map((record) => toTrade(record, namesOf(record))), total };
  }

  async get(membership: ActiveMembership, purchaseId: string): Promise<TradeDetails> {
    const { companyId, role } = membership;
    const purchase = await this.prisma.purchase.findFirst({
      where: { id: purchaseId, companyId, location: visibleLocations(membership) },
      include: details,
    });
    if (!purchase) {
      throw new NotFoundException('There is no such purchase at your locations.');
    }
    return toDetails(
      purchase,
      namesOf(purchase),
      purchase.items.map((item) => toItem(item, item.unitCost)),
      roleHasPermission(role, 'purchases.manage'),
    );
  }

  /** Saves the purchase and its stock together. Returns the ID of the purchase. */
  confirm(membership: ActiveMembership, actorUserId: string, purchase: NewTrade): Promise<string> {
    return saveOnce(
      purchase,
      () => this.findSaved(membership, purchase.requestKey),
      async () => {
        try {
          return await this.prisma.$transaction(
            (database) => this.create(database, membership, actorUserId, purchase),
            STOCK_TRANSACTION_OPTIONS,
          );
        } catch (error) {
          throw toConflict(error);
        }
      },
    );
  }

  /** Takes the products out of the stock again. Refused when some of them have already left. */
  async cancel(
    membership: ActiveMembership,
    actorUserId: string,
    purchaseId: string,
    reason: string,
  ): Promise<void> {
    const { companyId } = membership;
    await this.prisma.$transaction(async (database) => {
      const purchase = await this.lockForCancel(database, membership, purchaseId);
      const { items, locationId, number, stockEntryId } = purchase;
      await lockLocation(database, membership, locationId);
      const products = await lockProducts(database, companyId, items);
      const shortages = await findShortages(database, companyId, locationId, items);
      if (shortages.size > 0) {
        throw new AppException(
          'PURCHASE_STOCK_USED',
          HttpStatus.CONFLICT,
          'Some of the products from this purchase have already left the location.',
        );
      }

      await this.ledger.post(database, membership, {
        type: 'REVERSAL',
        // The lock and the status of the purchase already stop a second reversal.
        requestKey: randomUUID(),
        reference: purchaseReference(number),
        reason,
        reversalOfId: stockEntryId,
        lines: items.map(({ productId, quantity }) => ({
          locationId,
          productId,
          change: { by: quantity.negated() },
        })),
      });
      for (const { productId, unitCost, replacedPrice } of items) {
        // A price that changed again since this purchase stays as it is.
        if (replacedPrice && products.get(productId)?.purchasePrice.equals(unitCost)) {
          await this.setPurchasePrice(database, companyId, productId, replacedPrice);
        }
      }
      await database.purchase.update({
        where: { id: purchaseId, companyId },
        data: {
          status: 'CANCELLED',
          cancelledById: membership.id,
          cancelledAt: new Date(),
          cancelReason: reason,
        },
      });
      await this.audit.record(database, {
        action: 'purchase.cancelled',
        actorUserId,
        companyId,
        entityType: 'purchase',
        entityId: purchaseId,
        metadata: { reason },
      });
    }, STOCK_TRANSACTION_OPTIONS);
  }

  private async create(
    database: Database,
    membership: ActiveMembership,
    actorUserId: string,
    purchase: NewTrade,
  ): Promise<string> {
    const { companyId } = membership;
    const { locationId, contactId, date, invoiceNumber, note, requestKey } = purchase;
    const { lines, total } = priceItems(purchase.items);
    await requirePastDate(database, companyId, purchase);
    if (contactId) {
      requireContactInUse(
        await database.supplier.findUnique({ where: { id: contactId, companyId } }),
      );
    }
    await lockLocation(database, membership, locationId);
    const products = await lockProducts(database, companyId, lines);
    refuseItems(
      lines,
      validationMessages.notInUse,
      ({ productId }) => products.get(productId)?.status !== 'ACTIVE',
    );

    const purchaseDate = toDate(date);
    const newest = await this.findNewest(database, companyId, lines, purchaseDate);
    // Locks the company row until the end, so that two purchases get different numbers.
    const { lastPurchaseNumber: number } = await database.company.update({
      where: { id: companyId },
      data: { lastPurchaseNumber: { increment: 1 } },
    });
    const { id } = await database.purchase.create({
      data: {
        companyId,
        number,
        locationId,
        supplierId: contactId,
        invoiceNumber,
        purchaseDate,
        total,
        note,
        createdById: membership.id,
        requestKey,
      },
    });
    await database.purchaseItem.createMany({
      data: lines.map(({ unitPrice, ...line }) => ({
        ...line,
        companyId,
        purchaseId: id,
        unitCost: unitPrice,
        replacedPrice: newest.has(line.productId)
          ? (products.get(line.productId)?.purchasePrice ?? null)
          : null,
      })),
    });
    await this.ledger.post(database, membership, {
      type: 'PURCHASE',
      requestKey: randomUUID(),
      reference: purchaseReference(number),
      reason: null,
      purchaseId: id,
      lines: lines.map(({ productId, quantity }) => ({
        locationId,
        productId,
        change: { by: quantity },
      })),
    });
    for (const { productId, unitPrice } of lines) {
      if (newest.has(productId)) {
        await this.setPurchasePrice(database, companyId, productId, unitPrice);
      }
    }
    await this.audit.record(database, {
      action: 'purchase.confirmed',
      actorUserId,
      companyId,
      entityType: 'purchase',
      entityId: id,
      metadata: { total },
    });
    return id;
  }

  /**
   * The products for which this is the newest purchase, so that it sets their price. An old invoice
   * that is entered late does not.
   */
  private async findNewest(
    database: Database,
    companyId: string,
    lines: TradeLine[],
    purchaseDate: Date,
  ): Promise<Set<string>> {
    const ids = lines.map(({ productId }) => productId);
    const newer = await database.purchaseItem.findMany({
      where: {
        companyId,
        productId: { in: ids },
        purchase: { status: 'CONFIRMED', purchaseDate: { gt: purchaseDate } },
      },
      select: { productId: true },
      distinct: ['productId'],
    });
    const older = new Set(newer.map(({ productId }) => productId));
    return new Set(ids.filter((id) => !older.has(id)));
  }

  private async setPurchasePrice(
    database: Database,
    companyId: string,
    productId: string,
    purchasePrice: Product['purchasePrice'],
  ): Promise<void> {
    await database.product.update({ where: { id: productId, companyId }, data: { purchasePrice } });
  }

  private async findSaved({ id: createdById }: ActiveMembership, requestKey: string) {
    const saved = await this.prisma.purchase.findUnique({
      where: { createdById_requestKey: { createdById, requestKey } },
      include: { items: { orderBy: { position: 'asc' } } },
    });
    return (
      saved && {
        ...saved,
        contactId: saved.supplierId,
        date: saved.purchaseDate,
        items: saved.items.map(({ unitCost, ...item }) => ({ ...item, unitPrice: unitCost })),
      }
    );
  }

  /** Makes others wait until this cancellation is saved, then checks that it is still possible. */
  private async lockForCancel(
    database: Database,
    membership: ActiveMembership,
    purchaseId: string,
  ) {
    const { companyId } = membership;
    await database.$queryRaw`
      SELECT id FROM purchases
      WHERE id = ${purchaseId}::uuid AND company_id = ${companyId}::uuid
      FOR UPDATE`;
    const purchase = await database.purchase.findFirst({
      where: { id: purchaseId, companyId, location: visibleLocations(membership) },
      include: { items: true, stockTransaction: { select: { id: true } } },
    });
    if (!purchase) {
      throw new NotFoundException('There is no such purchase at your locations.');
    }
    if (purchase.status === 'CANCELLED') {
      throw new AppException(
        'ALREADY_CANCELLED',
        HttpStatus.CONFLICT,
        'This purchase is already cancelled.',
      );
    }
    if (!purchase.stockTransaction) {
      throw new Error('The stock entry of this purchase is missing.');
    }
    return { ...purchase, stockEntryId: purchase.stockTransaction.id };
  }
}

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
import { saleReference } from '../../common/references.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import { Prisma, type Product } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocations } from '../locations/location-access.js';
import { refuseItems, requireStock } from '../stock/item-checks.js';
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
  customer: named,
  createdBy: person,
  _count: { select: { items: true } },
} satisfies Prisma.SaleInclude;

const details = {
  ...summary,
  cancelledBy: person,
  items: { include: { product: itemProduct }, orderBy: { position: 'asc' } },
} satisfies Prisma.SaleInclude;

type SaleRecord = Prisma.SaleGetPayload<{ include: typeof summary }>;

function namesOf({ number, customer, saleDate }: SaleRecord) {
  return { reference: saleReference(number), contact: customer, date: saleDate };
}

/** Sales take their products out of the stock, never below zero. */
@Injectable()
export class SalesService {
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
    } satisfies Prisma.SaleWhereInput;
    const [sales, total] = await this.prisma.$transaction([
      this.prisma.sale.findMany({
        where,
        include: summary,
        orderBy: [{ saleDate: 'desc' }, { number: 'desc' }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.sale.count({ where }),
    ]);
    return { items: sales.map((record) => toTrade(record, namesOf(record))), total };
  }

  async get(membership: ActiveMembership, saleId: string): Promise<TradeDetails> {
    const { companyId, role } = membership;
    const sale = await this.prisma.sale.findFirst({
      where: { id: saleId, companyId, location: visibleLocations(membership) },
      include: details,
    });
    if (!sale) {
      throw new NotFoundException('There is no such sale at your locations.');
    }
    return toDetails(
      sale,
      namesOf(sale),
      sale.items.map((item) => toItem(item, item.unitPrice)),
      roleHasPermission(role, 'sales.manage'),
    );
  }

  /** Saves the sale and its stock together. Returns the ID of the sale. */
  confirm(membership: ActiveMembership, actorUserId: string, sale: NewTrade): Promise<string> {
    return saveOnce(
      sale,
      () => this.findSaved(membership, sale.requestKey),
      () =>
        this.prisma.$transaction(
          (database) => this.create(database, membership, actorUserId, sale),
          STOCK_TRANSACTION_OPTIONS,
        ),
    );
  }

  /** Puts the products back in the stock. */
  async cancel(
    membership: ActiveMembership,
    actorUserId: string,
    saleId: string,
    reason: string,
  ): Promise<void> {
    const { companyId } = membership;
    await this.prisma.$transaction(async (database) => {
      const sale = await this.lockForCancel(database, membership, saleId);
      await this.ledger.post(database, membership, {
        type: 'REVERSAL',
        // The lock and the status of the sale already stop a second reversal.
        requestKey: randomUUID(),
        reference: saleReference(sale.number),
        reason,
        reversalOfId: sale.stockEntryId,
        lines: sale.items.map(({ productId, quantity }) => ({
          locationId: sale.locationId,
          productId,
          change: { by: quantity },
        })),
      });
      await database.sale.update({
        where: { id: saleId, companyId },
        data: {
          status: 'CANCELLED',
          cancelledById: membership.id,
          cancelledAt: new Date(),
          cancelReason: reason,
        },
      });
      await this.audit.record(database, {
        action: 'sale.cancelled',
        actorUserId,
        companyId,
        entityType: 'sale',
        entityId: saleId,
        metadata: { reason },
      });
    }, STOCK_TRANSACTION_OPTIONS);
  }

  private async create(
    database: Database,
    membership: ActiveMembership,
    actorUserId: string,
    sale: NewTrade,
  ): Promise<string> {
    const { companyId } = membership;
    const { locationId, contactId, date, invoiceNumber, note, requestKey } = sale;
    const { lines, total } = priceItems(sale.items);
    await requirePastDate(database, companyId, sale);
    if (contactId) {
      requireContactInUse(
        await database.customer.findUnique({ where: { id: contactId, companyId } }),
      );
    }
    await lockLocation(database, membership, locationId);
    const products = await lockProducts(database, companyId, lines);
    this.requireUsualPrices(membership, lines, products);
    await requireStock(database, companyId, locationId, lines);

    // Locks the company row until the end, so that two sales get different numbers.
    const { lastSaleNumber: number } = await database.company.update({
      where: { id: companyId },
      data: { lastSaleNumber: { increment: 1 } },
    });
    const { id } = await database.sale.create({
      data: {
        companyId,
        number,
        locationId,
        customerId: contactId,
        invoiceNumber,
        saleDate: toDate(date),
        total,
        note,
        createdById: membership.id,
        requestKey,
      },
    });
    await database.saleItem.createMany({
      data: lines.map((line) => ({
        ...line,
        companyId,
        saleId: id,
        unitCost: products.get(line.productId)?.purchasePrice ?? 0,
      })),
    });
    await this.ledger.post(database, membership, {
      type: 'SALE',
      requestKey: randomUUID(),
      reference: saleReference(number),
      reason: null,
      saleId: id,
      lines: lines.map(({ productId, quantity }) => ({
        locationId,
        productId,
        change: { by: quantity.negated() },
      })),
    });
    await this.audit.record(database, {
      action: 'sale.confirmed',
      actorUserId,
      companyId,
      entityType: 'sale',
      entityId: id,
      metadata: { total },
    });
    return id;
  }

  /** Employees sell at the selling price of the product. Owners and Managers may agree another. */
  private requireUsualPrices(
    { role }: ActiveMembership,
    lines: TradeLine[],
    products: Map<string, Product>,
  ): void {
    if (roleHasPermission(role, 'sales.manage')) {
      return;
    }
    refuseItems(
      lines,
      validationMessages.priceNotAllowed,
      ({ productId, unitPrice }) => !products.get(productId)?.sellingPrice.equals(unitPrice),
      'unitPrice',
    );
  }

  private async findSaved({ id: createdById }: ActiveMembership, requestKey: string) {
    const saved = await this.prisma.sale.findUnique({
      where: { createdById_requestKey: { createdById, requestKey } },
      include: { items: { orderBy: { position: 'asc' } } },
    });
    return saved && { ...saved, contactId: saved.customerId, date: saved.saleDate };
  }

  /** Makes others wait until this cancellation is saved, then checks that it is still possible. */
  private async lockForCancel(database: Database, membership: ActiveMembership, saleId: string) {
    const { companyId } = membership;
    await database.$queryRaw`
      SELECT id FROM sales
      WHERE id = ${saleId}::uuid AND company_id = ${companyId}::uuid
      FOR UPDATE`;
    const sale = await database.sale.findFirst({
      where: { id: saleId, companyId, location: visibleLocations(membership) },
      include: { items: true, stockTransaction: { select: { id: true } } },
    });
    if (!sale) {
      throw new NotFoundException('There is no such sale at your locations.');
    }
    if (sale.status === 'CANCELLED') {
      throw new AppException(
        'ALREADY_CANCELLED',
        HttpStatus.CONFLICT,
        'This sale is already cancelled.',
      );
    }
    if (!sale.stockTransaction) {
      throw new Error('The stock entry of this sale is missing.');
    }
    return { ...sale, stockEntryId: sale.stockTransaction.id };
  }
}

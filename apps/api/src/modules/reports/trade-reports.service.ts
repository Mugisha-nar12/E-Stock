import {
  REPORT_ROW_LIMIT,
  type TradeProductReport,
  type TradeReport,
  type TradeReportQuery,
} from '@e-stock/contracts';
import { Injectable } from '@nestjs/common';
import { purchaseReference, saleReference } from '../../common/references.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocationIds } from '../locations/location-access.js';

/** Purchases and sales have the same columns under different names. */
const kinds = {
  purchase: {
    reference: purchaseReference,
    trades: Prisma.sql`purchases`,
    day: Prisma.sql`trade.purchase_date`,
    items: Prisma.sql`purchase_items`,
    itemTradeId: Prisma.sql`item.purchase_id`,
    contacts: Prisma.sql`suppliers`,
    contactId: Prisma.sql`trade.supplier_id`,
  },
  sale: {
    reference: saleReference,
    trades: Prisma.sql`sales`,
    day: Prisma.sql`trade.sale_date`,
    items: Prisma.sql`sale_items`,
    itemTradeId: Prisma.sql`item.sale_id`,
    contacts: Prisma.sql`customers`,
    contactId: Prisma.sql`trade.customer_id`,
  },
};
type TradeKind = keyof typeof kinds;

interface Totals {
  rowCount: number;
  grandTotal: Prisma.Decimal;
}

interface TradeRecord extends Totals {
  id: string;
  number: number;
  date: string;
  contactName: string | null;
  locationName: string;
  invoiceNumber: string | null;
  total: Prisma.Decimal;
}

interface ProductRecord extends Totals {
  id: string;
  name: string;
  sku: string;
  unit: string;
  quantity: Prisma.Decimal;
  total: Prisma.Decimal;
}

function toTotals(records: Totals[]) {
  return {
    rowCount: records[0]?.rowCount ?? 0,
    total: records[0]?.grandTotal.toFixed(2) ?? '0.00',
  };
}

/** Which purchases or sales count, by the day on the document. */
function inReport(
  kind: TradeKind,
  membership: ActiveMembership,
  { from, to, locationId }: TradeReportQuery,
): Prisma.Sql {
  return Prisma.sql`
    trade.company_id = ${membership.companyId}::uuid
    AND trade.status = 'CONFIRMED'
    AND ${kinds[kind].day} BETWEEN ${from}::date AND ${to}::date
    AND trade.location_id IN (${visibleLocationIds(membership, locationId)})`;
}

@Injectable()
export class TradeReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The earliest day first, as in a paper book. */
  async trades(
    kind: TradeKind,
    membership: ActiveMembership,
    query: TradeReportQuery,
  ): Promise<TradeReport> {
    const { trades, day, contacts, contactId, reference } = kinds[kind];
    const records = await this.prisma.$queryRaw<TradeRecord[]>`
      SELECT trade.id, trade.number, ${day}::text AS date, contact.name AS "contactName",
        location.name AS "locationName", trade.invoice_number AS "invoiceNumber", trade.total,
        COUNT(*) OVER ()::int AS "rowCount",
        SUM(trade.total) OVER () AS "grandTotal"
      FROM ${trades} trade
      JOIN stock_locations location ON location.id = trade.location_id
      LEFT JOIN ${contacts} contact ON contact.id = ${contactId}
      WHERE ${inReport(kind, membership, query)}
      ORDER BY ${day}, trade.number
      LIMIT ${REPORT_ROW_LIMIT}`;
    return {
      rows: records.map(({ id, number, date, total, ...names }) => ({
        id,
        reference: reference(number),
        date,
        contactName: names.contactName,
        locationName: names.locationName,
        invoiceNumber: names.invoiceNumber,
        total: total.toFixed(2),
      })),
      ...toTotals(records),
    };
  }

  /** Adds up the lines of the same purchases or sales for each product. */
  async products(
    kind: TradeKind,
    membership: ActiveMembership,
    query: TradeReportQuery,
  ): Promise<TradeProductReport> {
    const { trades, items, itemTradeId } = kinds[kind];
    const records = await this.prisma.$queryRaw<ProductRecord[]>`
      SELECT product.id, product.name, product.sku, product.unit,
        SUM(item.quantity) AS quantity,
        SUM(item.line_total) AS total,
        COUNT(*) OVER ()::int AS "rowCount",
        SUM(SUM(item.line_total)) OVER () AS "grandTotal"
      FROM ${trades} trade
      JOIN ${items} item ON ${itemTradeId} = trade.id
      JOIN products product ON product.id = item.product_id
      WHERE ${inReport(kind, membership, query)}
      GROUP BY product.id
      ORDER BY product.name, product.id
      LIMIT ${REPORT_ROW_LIMIT}`;
    return {
      rows: records.map(({ id, name, sku, unit, quantity, total }) => ({
        product: { id, name, sku, unit },
        quantity: quantity.toFixed(),
        total: total.toFixed(2),
      })),
      ...toTotals(records),
    };
  }
}

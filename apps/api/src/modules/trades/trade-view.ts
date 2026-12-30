import type { Trade, TradeDetails, TradeItem } from '@e-stock/contracts';
import type { Prisma } from '../../generated/prisma/client.js';

export const named = { select: { id: true, name: true } } as const;
export const person = { select: { user: { select: { fullName: true } } } } as const;
export const itemProduct = {
  select: { id: true, name: true, sku: true, unit: true },
} as const;

interface Named {
  id: string;
  name: string;
}
interface Person {
  user: { fullName: string };
}

/** The columns that a purchase and a sale share. */
interface TradeRecord {
  id: string;
  status: Trade['status'];
  location: Named;
  invoiceNumber: string | null;
  total: Prisma.Decimal;
  createdBy: Person;
  createdAt: Date;
  _count: { items: number };
}

interface TradeDetailsRecord extends TradeRecord {
  note: string | null;
  cancelReason: string | null;
  cancelledBy: Person | null;
  cancelledAt: Date | null;
}

interface ItemRecord {
  product: TradeItem['product'];
  quantity: Prisma.Decimal;
  lineTotal: Prisma.Decimal;
}

/** The parts that have another name in each table. */
interface TradeNames {
  reference: string;
  contact: Named | null;
  date: Date;
}

/** Dates have no time zone, so they are stored and read as midnight in UTC. */
export function toDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

export function toDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function toTrade(record: TradeRecord, { reference, contact, date }: TradeNames): Trade {
  return {
    id: record.id,
    reference,
    status: record.status,
    location: record.location,
    contact,
    date: toDay(date),
    invoiceNumber: record.invoiceNumber,
    productCount: record._count.items,
    total: record.total.toFixed(2),
    createdBy: record.createdBy.user.fullName,
    createdAt: record.createdAt.toISOString(),
  };
}

export function toItem(
  { product, quantity, lineTotal }: ItemRecord,
  unitPrice: Prisma.Decimal,
): TradeItem {
  return {
    product,
    quantity: quantity.toFixed(),
    unitPrice: unitPrice.toFixed(),
    lineTotal: lineTotal.toFixed(2),
  };
}

export function toDetails(
  record: TradeDetailsRecord,
  names: TradeNames,
  items: TradeItem[],
  mayCancel: boolean,
): TradeDetails {
  const { status, note, cancelReason, cancelledBy, cancelledAt } = record;
  return {
    ...toTrade(record, names),
    note,
    items,
    cancellation:
      cancelReason && cancelledBy && cancelledAt
        ? {
            reason: cancelReason,
            cancelledBy: cancelledBy.user.fullName,
            cancelledAt: cancelledAt.toISOString(),
          }
        : null,
    canCancel: mayCancel && status === 'CONFIRMED',
  };
}

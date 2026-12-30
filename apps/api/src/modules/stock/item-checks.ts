import { validationMessages } from '@e-stock/contracts';
import { ValidationFailedException } from '../../common/validation.js';
import type { Database } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';

export interface ItemQuantity {
  productId: string;
  quantity: Prisma.Decimal;
}

/** Refuses the form, with the message beside each item for which `isWrong` is true. */
export function refuseItems<Item>(
  items: Item[],
  message: string,
  isWrong: (item: Item) => boolean,
  field: 'quantity' | 'unitPrice' = 'quantity',
): void {
  const details = items.flatMap((item, index) =>
    isWrong(item) ? [{ path: `items.${String(index)}.${field}`, message }] : [],
  );
  if (details.length > 0) {
    throw new ValidationFailedException(details);
  }
}

/** The products of which the location has less than this quantity. */
export async function findShortages(
  database: Database,
  companyId: string,
  locationId: string,
  items: ItemQuantity[],
): Promise<Set<string>> {
  const balances = await database.stockBalance.findMany({
    where: { companyId, locationId, productId: { in: items.map(({ productId }) => productId) } },
  });
  const available = new Map(balances.map(({ productId, quantity }) => [productId, quantity]));
  const short = items.filter(({ productId, quantity }) =>
    quantity.greaterThan(available.get(productId) ?? 0),
  );
  return new Set(short.map(({ productId }) => productId));
}

/** Names each product that the location cannot supply. The ledger checks again when it posts. */
export async function requireStock(
  database: Database,
  companyId: string,
  locationId: string,
  items: ItemQuantity[],
): Promise<void> {
  const shortages = await findShortages(database, companyId, locationId, items);
  refuseItems(items, validationMessages.notEnoughStock, ({ productId }) =>
    shortages.has(productId),
  );
}

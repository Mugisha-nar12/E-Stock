import { escapeSearch } from '../../database/errors.js';
import type { Prisma } from '../../generated/prisma/client.js';

/** Finds products by part of their name, SKU or barcode. An empty search matches all. */
export function matchesSearch(search: string): Prisma.ProductWhereInput {
  if (!search) {
    return {};
  }
  const contains = { contains: escapeSearch(search), mode: 'insensitive' } as const;
  return { OR: [{ name: contains }, { sku: contains }, { barcode: contains }] };
}

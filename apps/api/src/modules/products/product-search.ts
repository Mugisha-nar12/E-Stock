import { escapeSearch } from '../../database/errors.js';
import { Prisma } from '../../generated/prisma/client.js';

/** Finds products by part of their name, SKU or barcode. An empty search matches all. */
export function matchesSearch(search: string): Prisma.ProductWhereInput {
  if (!search) {
    return {};
  }
  const contains = { contains: escapeSearch(search), mode: 'insensitive' } as const;
  return { OR: [{ name: contains }, { sku: contains }, { barcode: contains }] };
}

/** The same as `matchesSearch` and a category filter, for SQL that names the products `p`. */
export function matchesProductSql({
  search,
  categoryId,
}: {
  search: string;
  categoryId?: string | undefined;
}): Prisma.Sql {
  const pattern = `%${escapeSearch(search)}%`;
  return Prisma.sql`
    ${search ? Prisma.sql`(p.name ILIKE ${pattern} OR p.sku ILIKE ${pattern} OR p.barcode ILIKE ${pattern})` : Prisma.sql`TRUE`}
    AND ${categoryId ? Prisma.sql`p.category_id = ${categoryId}::uuid` : Prisma.sql`TRUE`}`;
}

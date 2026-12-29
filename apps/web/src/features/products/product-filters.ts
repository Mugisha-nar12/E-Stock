import { productQuerySchema, type ProductQuery } from '@e-stock/contracts';

/** The address holds the filters, so that Back, reload and shared links keep them. */
export function readProductQuery(params: URLSearchParams): ProductQuery {
  const parsed = productQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : productQuerySchema.parse({});
}

export function toSearchParams({
  search,
  categoryId,
  status,
  page,
}: ProductQuery): URLSearchParams {
  return new URLSearchParams({
    ...(search && { search }),
    ...(categoryId && { categoryId }),
    ...(status !== 'ACTIVE' && { status }),
    ...(page > 1 && { page: String(page) }),
  });
}

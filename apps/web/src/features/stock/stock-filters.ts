import {
  stockMovementQuerySchema,
  stockQuerySchema,
  type StockMovementQuery,
  type StockQuery,
} from '@e-stock/contracts';

/** The address holds the filters, so that Back, reload and shared links keep them. */
export function readStockQuery(params: URLSearchParams): StockQuery {
  const parsed = stockQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : stockQuerySchema.parse({});
}

export function readMovementQuery(params: URLSearchParams): StockMovementQuery {
  const parsed = stockMovementQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : stockMovementQuerySchema.parse({});
}

/** Leaves out empty filters and the first page. */
export function toSearchParams({
  page,
  ...filters
}: StockQuery | StockMovementQuery): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value) {
      params.set(name, value);
    }
  }
  if (page > 1) {
    params.set('page', String(page));
  }
  return params;
}

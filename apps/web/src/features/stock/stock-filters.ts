import {
  stockMovementFieldsSchema,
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
  const parsed = stockMovementFieldsSchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : stockMovementFieldsSchema.parse({});
}

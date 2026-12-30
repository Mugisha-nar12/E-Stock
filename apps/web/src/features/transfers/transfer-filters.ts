import { transferQuerySchema, type TransferQuery } from '@e-stock/contracts';

/** The address holds the filters, so that Back, reload and shared links keep them. */
export function readTransferQuery(params: URLSearchParams): TransferQuery {
  const parsed = transferQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : transferQuerySchema.parse({});
}

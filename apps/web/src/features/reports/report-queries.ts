import {
  isPeriodInOrder,
  movementReportSchema,
  stockReportSchema,
  tradeProductReportSchema,
  tradeReportSchema,
  type MovementReportQuery,
  type StockReportQuery,
  type TradeReportQuery,
} from '@e-stock/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { z } from 'zod';
import type { TradeKind } from '@/features/trades/trade-kind';
import { apiGet } from '@/lib/api-client';
import { reportsQueryKey } from '@/lib/query-keys';
import { toSearchParams } from '@/lib/search-params';

/** Works a report out again each time it is opened, because sales and stock change all day. */
function useReport<Schema extends z.ZodType>(
  path: string,
  query: Record<string, string | undefined>,
  schema: Schema,
) {
  const isInOrder = isPeriodInOrder(query);
  return useQuery({
    queryKey: [...reportsQueryKey, path, query],
    queryFn: ({ signal }): Promise<z.infer<Schema>> =>
      apiGet(`/reports/${path}?${toSearchParams(query).toString()}`, { schema, signal }),
    ...(isInOrder ? { placeholderData: keepPreviousData } : { enabled: false }),
  });
}

export const useStockReport = (query: StockReportQuery) =>
  useReport('stock', query, stockReportSchema);

export const useMovementReport = (query: MovementReportQuery) =>
  useReport('movements', query, movementReportSchema);

const tradePaths = { purchase: 'purchases', sale: 'sales' } as const;

export const useTradeReport = (kind: TradeKind, query: TradeReportQuery) =>
  useReport(tradePaths[kind], query, tradeReportSchema);

export const useTradeProductReport = (kind: TradeKind, query: TradeReportQuery) =>
  useReport(`${tradePaths[kind]}/products`, query, tradeProductReportSchema);

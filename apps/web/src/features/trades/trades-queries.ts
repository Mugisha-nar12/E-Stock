import {
  tradeDetailsSchema,
  tradePageSchema,
  type NewTrade,
  type TradeCancellation,
  type TradeQuery,
} from '@e-stock/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '@/lib/api-client';
import { productsQueryKey, stockQueryKey, tradesQueryKey } from '@/lib/query-keys';
import { toSearchParams } from '@/lib/search-params';
import { tradeKinds, type TradeKind } from './trade-kind';

export function useTrades(kind: TradeKind, query: TradeQuery) {
  return useQuery({
    queryKey: [...tradesQueryKey, kind, 'list', query],
    queryFn: ({ signal }) =>
      apiGet(`${tradeKinds[kind].path}?${toSearchParams(query).toString()}`, {
        schema: tradePageSchema,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useTrade(kind: TradeKind, tradeId: string) {
  return useQuery({
    queryKey: [...tradesQueryKey, kind, 'details', tradeId],
    queryFn: ({ signal }) =>
      apiGet(`${tradeKinds[kind].path}/${tradeId}`, { schema: tradeDetailsSchema, signal }),
  });
}

/** Loads everything that a purchase or sale can change, also after a refusal. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: tradesQueryKey });
    void queryClient.invalidateQueries({ queryKey: stockQueryKey });
    // A purchase sets the purchase price of its products.
    void queryClient.invalidateQueries({ queryKey: productsQueryKey });
  };
}

export function useConfirmTrade(kind: TradeKind) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: NewTrade) =>
      apiSend('POST', tradeKinds[kind].path, { body, schema: tradeDetailsSchema }),
    onSettled: refresh,
  });
}

export function useCancelTrade(kind: TradeKind, tradeId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: TradeCancellation) =>
      apiSend('POST', `${tradeKinds[kind].path}/${tradeId}/cancellation`, {
        body,
        schema: tradeDetailsSchema,
      }),
    onSettled: refresh,
  });
}

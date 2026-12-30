import {
  isPeriodInOrder,
  stockItemSchema,
  stockMovementPageSchema,
  stockPageSchema,
  stockSummarySchema,
  stockTransactionSchema,
  type StockFormEntry,
  type StockMovementQuery,
  type StockQuery,
  type StockReversal,
} from '@e-stock/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '@/lib/api-client';
import { stockQueryKey } from '@/lib/query-keys';
import { toSearchParams } from '@/lib/search-params';

export function useStock(query: StockQuery) {
  return useQuery({
    queryKey: [...stockQueryKey, 'list', query],
    queryFn: ({ signal }) =>
      apiGet(`/stock/products?${toSearchParams(query).toString()}`, {
        schema: stockPageSchema,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useStockSummary(locationId: string | undefined) {
  return useQuery({
    queryKey: [...stockQueryKey, 'summary', locationId],
    queryFn: ({ signal }) =>
      apiGet(`/stock/summary?${toSearchParams({ locationId }).toString()}`, {
        schema: stockSummarySchema,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useStockItem(productId: string) {
  return useQuery({
    queryKey: [...stockQueryKey, 'product', productId],
    queryFn: ({ signal }) =>
      apiGet(`/stock/products/${productId}`, { schema: stockItemSchema, signal }),
  });
}

export function useStockMovements(query: StockMovementQuery) {
  return useQuery({
    queryKey: [...stockQueryKey, 'movements', query],
    queryFn: ({ signal }) =>
      apiGet(`/stock/movements?${toSearchParams(query).toString()}`, {
        schema: stockMovementPageSchema,
        signal,
      }),
    // The API refuses a period that ends before it starts, and the date field says why.
    ...(isPeriodInOrder(query) ? { placeholderData: keepPreviousData } : { enabled: false }),
  });
}

/** Loads stock again after every try. A refused entry often means that the shown stock was old. */
function useRefreshStock() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: stockQueryKey });
  };
}

export function useSaveStockEntry() {
  const refreshStock = useRefreshStock();
  return useMutation({
    mutationFn: (body: StockFormEntry) => {
      const isEntry = body.type === 'STOCK_IN' || body.type === 'STOCK_OUT';
      return apiSend('POST', isEntry ? '/stock/entries' : '/stock/corrections', {
        body,
        schema: stockTransactionSchema,
      });
    },
    onSettled: refreshStock,
  });
}

export function useReverseStockEntry(transactionId: string) {
  const refreshStock = useRefreshStock();
  return useMutation({
    mutationFn: (body: StockReversal) =>
      apiSend('POST', `/stock/transactions/${transactionId}/reversal`, {
        body,
        schema: stockTransactionSchema,
      }),
    onSettled: refreshStock,
  });
}

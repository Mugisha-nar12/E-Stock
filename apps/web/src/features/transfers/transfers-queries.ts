import {
  transferDetailsSchema,
  transferLocationListSchema,
  transferPageSchema,
  type NewTransfer,
  type TransferDispatch,
  type TransferQuery,
  type TransferReason,
  type TransferReceipt,
} from '@e-stock/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toSearchParams } from '@/lib/search-params';
import { apiGet, apiSend } from '@/lib/api-client';
import { stockQueryKey, transfersQueryKey } from '@/lib/query-keys';

export function useTransfers(query: TransferQuery) {
  return useQuery({
    queryKey: [...transfersQueryKey, 'list', query],
    queryFn: ({ signal }) =>
      apiGet(`/transfers?${toSearchParams(query).toString()}`, {
        schema: transferPageSchema,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useTransfer(transferId: string) {
  return useQuery({
    queryKey: [...transfersQueryKey, 'details', transferId],
    queryFn: ({ signal }) =>
      apiGet(`/transfers/${transferId}`, { schema: transferDetailsSchema, signal }),
  });
}

/** Every location in use, with the ones where this person works marked. */
export function useTransferLocations() {
  return useQuery({
    queryKey: [...transfersQueryKey, 'locations'],
    queryFn: ({ signal }) =>
      apiGet('/transfers/locations', { schema: transferLocationListSchema, signal }),
  });
}

/** Loads transfers and stock again after every try, because a refusal means they have changed. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: transfersQueryKey });
    void queryClient.invalidateQueries({ queryKey: stockQueryKey });
  };
}

export function useCreateTransfer() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: NewTransfer) =>
      apiSend('POST', '/transfers', { body, schema: transferDetailsSchema }),
    onSettled: refresh,
  });
}

/** One step of a transfer, with the details that the step needs. */
export type TransferStep =
  | { path: 'approval' }
  | { path: 'rejection' | 'cancellation'; body: TransferReason }
  | { path: 'dispatch'; body: TransferDispatch }
  | { path: 'receipt'; body: TransferReceipt };

export function useTransferStep(transferId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ path, ...step }: TransferStep) =>
      apiSend('POST', `/transfers/${transferId}/${path}`, {
        ...('body' in step && { body: step.body }),
        schema: transferDetailsSchema,
      }),
    onSettled: refresh,
  });
}

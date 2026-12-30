import {
  contactPageSchema,
  contactSchema,
  type ContactInput,
  type ContactQuery,
} from '@e-stock/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '@/lib/api-client';
import { contactsQueryKey, tradesQueryKey } from '@/lib/query-keys';
import { toSearchParams } from '@/lib/search-params';
import { contactKinds, type ContactKind } from './contact-kind';

export function useContacts(kind: ContactKind, query: ContactQuery) {
  return useQuery({
    queryKey: [...contactsQueryKey, kind, query],
    queryFn: ({ signal }) =>
      apiGet(`${contactKinds[kind].path}?${toSearchParams(query).toString()}`, {
        schema: contactPageSchema,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

/** Creates a supplier or customer, or replaces the details of an existing one. */
export function useSaveContact(kind: ContactKind, contactId: string | undefined) {
  const queryClient = useQueryClient();
  const { path } = contactKinds[kind];
  return useMutation({
    mutationFn: (body: ContactInput) =>
      contactId
        ? apiSend('PUT', `${path}/${contactId}`, { body, schema: contactSchema })
        : apiSend('POST', path, { body, schema: contactSchema }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: contactsQueryKey });
      // Purchases and sales show the name.
      void queryClient.invalidateQueries({ queryKey: tradesQueryKey });
    },
  });
}

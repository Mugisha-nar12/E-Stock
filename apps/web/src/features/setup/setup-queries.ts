import {
  setupOptionsSchema,
  setupResultSchema,
  setupSuggestionSchema,
  type BusinessDescription,
  type SetupChoices,
} from '@e-stock/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '@/lib/api-client';
import { categoriesQueryKey, locationsQueryKey } from '@/lib/query-keys';

export function useSetupOptions() {
  return useQuery({
    queryKey: ['setup'],
    queryFn: ({ signal }) => apiGet('/setup', { schema: setupOptionsSchema, signal }),
  });
}

export function useSuggestSetup() {
  return useMutation({
    mutationFn: (body: BusinessDescription) =>
      apiSend('POST', '/setup/suggestion', { body, schema: setupSuggestionSchema }),
  });
}

export function useApplySetup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SetupChoices) =>
      apiSend('POST', '/setup', { body, schema: setupResultSchema }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoriesQueryKey });
      void queryClient.invalidateQueries({ queryKey: locationsQueryKey });
    },
  });
}

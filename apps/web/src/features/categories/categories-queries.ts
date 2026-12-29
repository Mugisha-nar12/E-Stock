import { categoryListSchema, categorySchema, type CategoryInput } from '@e-stock/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend, noContent } from '@/lib/api-client';
import { categoriesQueryKey, productsQueryKey } from '@/lib/query-keys';

export function useCategories() {
  return useQuery({
    queryKey: categoriesQueryKey,
    queryFn: ({ signal }) => apiGet('/categories', { schema: categoryListSchema, signal }),
  });
}

/** Creates a category, or replaces the details of an existing one. */
export function useSaveCategory(categoryId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CategoryInput) =>
      categoryId
        ? apiSend('PUT', `/categories/${categoryId}`, { body, schema: categorySchema })
        : apiSend('POST', '/categories', { body, schema: categorySchema }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoriesQueryKey });
      // Products show the name of their category.
      void queryClient.invalidateQueries({ queryKey: productsQueryKey });
    },
  });
}

export function useDeleteCategory(categoryId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('DELETE', `/categories/${categoryId}`, { schema: noContent }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: categoriesQueryKey });
    },
  });
}

import {
  productPageSchema,
  productSchema,
  type ProductInput,
  type ProductQuery,
} from '@e-stock/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '@/lib/api-client';
import { categoriesQueryKey, productsQueryKey, stockQueryKey } from '@/lib/query-keys';
import { toSearchParams } from './product-filters';

export function useProducts(query: ProductQuery) {
  return useQuery({
    queryKey: [...productsQueryKey, 'list', query],
    queryFn: ({ signal }) =>
      apiGet(`/products?${toSearchParams(query).toString()}`, {
        schema: productPageSchema,
        signal,
      }),
    // Keeps the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}

export function useProduct(productId: string) {
  return useQuery({
    queryKey: [...productsQueryKey, productId],
    queryFn: ({ signal }) => apiGet(`/products/${productId}`, { schema: productSchema, signal }),
  });
}

/** Creates a product, or replaces the details of an existing one. */
export function useSaveProduct(productId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ProductInput) =>
      productId
        ? apiSend('PUT', `/products/${productId}`, { body, schema: productSchema })
        : apiSend('POST', '/products', { body, schema: productSchema }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: productsQueryKey });
      // Categories show how many products they have.
      void queryClient.invalidateQueries({ queryKey: categoriesQueryKey });
      void queryClient.invalidateQueries({ queryKey: stockQueryKey });
    },
  });
}

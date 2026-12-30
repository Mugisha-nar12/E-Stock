import { locationListSchema, locationSchema, type LocationInput } from '@e-stock/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '@/lib/api-client';
import { locationsQueryKey, stockQueryKey } from '@/lib/query-keys';

/** The locations this person may see. */
export function useLocations() {
  return useQuery({
    queryKey: locationsQueryKey,
    queryFn: ({ signal }) => apiGet('/locations', { schema: locationListSchema, signal }),
  });
}

/** Creates a location, or replaces the details of an existing one. */
export function useSaveLocation(locationId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LocationInput) =>
      locationId
        ? apiSend('PUT', `/locations/${locationId}`, { body, schema: locationSchema })
        : apiSend('POST', '/locations', { body, schema: locationSchema }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: locationsQueryKey });
      // Stock shows the names of locations.
      void queryClient.invalidateQueries({ queryKey: stockQueryKey });
    },
  });
}

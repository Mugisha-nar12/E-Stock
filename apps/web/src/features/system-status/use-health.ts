import { healthResponseSchema } from '@e-stock/contracts';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api-client';

const REFRESH_INTERVAL_MS = 30_000;
const SERVICE_UNAVAILABLE = 503;

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) =>
      apiGet('/health', {
        schema: healthResponseSchema,
        signal,
        alsoAccept: [SERVICE_UNAVAILABLE],
      }),
    refetchInterval: REFRESH_INTERVAL_MS,
    // A status page should report a failure at once instead of hiding it behind retries.
    retry: false,
  });
}

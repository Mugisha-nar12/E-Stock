import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError, type ClientErrorCode } from './api-client';

export const sessionQueryKey = ['session'] as const;

const MAX_RETRIES = 2;

/** Problems that may pass by themselves. Any other answer would be the same on a new try. */
const TEMPORARY_ERRORS: readonly ClientErrorCode[] = [
  'NETWORK_ERROR',
  'UNEXPECTED_RESPONSE',
  'SERVICE_UNAVAILABLE',
];

/** These mean that what the app knows about the user's access is out of date. */
const ACCESS_ERRORS: readonly ClientErrorCode[] = [
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NO_ACTIVE_COMPANY',
];

function hasCode(error: unknown, codes: readonly ClientErrorCode[]): boolean {
  return error instanceof ApiError && codes.includes(error.code);
}

export function createQueryClient(): QueryClient {
  const refreshAccess = (error: unknown) => {
    if (hasCode(error, ACCESS_ERRORS)) {
      void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    }
  };
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: refreshAccess }),
    mutationCache: new MutationCache({ onError: refreshAccess }),
    defaultOptions: {
      queries: {
        retry: (failures, error) => failures < MAX_RETRIES && hasCode(error, TEMPORARY_ERRORS),
      },
    },
  });
  return queryClient;
}

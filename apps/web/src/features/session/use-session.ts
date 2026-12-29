import {
  currentSessionSchema,
  roleHasPermission,
  type CurrentSession,
  type Permission,
} from '@e-stock/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, use } from 'react';
import { useNavigate } from 'react-router';
import { ApiError, apiGet } from '@/lib/api-client';
import { sessionQueryKey } from '@/lib/query-keys';
import { sessionChannel } from './session-channel';

/** The session, or `null` for a visitor who is not signed in. */
export function useSessionQuery() {
  return useQuery({
    queryKey: sessionQueryKey,
    queryFn: async ({ signal }): Promise<CurrentSession | null> => {
      try {
        return await apiGet('/auth/session', { schema: currentSessionSchema, signal });
      } catch (error) {
        if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
          return null;
        }
        throw error;
      }
    },
  });
}

/**
 * Call the returned function after signing in or out, or switching company. It drops everything
 * that was loaded for the previous user or company, in every tab.
 */
export function useRestartSession(): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    sessionChannel.postMessage('changed');
    await queryClient.resetQueries();
  };
}

/** Also opens the start page of the new user or company. */
export function useRestartAtHome(): () => Promise<void> {
  return useRestartAt('/');
}

export function useRestartAt(path: string): () => Promise<void> {
  const navigate = useNavigate();
  const restartSession = useRestartSession();
  return async () => {
    await Promise.all([restartSession(), navigate(path, { replace: true })]);
  };
}

export const SessionContext = createContext<CurrentSession | null>(null);

/** For pages inside `RequireSession`. */
export function useSession(): CurrentSession {
  const session = use(SessionContext);
  if (!session) {
    throw new Error('This component needs RequireSession above it.');
  }
  return session;
}

/** For pages inside `RequireCompany`. */
export function useActiveCompany(): NonNullable<CurrentSession['activeCompany']> {
  const { activeCompany } = useSession();
  if (!activeCompany) {
    throw new Error('This component needs RequireCompany above it.');
  }
  return activeCompany;
}

/** Decides only what to show. The API checks every request itself. */
export function usePermission(permission: Permission): boolean {
  const { activeCompany } = useSession();
  return activeCompany !== null && roleHasPermission(activeCompany.role, permission);
}

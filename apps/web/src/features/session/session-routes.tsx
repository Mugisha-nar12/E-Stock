import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, useLocation, type Location } from 'react-router';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { TextLink } from '@/components/ui/text-link';
import { SessionContext, useSession, useSessionQuery } from './use-session';

/** Where to return to after signing in. */
export interface SignInState {
  returnTo: string;
}

export function createSignInState({ pathname, search, hash }: Location): SignInState {
  return { returnTo: `${pathname}${search}${hash}` };
}

function SessionPlaceholder({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <main className="mx-auto max-w-lg p-4 sm:p-8">
      {error ? (
        <LoadError error={error} onRetry={onRetry}>
          <TextLink to="/status">{t('errors.checkStatus')}</TextLink>
        </LoadError>
      ) : (
        <Loading />
      )}
    </main>
  );
}

export function RequireSession() {
  const { data: session, error, refetch } = useSessionQuery();
  const location = useLocation();

  if (session === undefined) {
    return <SessionPlaceholder error={error} onRetry={() => void refetch()} />;
  }
  if (session === null) {
    return <Navigate to="/sign-in" replace state={createSignInState(location)} />;
  }
  return (
    <SessionContext value={session}>
      <Outlet />
    </SessionContext>
  );
}

export function RequireCompany() {
  const { activeCompany } = useSession();
  return activeCompany ? <Outlet /> : <Navigate to="/companies" replace />;
}

/** For pages such as sign-in, which make no sense for a signed-in user. */
export function VisitorsOnly() {
  const { data: session, error, refetch } = useSessionQuery();
  const location = useLocation();

  if (session === undefined) {
    return <SessionPlaceholder error={error} onRetry={() => void refetch()} />;
  }
  if (session) {
    const state = location.state as SignInState | null;
    return <Navigate to={state?.returnTo ?? '/'} replace />;
  }
  return <Outlet />;
}

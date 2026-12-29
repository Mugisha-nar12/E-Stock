import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { sessionChannel } from '@/features/session/session-channel';

/** Wraps every page. Reloads all data when another tab changes the user or company. */
export function Root() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const reload = () => void queryClient.resetQueries();
    sessionChannel.addEventListener('message', reload);
    return () => {
      sessionChannel.removeEventListener('message', reload);
    };
  }, [queryClient]);

  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}

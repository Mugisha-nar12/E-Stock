import { useMutation } from '@tanstack/react-query';
import { apiSend, noContent } from '@/lib/api-client';
import { useRestartSession } from './use-session';

export function useSignOut() {
  const restartSession = useRestartSession();
  return useMutation({
    mutationFn: () => apiSend('POST', '/auth/sign-out', { schema: noContent }),
    onSuccess: restartSession,
  });
}

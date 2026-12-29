import { useMutation } from '@tanstack/react-query';
import { useRestartAtHome } from '@/features/session/use-session';
import { apiSend, noContent } from '@/lib/api-client';

export function useSwitchCompany() {
  const restartAtHome = useRestartAtHome();
  return useMutation({
    mutationFn: (companyId: string) =>
      apiSend('POST', '/companies/switch', { body: { companyId }, schema: noContent }),
    onSuccess: restartAtHome,
  });
}

import {
  invitationListSchema,
  memberListSchema,
  memberSchema,
  sentInvitationSchema,
  type CreateInvitation,
  type UpdateMember,
} from '@e-stock/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend, noContent } from '@/lib/api-client';
import { sessionQueryKey } from '@/lib/query-client';

const membersQueryKey = ['members'] as const;
const invitationsQueryKey = ['invitations'] as const;

export function useMembers() {
  return useQuery({
    queryKey: membersQueryKey,
    queryFn: ({ signal }) => apiGet('/members', { schema: memberListSchema, signal }),
  });
}

export function useUpdateMember(memberId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateMember) =>
      apiSend('PATCH', `/members/${memberId}`, { body, schema: memberSchema }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: membersQueryKey });
      // Owners can change their own role.
      void queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    },
  });
}

export function useInvitations() {
  return useQuery({
    queryKey: invitationsQueryKey,
    queryFn: ({ signal }) => apiGet('/invitations', { schema: invitationListSchema, signal }),
  });
}

function useInvitationMutation<Input, Result>(mutationFn: (input: Input) => Promise<Result>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: invitationsQueryKey });
    },
  });
}

export function useCreateInvitation() {
  return useInvitationMutation((body: CreateInvitation) =>
    apiSend('POST', '/invitations', { body, schema: sentInvitationSchema }),
  );
}

export function useResendInvitation() {
  return useInvitationMutation((id: string) =>
    apiSend('POST', `/invitations/${id}/resend`, { schema: sentInvitationSchema }),
  );
}

export function useRevokeInvitation() {
  return useInvitationMutation((id: string) =>
    apiSend('DELETE', `/invitations/${id}`, { schema: noContent }),
  );
}

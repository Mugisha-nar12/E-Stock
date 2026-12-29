import type { Invitation, SentInvitation } from '@e-stock/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataList } from '@/components/ui/data-list';
import { Dialog } from '@/components/ui/dialog';
import { ErrorNotice } from '@/components/ui/error-notice';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { useErrorText } from '@/lib/use-error-text';
import { useInvitations, useResendInvitation, useRevokeInvitation } from './users-queries';

interface InvitationsSectionProps {
  onSent: (invitation: SentInvitation) => void;
  onRevoked: (email: string) => void;
}

export function InvitationsSection({ onSent, onRevoked }: InvitationsSectionProps) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const invitations = useInvitations();
  const resend = useResendInvitation();

  return (
    <Card aria-label={t('users.invitations')} className="space-y-4">
      <h2 className="text-lg font-semibold">{t('users.invitations')}</h2>
      {resend.error && <ErrorNotice title={t('errors.title')} message={errorText(resend.error)} />}
      {invitations.isPending && <Loading />}
      {invitations.isLoadingError && (
        <LoadError error={invitations.error} onRetry={() => void invitations.refetch()} />
      )}
      {invitations.data?.length === 0 && (
        <p className="text-ink-muted">{t('users.noInvitations')}</p>
      )}
      {invitations.data && invitations.data.length > 0 && (
        <DataList
          label={t('users.invitations')}
          rows={invitations.data}
          rowKey={({ id }) => id}
          columns={[
            { key: 'email', header: t('fields.email'), render: ({ email }) => email },
            { key: 'role', header: t('fields.role'), render: ({ role }) => t(`roles.${role}`) },
            {
              key: 'expires',
              header: t('users.expires'),
              render: ({ expiresAt }) => <Expiry expiresAt={expiresAt} />,
            },
          ]}
          actions={{
            header: t('users.actions'),
            render: (invitation) => (
              <>
                <Button
                  variant="secondary"
                  disabled={resend.isPending}
                  aria-label={t('users.resendNamed', { email: invitation.email })}
                  onClick={() => {
                    resend.mutate(invitation.id, { onSuccess: onSent });
                  }}
                >
                  {t('users.resend')}
                </Button>
                <RevokeDialog invitation={invitation} onRevoked={onRevoked} />
              </>
            ),
          }}
        />
      )}
    </Card>
  );
}

function Expiry({ expiresAt }: { expiresAt: string }) {
  const { t, i18n } = useTranslation();
  const date = new Date(expiresAt);
  // The server decides whether a link still works, so an old value here does no harm.
  const [openedAt] = useState(() => Date.now());
  if (date.getTime() <= openedAt) {
    return <Badge tone="danger">{t('users.expired')}</Badge>;
  }
  return (
    <time dateTime={expiresAt}>
      {date.toLocaleDateString(i18n.language, { dateStyle: 'medium' })}
    </time>
  );
}

interface RevokeDialogProps {
  invitation: Invitation;
  onRevoked: (email: string) => void;
}

function RevokeDialog({ invitation: { id, email }, onRevoked }: RevokeDialogProps) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [isOpen, setIsOpen] = useState(false);
  const revoke = useRevokeInvitation();

  return (
    <Dialog
      title={t('users.revokeTitle')}
      description={t('users.revokeDescription', { email })}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button variant="ghost" aria-label={t('users.revokeNamed', { email })}>
          {t('common.cancel')}
        </Button>
      }
    >
      <div className="space-y-5">
        {revoke.error && (
          <ErrorNotice title={t('errors.title')} message={errorText(revoke.error)} />
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="danger"
            disabled={revoke.isPending}
            onClick={() => {
              revoke.mutate(id, {
                onSuccess: () => {
                  onRevoked(email);
                },
              });
            }}
          >
            {t('users.revoke')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setIsOpen(false);
            }}
          >
            {t('users.keep')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

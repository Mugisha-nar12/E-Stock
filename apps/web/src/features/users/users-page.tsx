import type { SentInvitation } from '@e-stock/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { TestInboxNote } from '@/components/test-inbox-note';
import { ErrorNotice } from '@/components/ui/error-notice';
import { NoAccess } from '@/components/ui/no-access';
import { SuccessNotice } from '@/components/ui/success-notice';
import { useActiveCompany, usePermission } from '@/features/session/use-session';
import { InvitationsSection } from './invitations-section';
import { InviteDialog } from './invite-dialog';
import { MembersSection } from './members-section';

interface Result {
  tone: 'success' | 'problem';
  message: string;
}

export function UsersPage() {
  return usePermission('members.manage') ? <ManageUsers /> : <NoAccess />;
}

function ManageUsers() {
  const { t } = useTranslation();
  const { name: company } = useActiveCompany();
  const [result, setResult] = useState<Result | null>(null);

  const showSuccess = (message: string) => {
    setResult({ tone: 'success', message });
  };
  const showSent = ({ email, emailSent }: SentInvitation) => {
    setResult(
      emailSent
        ? { tone: 'success', message: t('users.sent', { email }) }
        : { tone: 'problem', message: t('users.notSent', { email }) },
    );
  };

  return (
    <>
      <PageHeader
        title={t('users.title')}
        description={t('users.description', { company })}
        action={<InviteDialog onSent={showSent} />}
      />
      {result?.tone === 'success' && <SuccessNotice message={result.message} />}
      {result?.tone === 'problem' && (
        <ErrorNotice title={t('errors.title')} message={result.message} />
      )}
      <MembersSection
        onUpdated={(name) => {
          showSuccess(t('users.updated', { name }));
        }}
      />
      <InvitationsSection
        onSent={showSent}
        onRevoked={(email) => {
          showSuccess(t('users.revoked', { email }));
        }}
      />
      {import.meta.env.DEV && <TestInboxNote />}
    </>
  );
}

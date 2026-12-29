import type { Member } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { DataList } from '@/components/ui/data-list';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { useSession } from '@/features/session/use-session';
import { EditMemberDialog } from './edit-member-dialog';
import { useMembers } from './users-queries';

export function MembersSection({ onUpdated }: { onUpdated: (name: string) => void }) {
  const { t } = useTranslation();
  const members = useMembers();

  return (
    <Card aria-label={t('users.members')} className="space-y-4">
      <h2 className="text-lg font-semibold">{t('users.members')}</h2>
      {members.isPending && <Loading />}
      {members.isLoadingError && (
        <LoadError error={members.error} onRetry={() => void members.refetch()} />
      )}
      {members.data && (
        <DataList
          label={t('users.members')}
          rows={members.data}
          rowKey={({ id }) => id}
          columns={[
            {
              key: 'name',
              header: t('users.name'),
              render: (member) => <MemberName member={member} />,
            },
            { key: 'role', header: t('fields.role'), render: ({ role }) => t(`roles.${role}`) },
            {
              key: 'access',
              header: t('users.access'),
              render: ({ status }) => (
                <Badge tone={status === 'ACTIVE' ? 'success' : 'neutral'}>
                  {t(status === 'ACTIVE' ? 'users.active' : 'users.inactive')}
                </Badge>
              ),
            },
          ]}
          actions={{
            header: t('common.actions'),
            render: (member) => <EditMemberDialog member={member} onUpdated={onUpdated} />,
          }}
        />
      )}
    </Card>
  );
}

function MemberName({ member: { fullName, email } }: { member: Member }) {
  const { t } = useTranslation();
  const { user } = useSession();
  return (
    <>
      {fullName}
      {email === user.email && ` (${t('users.you')})`}
      <span className="block text-sm font-normal text-ink-muted">{email}</span>
    </>
  );
}

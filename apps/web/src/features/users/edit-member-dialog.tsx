import type { Member, Role } from '@e-stock/contracts';
import { Pencil } from 'lucide-react';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { RoleField } from '@/components/form/role-field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useUpdateMember } from './users-queries';

interface EditMemberDialogProps {
  member: Member;
  onUpdated: (name: string) => void;
}

export function EditMemberDialog({ member, onUpdated }: EditMemberDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const name = member.fullName;

  return (
    <Dialog
      title={t('users.editTitle', { name })}
      description={t('users.editDescription')}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button variant="secondary" aria-label={t('users.editNamed', { name })}>
          <Pencil aria-hidden="true" className="size-4" />
          {t('users.edit')}
        </Button>
      }
    >
      <EditMemberForm
        member={member}
        onUpdated={() => {
          setIsOpen(false);
          onUpdated(name);
        }}
      />
    </Dialog>
  );
}

interface MemberFields {
  role: Role;
  hasAccess: boolean;
}

function EditMemberForm({ member, onUpdated }: { member: Member; onUpdated: () => void }) {
  const { t } = useTranslation();
  const accessId = useId();
  const updateMember = useUpdateMember(member.id);
  const { register, handleSubmit, control } = useForm<MemberFields>({
    defaultValues: { role: member.role, hasAccess: member.status === 'ACTIVE' },
  });
  const selectedRole = useWatch({ control, name: 'role' });

  return (
    <Form
      submitLabel={t('common.save')}
      isPending={updateMember.isPending}
      error={updateMember.error}
      onSubmit={handleSubmit(({ role, hasAccess }) => {
        updateMember.mutate(
          { role, status: hasAccess ? 'ACTIVE' : 'INACTIVE' },
          { onSuccess: onUpdated },
        );
      })}
    >
      <RoleField selectedRole={selectedRole} {...register('role')} />
      <div>
        <label className="flex min-h-11 items-center gap-3 font-medium">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            aria-describedby={accessId}
            {...register('hasAccess')}
          />
          {t('users.hasAccess')}
        </label>
        <p id={accessId} className="text-sm text-ink-muted">
          {t('users.hasAccessHint')}
        </p>
      </div>
    </Form>
  );
}

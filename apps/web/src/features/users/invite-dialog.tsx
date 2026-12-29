import {
  createInvitationSchema,
  type CreateInvitation,
  type SentInvitation,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { RoleField } from '@/components/form/role-field';
import { TextField } from '@/components/form/text-field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useCreateInvitation } from './users-queries';

export function InviteDialog({ onSent }: { onSent: (invitation: SentInvitation) => void }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog
      title={t('users.invite')}
      description={t('users.inviteDescription')}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button>
          <UserPlus aria-hidden="true" className="size-4" />
          {t('users.invite')}
        </Button>
      }
    >
      <InviteForm
        onSent={(invitation) => {
          setIsOpen(false);
          onSent(invitation);
        }}
      />
    </Dialog>
  );
}

function InviteForm({ onSent }: { onSent: (invitation: SentInvitation) => void }) {
  const { t } = useTranslation();
  const createInvitation = useCreateInvitation();
  const { register, handleSubmit, control, formState } = useForm<CreateInvitation>({
    resolver: zodResolver(createInvitationSchema),
    // The role with the least access is the safe default.
    defaultValues: { email: '', role: 'EMPLOYEE' },
  });
  const selectedRole = useWatch({ control, name: 'role' });

  return (
    <Form
      submitLabel={t('users.sendInvitation')}
      isPending={createInvitation.isPending}
      error={createInvitation.error}
      onSubmit={handleSubmit((values) => {
        createInvitation.mutate(values, { onSuccess: onSent });
      })}
    >
      <TextField
        label={t('fields.email')}
        type="email"
        autoComplete="off"
        error={formState.errors.email}
        {...register('email')}
      />
      <RoleField selectedRole={selectedRole} error={formState.errors.role} {...register('role')} />
    </Form>
  );
}

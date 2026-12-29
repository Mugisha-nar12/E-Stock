import {
  changePasswordSchema,
  updateAccountSchema,
  type ChangePassword,
  type UpdateAccount,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { PasswordField } from '@/components/form/password-field';
import { TextField } from '@/components/form/text-field';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { SuccessNotice } from '@/components/ui/success-notice';
import { useSession } from '@/features/session/use-session';
import { apiSend, noContent } from '@/lib/api-client';
import { sessionQueryKey } from '@/lib/query-client';

export function AccountPage() {
  const { t } = useTranslation();
  const { user } = useSession();
  return (
    <>
      <PageHeader
        title={t('account.title')}
        description={t('account.description', { email: user.email })}
      />
      <Card className="space-y-5">
        <h2 className="text-lg font-semibold">{t('account.profile')}</h2>
        <NameForm />
      </Card>
      <Card className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold">{t('account.changePassword')}</h2>
          <p className="mt-1 text-ink-muted">{t('account.changePasswordHint')}</p>
        </div>
        <PasswordForm />
      </Card>
    </>
  );
}

function NameForm() {
  const { t } = useTranslation();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const updateAccount = useMutation({
    mutationFn: (body: UpdateAccount) => apiSend('PATCH', '/account', { body, schema: noContent }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionQueryKey }),
  });
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(updateAccountSchema),
    defaultValues: { fullName: user.fullName },
  });

  return (
    <>
      {updateAccount.isSuccess && <SuccessNotice message={t('common.saved')} />}
      <Form
        submitLabel={t('common.save')}
        isPending={updateAccount.isPending}
        error={updateAccount.error}
        onSubmit={handleSubmit((values) => {
          updateAccount.mutate(values);
        })}
      >
        <TextField
          label={t('fields.fullName')}
          autoComplete="name"
          error={formState.errors.fullName}
          {...register('fullName')}
        />
      </Form>
    </>
  );
}

function PasswordForm() {
  const { t } = useTranslation();
  const changePassword = useMutation({
    mutationFn: (body: ChangePassword) =>
      apiSend('POST', '/account/password', { body, schema: noContent }),
  });
  const { register, handleSubmit, reset, formState } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  return (
    <>
      {changePassword.isSuccess && <SuccessNotice message={t('account.passwordChanged')} />}
      <Form
        submitLabel={t('account.changePassword')}
        isPending={changePassword.isPending}
        error={changePassword.error}
        onSubmit={handleSubmit((values) => {
          changePassword.mutate(values, {
            onSuccess: () => {
              reset();
            },
          });
        })}
      >
        <PasswordField
          label={t('fields.currentPassword')}
          autoComplete="current-password"
          error={formState.errors.currentPassword}
          {...register('currentPassword')}
        />
        <PasswordField
          label={t('fields.newPassword')}
          hint={t('fields.passwordHint')}
          autoComplete="new-password"
          error={formState.errors.newPassword}
          {...register('newPassword')}
        />
      </Form>
    </>
  );
}

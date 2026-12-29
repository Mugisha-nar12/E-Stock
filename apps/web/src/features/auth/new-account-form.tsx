import { newAccountSchema, type NewAccount } from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { PasswordField } from '@/components/form/password-field';
import { TextField } from '@/components/form/text-field';
import { useRestartAtHome } from '@/features/session/use-session';
import { apiSend, noContent } from '@/lib/api-client';

interface NewAccountFormProps {
  path: '/auth/sign-up/complete' | '/invitation-links/accept-as-new-user';
  token: string;
  submitLabel: string;
}

/** Creates an account from a link in an email and signs the person in. */
export function NewAccountForm({ path, token, submitLabel }: NewAccountFormProps) {
  const { t } = useTranslation();
  const restartAtHome = useRestartAtHome();
  const createAccount = useMutation({
    mutationFn: (account: NewAccount) =>
      apiSend('POST', path, { body: { ...account, token }, schema: noContent }),
    onSuccess: restartAtHome,
  });
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(newAccountSchema),
    defaultValues: { fullName: '', password: '' },
  });

  return (
    <Form
      submitLabel={submitLabel}
      isPending={createAccount.isPending}
      error={createAccount.error}
      onSubmit={handleSubmit((values) => {
        createAccount.mutate(values);
      })}
    >
      <TextField
        label={t('fields.fullName')}
        autoComplete="name"
        error={formState.errors.fullName}
        {...register('fullName')}
      />
      <PasswordField
        label={t('fields.password')}
        hint={t('fields.passwordHint')}
        autoComplete="new-password"
        error={formState.errors.password}
        {...register('password')}
      />
    </Form>
  );
}

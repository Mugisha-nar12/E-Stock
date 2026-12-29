import { newPasswordSchema, type NewPassword } from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { PasswordField } from '@/components/form/password-field';
import { PageHeader } from '@/components/page-header';
import { TextLink } from '@/components/ui/text-link';
import { useRestartSession } from '@/features/session/use-session';
import { apiSend, noContent } from '@/lib/api-client';
import { LinkPage } from './link-page';

export function ResetPasswordPage() {
  return <LinkPage page={ResetPassword} />;
}

function ResetPassword({ token }: { token: string }) {
  const { t } = useTranslation();
  const restartSession = useRestartSession();
  const resetPassword = useMutation({
    mutationFn: ({ password }: NewPassword) =>
      apiSend('POST', '/auth/reset-password', { body: { password, token }, schema: noContent }),
    onSuccess: restartSession,
  });
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '' },
  });

  if (resetPassword.isSuccess) {
    return (
      <div role="status" className="space-y-5">
        <PageHeader
          title={t('resetPassword.doneTitle')}
          description={t('resetPassword.doneDescription')}
        />
        <TextLink to="/sign-in">{t('signIn.submit')}</TextLink>
      </div>
    );
  }

  return (
    <>
      <PageHeader title={t('resetPassword.title')} description={t('resetPassword.description')} />
      <Form
        submitLabel={t('resetPassword.submit')}
        isPending={resetPassword.isPending}
        error={resetPassword.error}
        onSubmit={handleSubmit((values) => {
          resetPassword.mutate(values);
        })}
      >
        <PasswordField
          label={t('fields.newPassword')}
          hint={t('fields.passwordHint')}
          autoComplete="new-password"
          error={formState.errors.password}
          {...register('password')}
        />
      </Form>
      <p>
        <TextLink to="/forgot-password">{t('forgotPassword.submit')}</TextLink>
      </p>
    </>
  );
}

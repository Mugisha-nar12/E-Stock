import { signInSchema, type SignIn } from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { PasswordField } from '@/components/form/password-field';
import { TextField } from '@/components/form/text-field';
import { PageHeader } from '@/components/page-header';
import { TextLink } from '@/components/ui/text-link';
import { useRestartSession } from '@/features/session/use-session';
import { apiSend, noContent } from '@/lib/api-client';

export function SignInPage() {
  const { t } = useTranslation();
  const restartSession = useRestartSession();
  const signIn = useMutation({
    mutationFn: (body: SignIn) => apiSend('POST', '/auth/sign-in', { body, schema: noContent }),
    // `VisitorsOnly` then moves the user on.
    onSuccess: restartSession,
  });
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  return (
    <>
      <PageHeader title={t('signIn.title')} description={t('signIn.description')} />
      <Form
        submitLabel={t('signIn.submit')}
        isPending={signIn.isPending}
        error={signIn.error}
        onSubmit={handleSubmit((values) => {
          signIn.mutate(values);
        })}
      >
        <TextField
          label={t('fields.email')}
          type="email"
          autoComplete="username"
          error={formState.errors.email}
          {...register('email')}
        />
        <PasswordField
          label={t('fields.password')}
          autoComplete="current-password"
          error={formState.errors.password}
          {...register('password')}
        />
      </Form>
      <p>
        <TextLink to="/forgot-password">{t('signIn.forgotPassword')}</TextLink>
      </p>
      <p>
        {t('signIn.noAccount')} <TextLink to="/sign-up">{t('signIn.createAccount')}</TextLink>
      </p>
    </>
  );
}

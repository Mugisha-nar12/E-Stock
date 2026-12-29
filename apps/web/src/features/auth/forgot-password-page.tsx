import { useTranslation } from 'react-i18next';
import { TextLink } from '@/components/ui/text-link';
import { RequestLinkForm } from './request-link-form';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  return (
    <>
      <RequestLinkForm
        path="/auth/forgot-password"
        title={t('forgotPassword.title')}
        description={t('forgotPassword.description')}
        submitLabel={t('forgotPassword.submit')}
        sentMessage={(email) => t('checkEmail.passwordReset', { email })}
      />
      <p>
        <TextLink to="/sign-in">{t('common.backToSignIn')}</TextLink>
      </p>
    </>
  );
}

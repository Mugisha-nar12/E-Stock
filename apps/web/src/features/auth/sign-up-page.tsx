import { useTranslation } from 'react-i18next';
import { TextLink } from '@/components/ui/text-link';
import { RequestLinkForm } from './request-link-form';

export function SignUpPage() {
  const { t } = useTranslation();
  return (
    <>
      <RequestLinkForm
        path="/auth/sign-up"
        title={t('signUp.title')}
        description={t('signUp.description')}
        submitLabel={t('signUp.submit')}
        sentMessage={(email) => t('checkEmail.signUp', { email })}
      />
      <p>
        {t('signUp.haveAccount')} <TextLink to="/sign-in">{t('signIn.submit')}</TextLink>
      </p>
    </>
  );
}

import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { LinkPage } from './link-page';
import { NewAccountForm } from './new-account-form';

export function CompleteSignUpPage() {
  return <LinkPage page={CompleteSignUp} />;
}

function CompleteSignUp({ token }: { token: string }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('signUp.completeTitle')} description={t('signUp.completeDescription')} />
      <NewAccountForm
        path="/auth/sign-up/complete"
        token={token}
        submitLabel={t('signUp.completeSubmit')}
      />
    </>
  );
}

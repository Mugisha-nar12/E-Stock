import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { TextLink } from '@/components/ui/text-link';
import { useLinkToken } from './use-link-token';

/** Shows a page only when its address has the secret from the email. */
export function LinkPage({ page: Page }: { page: ComponentType<{ token: string }> }) {
  const { t } = useTranslation();
  const token = useLinkToken();
  if (token) {
    // The key starts the page afresh when another link is opened in the same tab.
    return <Page key={token} token={token} />;
  }
  return (
    <>
      <PageHeader title={t('link.missingTitle')} description={t('link.missingText')} />
      <TextLink to="/sign-in">{t('common.backToSignIn')}</TextLink>
    </>
  );
}

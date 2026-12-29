import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { TextLink } from '@/components/ui/text-link';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('notFound.title')} description={t('notFound.description')} />
      <TextLink to="/">{t('common.goToStart')}</TextLink>
    </>
  );
}

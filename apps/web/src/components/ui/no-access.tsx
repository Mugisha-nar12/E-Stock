import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';

/** Shown when someone opens the address of a page that their role cannot use. */
export function NoAccess() {
  const { t } = useTranslation();
  return <PageHeader title={t('noAccess.title')} description={t('errors.FORBIDDEN')} />;
}

import type { SetupResult } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { buttonClassName } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SuccessNotice } from '@/components/ui/success-notice';
import { TextLink } from '@/components/ui/text-link';

export function FinishedStep({ result }: { result: SetupResult }) {
  const { t } = useTranslation();
  const { categoriesAdded, locationsAdded } = result;
  const added = [
    t('setup.categoriesAdded', { count: categoriesAdded }),
    t('setup.locationsAdded', { count: locationsAdded }),
  ].join(' ');

  return (
    <>
      <PageHeader title={t('setup.finishedTitle')} description={t('setup.finishedDescription')} />
      <SuccessNotice message={added} />
      <Card className="space-y-4">
        <h2 className="font-semibold">{t('setup.nextTitle')}</h2>
        <Link to="/products/new" className={buttonClassName({ className: 'w-full sm:w-auto' })}>
          {t('setup.addProduct')}
        </Link>
        <ul className="space-y-3">
          <li>
            <TextLink to="/categories">{t('setup.seeCategories')}</TextLink>
          </li>
          <li>
            <TextLink to="/locations">{t('setup.seeLocations')}</TextLink>
          </li>
          <li>
            <TextLink to="/users">{t('setup.invite')}</TextLink>
          </li>
        </ul>
      </Card>
    </>
  );
}

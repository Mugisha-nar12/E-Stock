import { ArrowLeftRight, Boxes, Receipt, ShoppingCart, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { TextLink } from '@/components/ui/text-link';
import { ReportAccess } from './report-frame';

const reports: readonly {
  name: 'stock' | 'movements' | 'purchase' | 'sale';
  path: string;
  icon: LucideIcon;
}[] = [
  { name: 'stock', path: '/reports/stock', icon: Boxes },
  { name: 'movements', path: '/reports/movements', icon: ArrowLeftRight },
  { name: 'purchase', path: '/reports/purchases', icon: ShoppingCart },
  { name: 'sale', path: '/reports/sales', icon: Receipt },
];

export function ReportsPage() {
  const { t } = useTranslation();
  return (
    <ReportAccess>
      <PageHeader title={t('reports.title')} description={t('reports.description')} />
      <ul className="grid gap-4 sm:grid-cols-2">
        {reports.map(({ name, path, icon: Icon }) => (
          <li key={path} className="flex gap-4 rounded-xl border border-line bg-surface p-4 sm:p-6">
            <Icon aria-hidden="true" className="size-6 shrink-0 text-primary" />
            <div>
              <h2>
                <TextLink to={path}>{t(`reports.${name}.title`)}</TextLink>
              </h2>
              <p className="mt-1 text-ink-muted">{t(`reports.${name}.description`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </ReportAccess>
  );
}

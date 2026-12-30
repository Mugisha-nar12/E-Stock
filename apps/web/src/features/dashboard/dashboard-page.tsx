import type { StockSummary } from '@e-stock/contracts';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { z } from 'zod';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { TextLink } from '@/components/ui/text-link';
import { LocationFilter } from '@/features/locations/location-filter';
import { useActiveCompany, usePermission } from '@/features/session/use-session';
import { useStockSummary } from '@/features/stock/stock-queries';
import { cn } from '@/lib/cn';
import { toSearchParams } from '@/lib/search-params';
import { useFormat } from '@/lib/use-format';
import { RecentMovements, RecentTrades, StockAlerts } from './dashboard-lists';

export function DashboardPage() {
  const { t } = useTranslation();
  const { name } = useActiveCompany();
  const canSell = usePermission('sales.record');
  const canBuy = usePermission('purchases.manage');
  const [searchParams, setSearchParams] = useSearchParams();
  const locationId = z.uuid().safeParse(searchParams.get('locationId')).data;
  const summary = useStockSummary(locationId);

  return (
    <>
      <PageHeader
        title={t('dashboard.title')}
        description={t('dashboard.description', { name })}
        action={
          <div className="sm:min-w-60">
            <LocationFilter
              value={locationId}
              onChange={(id) => {
                setSearchParams(toSearchParams({ locationId: id }));
              }}
            />
          </div>
        }
      />
      {summary.isPending && <Loading />}
      {summary.isLoadingError && (
        <LoadError error={summary.error} onRetry={() => void summary.refetch()} />
      )}
      {summary.data?.productCount === 0 && <FirstSteps />}
      {summary.data && summary.data.productCount > 0 && (
        <>
          <Figures summary={summary.data} locationId={locationId} />
          {/* Two separate columns, so that a short list leaves no gap above the next one. */}
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <div className="space-y-6">
              <StockAlerts locationId={locationId} />
              {canSell && <RecentTrades kind="sale" locationId={locationId} />}
            </div>
            <div className="space-y-6">
              <RecentMovements locationId={locationId} />
              {canBuy && <RecentTrades kind="purchase" locationId={locationId} />}
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** For a company that has no products to show yet. */
function FirstSteps() {
  const { t } = useTranslation();
  const canManage = usePermission('products.manage');
  return (
    <Card className="space-y-3">
      <p role="status">{t(canManage ? 'dashboard.firstSteps' : 'products.empty')}</p>
      {canManage && <TextLink to="/products/new">{t('products.add')}</TextLink>}
    </Card>
  );
}

interface FiguresProps {
  summary: StockSummary;
  locationId: string | undefined;
}

function Figures({ summary, locationId }: FiguresProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const { value, productCount, lowCount, outCount } = summary;
  const stockLink = (alert: 'LOW' | 'OUT', count: number) =>
    count > 0 && (
      <TextLink to={`/stock?${toSearchParams({ locationId, alert }).toString()}`}>
        {t(`dashboard.see.${alert}`)}
      </TextLink>
    );
  return (
    <dl
      className={cn(
        'grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3',
        value !== null && 'lg:grid-cols-5',
      )}
    >
      {value !== null && (
        <Figure
          label={t('dashboard.stockValue')}
          value={format.price(value)}
          className="col-span-full lg:col-span-2"
          valueClassName="text-3xl"
        >
          {t('dashboard.stockValueHint')}
        </Figure>
      )}
      <Figure
        label={t('dashboard.products')}
        value={format.count(productCount)}
        className="col-span-2 md:col-span-1"
      >
        <TextLink to="/products">{t('dashboard.see.products')}</TextLink>
      </Figure>
      <Figure
        label={t('stock.alerts.LOW')}
        value={format.count(lowCount)}
        valueClassName={cn(lowCount > 0 && 'text-warning')}
      >
        {stockLink('LOW', lowCount)}
      </Figure>
      <Figure
        label={t('stock.alerts.OUT')}
        value={format.count(outCount)}
        valueClassName={cn(outCount > 0 && 'text-danger')}
      >
        {stockLink('OUT', outCount)}
      </Figure>
    </dl>
  );
}

interface FigureProps {
  label: string;
  value: string;
  className?: string;
  valueClassName?: string;
  children: ReactNode;
}

function Figure({ label, value, className, valueClassName, children }: FigureProps) {
  return (
    <div className={cn('bg-surface p-4 sm:p-5', className)}>
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd
        className={cn(
          'mt-1 text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums',
          valueClassName,
        )}
      >
        {value}
      </dd>
      {children && <dd className="mt-1 text-sm text-ink-muted">{children}</dd>}
    </div>
  );
}

import type { HealthResponse } from '@e-stock/contracts';
import { CircleCheck, CircleX, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';
import { useErrorText } from '@/lib/use-error-text';
import { useHealth } from './use-health';

export function SystemStatusPage() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { data, error, isPending, isFetching, refetch } = useHealth();

  return (
    <>
      <PageHeader
        title={t('status.title')}
        description={t('status.description')}
        action={
          <Button variant="secondary" disabled={isFetching} onClick={() => void refetch()}>
            <RefreshCw aria-hidden="true" className={cn('size-4', isFetching && 'animate-spin')} />
            {t('status.checkAgain')}
          </Button>
        }
      />
      <section aria-label={t('status.services')} aria-busy={isPending}>
        {isPending && <LoadingServices />}
        {error && <ErrorNotice title={t('status.unreachable')} message={errorText(error)} />}
        {data && !error && <ServiceList health={data} />}
      </section>
    </>
  );
}

function LoadingServices() {
  const { t } = useTranslation();
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{t('status.checking')}</span>
      <Skeleton className="h-7 w-full" />
      <Skeleton className="h-7 w-full" />
    </div>
  );
}

function ServiceList({ health }: { health: HealthResponse }) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <dl className="divide-y divide-line">
        <ServiceRow name={t('status.server')} isUp />
        <ServiceRow name={t('status.database')} isUp={health.database === 'up'} />
      </dl>
      <p className="mt-4 text-sm text-ink-muted">
        {t('status.lastChecked')}{' '}
        <time dateTime={health.checkedAt}>
          {new Date(health.checkedAt).toLocaleTimeString(i18n.language)}
        </time>
      </p>
    </>
  );
}

function ServiceRow({ name, isUp }: { name: string; isUp: boolean }) {
  const { t } = useTranslation();
  const Icon = isUp ? CircleCheck : CircleX;
  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
      <dt className="font-medium">{name}</dt>
      <dd>
        <Badge tone={isUp ? 'success' : 'danger'}>
          <Icon aria-hidden="true" />
          {t(isUp ? 'status.up' : 'status.down')}
        </Badge>
      </dd>
    </div>
  );
}

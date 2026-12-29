import type { HealthResponse } from '@e-stock/contracts';
import { CircleCheck, CircleX, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorNotice } from '@/components/ui/error-notice';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';
import { useHealth } from './use-health';

export function SystemStatusPage() {
  const { data, error, isPending, isFetching, refetch } = useHealth();

  return (
    <>
      <PageHeader
        title="System status"
        description="Shows whether E-Stock can reach its server and database."
        action={
          <Button variant="secondary" disabled={isFetching} onClick={() => void refetch()}>
            <RefreshCw aria-hidden="true" className={cn('size-4', isFetching && 'animate-spin')} />
            Check again
          </Button>
        }
      />
      <Card aria-label="Services" aria-busy={isPending}>
        {isPending && <LoadingServices />}
        {error && <ErrorNotice title="The server cannot be reached" message={error.message} />}
        {data && !error && <ServiceList health={data} />}
      </Card>
    </>
  );
}

function LoadingServices() {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Checking services</span>
      <Skeleton className="h-7 w-full" />
      <Skeleton className="h-7 w-full" />
    </div>
  );
}

function ServiceList({ health }: { health: HealthResponse }) {
  return (
    <>
      <dl className="divide-y divide-line">
        <ServiceRow name="Server" isUp />
        <ServiceRow name="Database" isUp={health.database === 'up'} />
      </dl>
      <p className="mt-4 text-sm text-ink-muted">
        Last checked at{' '}
        <time dateTime={health.checkedAt}>{new Date(health.checkedAt).toLocaleTimeString()}</time>
      </p>
    </>
  );
}

function ServiceRow({ name, isUp }: { name: string; isUp: boolean }) {
  const Icon = isUp ? CircleCheck : CircleX;
  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
      <dt className="font-medium">{name}</dt>
      <dd>
        <Badge tone={isUp ? 'success' : 'danger'}>
          <Icon aria-hidden="true" />
          {isUp ? 'Working' : 'Not available'}
        </Badge>
      </dd>
    </div>
  );
}

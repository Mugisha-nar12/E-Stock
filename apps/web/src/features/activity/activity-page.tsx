import {
  activityPageSchema,
  activityQuerySchema,
  type Activity,
  type ActivityQuery,
} from '@e-stock/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { DataList } from '@/components/ui/data-list';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { NoAccess } from '@/components/ui/no-access';
import { Pagination } from '@/components/ui/pagination';
import { usePermission } from '@/features/session/use-session';
import { apiGet } from '@/lib/api-client';
import { activityQueryKey } from '@/lib/query-keys';
import { useFormat } from '@/lib/use-format';

function readPage(params: URLSearchParams): ActivityQuery {
  const parsed = activityQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : activityQuerySchema.parse({});
}

export function ActivityPage() {
  return usePermission('activity.view') ? <ActivityHistory /> : <NoAccess />;
}

function ActivityHistory() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { page } = readPage(searchParams);
  const activity = useQuery({
    queryKey: [...activityQueryKey, page],
    queryFn: ({ signal }) =>
      apiGet(`/activity?page=${String(page)}`, { schema: activityPageSchema, signal }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader title={t('activity.title')} description={t('activity.description')} />
      <Card>
        {activity.isPending && <Loading />}
        {activity.isLoadingError && (
          <LoadError error={activity.error} onRetry={() => void activity.refetch()} />
        )}
        {activity.data && (
          <div className="space-y-4" aria-busy={activity.isPlaceholderData}>
            <ActivityList items={activity.data.items} />
            <Pagination
              page={page}
              total={activity.data.total}
              onChange={(next) => {
                setSearchParams({ page: String(next) });
              }}
            />
          </div>
        )}
      </Card>
    </>
  );
}

function ActivityList({ items }: { items: Activity[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <DataList
      label={t('activity.title')}
      rows={items}
      rowKey={({ id }) => id}
      columns={[
        {
          key: 'action',
          header: t('activity.action'),
          render: ({ action, subject }) => (
            <>
              {t(`activity.actions.${action}`)}
              {subject && (
                <span className="block text-sm font-normal text-ink-muted">{subject}</span>
              )}
            </>
          ),
        },
        { key: 'actor', header: t('activity.actor'), render: ({ actorName }) => actorName },
        {
          key: 'time',
          header: t('activity.time'),
          render: ({ createdAt }) => <time dateTime={createdAt}>{format.dateTime(createdAt)}</time>,
        },
      ]}
    />
  );
}

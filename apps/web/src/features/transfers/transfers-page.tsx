import { transferStatusSchema, type Transfer, type TransferQuery } from '@e-stock/contracts';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { SelectField } from '@/components/form/select-field';
import { PageHeader } from '@/components/page-header';
import { buttonClassName } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataList } from '@/components/ui/data-list';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { Pagination } from '@/components/ui/pagination';
import { LocationFilter } from '@/features/locations/location-filter';
import { toSearchParams } from '@/lib/search-params';
import { useFormat } from '@/lib/use-format';
import { readTransferQuery } from './transfer-filters';
import { TransferStatusBadge } from './transfer-status-badge';
import { useTransfers } from './transfers-queries';

export function TransfersPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = readTransferQuery(searchParams);
  const transfers = useTransfers(query);

  const showTransfers = (change: Partial<TransferQuery>) => {
    setSearchParams(toSearchParams({ ...query, page: 1, ...change }));
  };

  return (
    <>
      <PageHeader
        title={t('transfers.title')}
        description={t('transfers.description')}
        action={
          <Link to="/transfers/new" className={buttonClassName()}>
            <Plus aria-hidden="true" className="size-4" />
            {t('transfers.add')}
          </Link>
        }
      />
      <Card className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t('transfers.status')}
            value={query.status ?? ''}
            onChange={(event) => {
              const { data } = transferStatusSchema.safeParse(event.target.value);
              showTransfers({ status: data });
            }}
          >
            <option value="">{t('transfers.allStatuses')}</option>
            {transferStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {t(`transfers.statuses.${status}`)}
              </option>
            ))}
          </SelectField>
          <LocationFilter
            value={query.locationId}
            onChange={(locationId) => {
              showTransfers({ locationId });
            }}
          />
        </div>
        {transfers.isPending && <Loading />}
        {transfers.isLoadingError && (
          <LoadError error={transfers.error} onRetry={() => void transfers.refetch()} />
        )}
        {transfers.data?.total === 0 && (
          <p role="status" className="text-ink-muted">
            {t(query.status || query.locationId ? 'transfers.noMatches' : 'transfers.empty')}
          </p>
        )}
        {transfers.data && transfers.data.total > 0 && (
          <div className="space-y-4" aria-busy={transfers.isPlaceholderData}>
            <TransferList transfers={transfers.data.items} />
            <Pagination
              page={query.page}
              total={transfers.data.total}
              onChange={(page) => {
                showTransfers({ page });
              }}
            />
          </div>
        )}
      </Card>
    </>
  );
}

function TransferList({ transfers }: { transfers: Transfer[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <DataList
      label={t('transfers.title')}
      rows={transfers}
      rowKey={({ id }) => id}
      columns={[
        {
          key: 'transfer',
          header: t('transfers.transfer'),
          render: ({ reference, from, to, productCount }) => (
            <>
              {reference}
              <span className="block text-sm font-normal text-ink-muted">
                {t('transfers.route', { from: from.name, to: to.name })}
              </span>
              <span className="block text-sm font-normal text-ink-muted">
                {t('transfers.productCount', { count: productCount })}
              </span>
            </>
          ),
        },
        {
          key: 'status',
          header: t('transfers.status'),
          render: ({ status }) => <TransferStatusBadge status={status} />,
        },
        {
          key: 'requested',
          header: t('transfers.requested'),
          render: ({ createdAt, requestedBy }) => (
            <>
              <time dateTime={createdAt}>{format.dateTime(createdAt)}</time>
              <span className="block text-sm text-ink-muted">{requestedBy}</span>
            </>
          ),
        },
      ]}
      actions={{
        header: t('common.actions'),
        render: ({ id, reference }) => (
          <Link
            to={`/transfers/${id}`}
            className={buttonClassName({ variant: 'secondary' })}
            aria-label={t('transfers.openNamed', { reference })}
          >
            {t('stock.open')}
          </Link>
        ),
      }}
    />
  );
}

import {
  tradeQuerySchema,
  tradeStatusSchema,
  type Trade,
  type TradeQuery,
} from '@e-stock/contracts';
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
import { NoAccess } from '@/components/ui/no-access';
import { Pagination } from '@/components/ui/pagination';
import { LocationFilter } from '@/features/locations/location-filter';
import { usePermission } from '@/features/session/use-session';
import { toSearchParams } from '@/lib/search-params';
import { useFormat } from '@/lib/use-format';
import { tradeKinds, type TradeKind } from './trade-kind';
import { TradeStatusBadge } from './trade-status-badge';
import { useTrades } from './trades-queries';

export function PurchasesPage() {
  return <TradesPage kind="purchase" />;
}

export function SalesPage() {
  return <TradesPage kind="sale" />;
}

function TradesPage({ kind }: { kind: TradeKind }) {
  return usePermission(tradeKinds[kind].record) ? <Trades kind={kind} /> : <NoAccess />;
}

/** The address holds the filters, so that Back, reload and shared links keep them. */
function readQuery(params: URLSearchParams): TradeQuery {
  const parsed = tradeQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : tradeQuerySchema.parse({});
}

function Trades({ kind }: { kind: TradeKind }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = readQuery(searchParams);
  const trades = useTrades(kind, query);
  const isFiltered = Boolean(query.status ?? query.locationId);

  const showTrades = (change: Partial<TradeQuery>) => {
    setSearchParams(toSearchParams({ ...query, page: 1, ...change }));
  };

  return (
    <>
      <PageHeader
        title={t(`trades.${kind}.title`)}
        description={t(`trades.${kind}.description`)}
        action={
          <Link to={`${tradeKinds[kind].path}/new`} className={buttonClassName()}>
            <Plus aria-hidden="true" className="size-4" />
            {t(`trades.${kind}.add`)}
          </Link>
        }
      />
      <Card className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t('common.status')}
            value={query.status ?? ''}
            onChange={(event) => {
              const { data } = tradeStatusSchema.safeParse(event.target.value);
              showTrades({ status: data });
            }}
          >
            <option value="">{t(`trades.${kind}.all`)}</option>
            {tradeStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {t(`trades.statuses.${status}`)}
              </option>
            ))}
          </SelectField>
          <LocationFilter
            value={query.locationId}
            onChange={(locationId) => {
              showTrades({ locationId });
            }}
          />
        </div>
        {trades.isPending && <Loading />}
        {trades.isLoadingError && (
          <LoadError error={trades.error} onRetry={() => void trades.refetch()} />
        )}
        {trades.data?.total === 0 && (
          <p role="status" className="text-ink-muted">
            {t(`trades.${kind}.${isFiltered ? 'noMatches' : 'empty'}`)}
          </p>
        )}
        {trades.data && trades.data.total > 0 && (
          <div className="space-y-4" aria-busy={trades.isPlaceholderData}>
            <TradeList kind={kind} trades={trades.data.items} />
            <Pagination
              page={query.page}
              total={trades.data.total}
              onChange={(page) => {
                showTrades({ page });
              }}
            />
          </div>
        )}
      </Card>
    </>
  );
}

function TradeList({ kind, trades }: { kind: TradeKind; trades: Trade[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <DataList
      label={t(`trades.${kind}.title`)}
      rows={trades}
      rowKey={({ id }) => id}
      columns={[
        {
          key: 'trade',
          header: t(`trades.${kind}.one`),
          render: ({ reference, contact, productCount }) => (
            <>
              {reference}
              {contact && <span className="block font-normal">{contact.name}</span>}
              <span className="block text-sm font-normal text-ink-muted">
                {t('trades.productCount', { count: productCount })}
              </span>
            </>
          ),
        },
        {
          key: 'date',
          header: t('trades.date'),
          render: ({ date, location }) => (
            <>
              <time dateTime={date}>{format.day(date)}</time>
              <span className="block text-sm text-ink-muted">{location.name}</span>
            </>
          ),
        },
        {
          key: 'total',
          header: t('trades.total'),
          render: ({ total }) => <span className="tabular-nums">{format.price(total)}</span>,
        },
        {
          key: 'status',
          header: t('common.status'),
          render: ({ status }) => <TradeStatusBadge status={status} />,
        },
      ]}
      actions={{
        header: t('common.actions'),
        render: ({ id, reference }) => (
          <Link
            to={`${tradeKinds[kind].path}/${id}`}
            className={buttonClassName({ variant: 'secondary' })}
            aria-label={t('trades.openNamed', { reference })}
          >
            {t('stock.open')}
          </Link>
        ),
      }}
    />
  );
}

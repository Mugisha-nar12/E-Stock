import type { Page } from '@e-stock/contracts';
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/card';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { TextLink } from '@/components/ui/text-link';
import { StockAlertBadge } from '@/features/stock/stock-alert-badge';
import { StockLevel } from '@/features/stock/stock-level';
import { useStock, useStockMovements } from '@/features/stock/stock-queries';
import { tradeKinds, type TradeKind } from '@/features/trades/trade-kind';
import { useTrades } from '@/features/trades/trades-queries';
import { toSearchParams } from '@/lib/search-params';
import { useFormat } from '@/lib/use-format';

const SHOWN_ROWS = 5;

interface AtLocation {
  locationId: string | undefined;
}

interface ShortListProps<Item> {
  title: string;
  list: UseQueryResult<Page<Item>>;
  emptyText: string;
  /** The page with the whole list. */
  allPath: string;
  allText: string;
  itemKey: (item: Item) => string;
  children: (item: Item) => ReactNode;
}

/** The first few items of a longer list. */
function ShortList<Item>({
  title,
  list,
  emptyText,
  allPath,
  allText,
  itemKey,
  children,
}: ShortListProps<Item>) {
  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {list.data && list.data.total > 0 && (
          <TextLink to={allPath} className="text-sm">
            {allText}
          </TextLink>
        )}
      </div>
      {list.isPending && <Loading />}
      {list.isLoadingError && <LoadError error={list.error} onRetry={() => void list.refetch()} />}
      {list.data?.total === 0 && <p className="text-ink-muted">{emptyText}</p>}
      {list.data && list.data.total > 0 && (
        <ul aria-label={title} className="-my-3 divide-y divide-line">
          {list.data.items.slice(0, SHOWN_ROWS).map((item) => (
            <li key={itemKey(item)} className="flex items-start justify-between gap-4 py-3">
              {children(item)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Lines({ main, extra }: { main: ReactNode; extra: ReactNode }) {
  return (
    <div className="min-w-0 wrap-anywhere">
      {main}
      <span className="block text-sm text-ink-muted">{extra}</span>
    </div>
  );
}

export function StockAlerts({ locationId }: AtLocation) {
  const { t } = useTranslation();
  const format = useFormat();
  const alert = 'ANY';
  return (
    <ShortList
      title={t('dashboard.alerts')}
      list={useStock({ search: '', alert, locationId, page: 1 })}
      emptyText={t('dashboard.noAlerts')}
      allPath={`/stock?${toSearchParams({ locationId, alert }).toString()}`}
      allText={t('dashboard.see.alerts')}
      itemKey={({ product }) => product.id}
    >
      {(item) => (
        <>
          <div className="min-w-0 space-y-2 wrap-anywhere">
            <div>
              <TextLink isRowName to={`/stock/${item.product.id}`}>
                {item.product.name}
              </TextLink>
            </div>
            <StockLevel {...item} />
          </div>
          <div className="flex flex-col items-end gap-1.5 text-right tabular-nums">
            <span>{format.quantity(item.quantity, item.product.unit)}</span>
            <StockAlertBadge alert={item.alert} />
          </div>
        </>
      )}
    </ShortList>
  );
}

export function RecentMovements({ locationId }: AtLocation) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <ShortList
      title={t('dashboard.movements')}
      list={useStockMovements({ locationId, page: 1 })}
      emptyText={t('movements.empty')}
      allPath={`/movements?${toSearchParams({ locationId }).toString()}`}
      allText={t('dashboard.see.movements')}
      itemKey={({ id }) => id}
    >
      {({ product, locationName, quantityChange, postedAt, transaction }) => (
        <>
          <Lines
            main={
              <TextLink isRowName to={`/stock/${product.id}`}>
                {product.name}
              </TextLink>
            }
            extra={
              <>
                {t(`movements.types.${transaction.type}`)} · {locationName} ·{' '}
                <time dateTime={postedAt}>{format.dateTime(postedAt)}</time>
              </>
            }
          />
          <span className="shrink-0 text-right tabular-nums">
            {format.change(quantityChange, product.unit)}
          </span>
        </>
      )}
    </ShortList>
  );
}

export function RecentTrades({ kind, locationId }: AtLocation & { kind: TradeKind }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { path } = tradeKinds[kind];
  // Cancelled ones changed nothing in the end.
  const filters = { status: 'CONFIRMED', locationId } as const;
  return (
    <ShortList
      title={t(`dashboard.${kind}`)}
      list={useTrades(kind, { ...filters, page: 1 })}
      emptyText={t(`trades.${kind}.empty`)}
      allPath={`${path}?${toSearchParams(filters).toString()}`}
      allText={t(`dashboard.see.${kind}`)}
      itemKey={({ id }) => id}
    >
      {({ id, reference, contact, date, location, total }) => (
        <>
          <Lines
            main={
              <TextLink isRowName to={`${path}/${id}`}>
                {reference}
              </TextLink>
            }
            extra={
              <>
                {[contact?.name, location.name].filter(Boolean).join(' · ')} ·{' '}
                <time dateTime={date}>{format.day(date)}</time>
              </>
            }
          />
          <span className="shrink-0 text-right tabular-nums">{format.price(total)}</span>
        </>
      )}
    </ShortList>
  );
}

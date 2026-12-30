import type { TradeDetails, TradeItem } from '@e-stock/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { BackLink } from '@/components/ui/back-link';
import { Card } from '@/components/ui/card';
import { DataList } from '@/components/ui/data-list';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { NoAccess } from '@/components/ui/no-access';
import { SuccessNotice } from '@/components/ui/success-notice';
import { TextLink } from '@/components/ui/text-link';
import { usePermission } from '@/features/session/use-session';
import { useFormat } from '@/lib/use-format';
import { CancelDialog } from './cancel-dialog';
import { tradeKinds, type TradeKind } from './trade-kind';
import { TradeStatusBadge } from './trade-status-badge';
import { useTrade } from './trades-queries';

/** Set by the page that saves a new purchase or sale. */
export interface TradePageState {
  isNew: boolean;
}

export function PurchasePage() {
  return <TradePage kind="purchase" />;
}

export function SalePage() {
  return <TradePage kind="sale" />;
}

function TradePage({ kind }: { kind: TradeKind }) {
  return usePermission(tradeKinds[kind].record) ? <LoadedTrade kind={kind} /> : <NoAccess />;
}

function LoadedTrade({ kind }: { kind: TradeKind }) {
  const { t } = useTranslation();
  const { tradeId = '' } = useParams();
  const trade = useTrade(kind, tradeId);
  return (
    <>
      <BackLink to={tradeKinds[kind].path}>{t(`trades.${kind}.back`)}</BackLink>
      {trade.isPending && <Loading />}
      {trade.isLoadingError && (
        <LoadError error={trade.error} onRetry={() => void trade.refetch()} />
      )}
      {trade.data && <Trade key={tradeId} kind={kind} trade={trade.data} />}
    </>
  );
}

function Trade({ kind, trade }: { kind: TradeKind; trade: TradeDetails }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { state } = useLocation() as { state: TradePageState | null };
  const [message, setMessage] = useState<string | null>(
    state?.isNew ? t(`trades.${kind}.saved`) : null,
  );
  const { cancellation } = trade;

  return (
    <>
      <PageHeader title={trade.reference} description={t(`trades.${kind}.one`)} />
      {message && <SuccessNotice message={message} />}
      <Card className="space-y-4">
        <TradeStatusBadge status={trade.status} />
        {cancellation && (
          <div>
            <p className="font-medium wrap-anywhere">{cancellation.reason}</p>
            <p className="text-sm text-ink-muted">
              <time dateTime={cancellation.cancelledAt}>
                {format.dateTime(cancellation.cancelledAt)}
              </time>{' '}
              · {cancellation.cancelledBy}
            </p>
          </div>
        )}
        <Facts kind={kind} trade={trade} />
        {trade.canCancel && (
          <CancelDialog
            kind={kind}
            trade={trade}
            onDone={() => {
              setMessage(t(`trades.${kind}.cancelled`));
            }}
          />
        )}
      </Card>
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">{t('trades.products')}</h2>
        <ItemList kind={kind} items={trade.items} />
        <p className="flex justify-between gap-4 border-t border-line pt-4 text-lg font-semibold">
          <span>{t('trades.total')}</span>
          <span className="tabular-nums">{format.price(trade.total)}</span>
        </p>
      </Card>
    </>
  );
}

function Facts({ kind, trade }: { kind: TradeKind; trade: TradeDetails }) {
  const { t } = useTranslation();
  const format = useFormat();
  const facts = [
    [t(`contacts.${tradeKinds[kind].contact}.one`), trade.contact?.name],
    [t(`trades.${kind}.location`), trade.location.name],
    [t('trades.date'), format.day(trade.date)],
    [t(`trades.${kind}.invoiceNumber`), trade.invoiceNumber],
    [t('trades.recorded'), `${format.dateTime(trade.createdAt)} · ${trade.createdBy}`],
    [t('trades.note'), trade.note],
  ] as const;
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-ink-muted">{label}</dt>
          <dd className="font-medium wrap-anywhere">{value ?? t('common.notGiven')}</dd>
        </div>
      ))}
    </dl>
  );
}

function ItemList({ kind, items }: { kind: TradeKind; items: TradeItem[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <DataList
      label={t('trades.products')}
      rows={items}
      rowKey={({ product }) => product.id}
      columns={[
        {
          key: 'product',
          header: t('trades.product'),
          render: ({ product }) => <TextLink to={`/stock/${product.id}`}>{product.name}</TextLink>,
        },
        {
          key: 'quantity',
          header: t('trades.quantity'),
          isNumeric: true,
          render: ({ quantity, product }) => format.quantity(quantity, product.unit),
        },
        {
          key: 'unitPrice',
          header: t(`trades.${kind}.unitPrice`),
          isNumeric: true,
          render: ({ unitPrice }) => format.price(unitPrice),
        },
        {
          key: 'lineTotal',
          header: t('trades.lineTotal'),
          isNumeric: true,
          render: ({ lineTotal }) => format.price(lineTotal),
        },
      ]}
    />
  );
}

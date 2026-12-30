import type { TransferAction, TransferDetails, TransferItem } from '@e-stock/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataList, type Column } from '@/components/ui/data-list';
import { ErrorNotice } from '@/components/ui/error-notice';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { SuccessNotice } from '@/components/ui/success-notice';
import { TextLink } from '@/components/ui/text-link';
import { useErrorText } from '@/lib/use-error-text';
import { useFormat } from '@/lib/use-format';
import { QuantitiesDialog } from './quantities-dialog';
import { ReasonDialog } from './reason-dialog';
import { TransferStatusBadge } from './transfer-status-badge';
import { useTransfer, useTransferStep } from './transfers-queries';

/** Set by the page that creates a transfer. */
export interface TransferPageState {
  isNew: boolean;
}

export function TransferPage() {
  const { t } = useTranslation();
  const { transferId = '' } = useParams();
  const transfer = useTransfer(transferId);
  return (
    <>
      <BackLink to="/transfers">{t('transfers.back')}</BackLink>
      {transfer.isPending && <Loading />}
      {transfer.isLoadingError && (
        <LoadError error={transfer.error} onRetry={() => void transfer.refetch()} />
      )}
      {transfer.data && <Transfer key={transferId} transfer={transfer.data} />}
    </>
  );
}

function Transfer({ transfer }: { transfer: TransferDetails }) {
  const { t } = useTranslation();
  const { state } = useLocation() as { state: TransferPageState | null };
  const [message, setMessage] = useState<string | null>(state?.isNew ? t('transfers.saved') : null);
  const { reference, status, note, items } = transfer;
  const route = { from: transfer.from.name, to: transfer.to.name };

  return (
    <>
      <PageHeader title={reference} description={t('transfers.route', route)} />
      {message && <SuccessNotice message={message} />}
      <Card className="space-y-4">
        <TransferStatusBadge status={status} />
        <p>{t(`transfers.nextSteps.${status}`, route)}</p>
        <TransferActions
          transfer={transfer}
          onDone={(action) => {
            setMessage(t(`transfers.results.${action}`));
          }}
        />
      </Card>
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">{t('transfers.products')}</h2>
        <ItemList items={items} />
        {note && (
          <div>
            <h3 className="text-sm text-ink-muted">{t('transfers.note')}</h3>
            <p className="wrap-anywhere whitespace-pre-line">{note}</p>
          </div>
        )}
      </Card>
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">{t('transfers.history')}</h2>
        <TransferHistory events={transfer.events} />
      </Card>
    </>
  );
}

interface TransferActionsProps {
  transfer: TransferDetails;
  onDone: (action: TransferAction) => void;
}

/** Shows only what the API says this person may do now. */
function TransferActions({ transfer, onDone }: TransferActionsProps) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const approve = useTransferStep(transfer.id);
  if (transfer.actions.length === 0) {
    return null;
  }
  return (
    <>
      {approve.error && (
        <ErrorNotice title={t('errors.title')} message={errorText(approve.error)} />
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {transfer.actions.map((action) => {
          const finish = () => {
            onDone(action);
          };
          switch (action) {
            case 'APPROVE':
              return (
                <Button
                  key={action}
                  disabled={approve.isPending}
                  onClick={() => {
                    approve.mutate({ path: 'approval' }, { onSuccess: finish });
                  }}
                >
                  {t('transfers.actions.APPROVE')}
                </Button>
              );
            case 'SEND':
            case 'RECEIVE':
              return (
                <QuantitiesDialog
                  key={action}
                  transfer={transfer}
                  action={action}
                  onDone={finish}
                />
              );
            case 'REJECT':
            case 'CANCEL':
              return (
                <ReasonDialog
                  key={action}
                  transferId={transfer.id}
                  action={action}
                  onDone={finish}
                />
              );
          }
        })}
      </div>
    </>
  );
}

function ItemList({ items }: { items: TransferItem[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  const isSent = items.some(({ sentQuantity }) => sentQuantity !== null);
  const isReceived = items.some(({ receivedQuantity }) => receivedQuantity !== null);
  const isShort = items.some(({ missingQuantity }) => Number(missingQuantity) > 0);

  const quantityColumn = (
    key: 'requestedQuantity' | 'sentQuantity' | 'receivedQuantity' | 'missingQuantity',
    header: string,
  ): Column<TransferItem> => ({
    key,
    header,
    isNumeric: true,
    render: (item) => format.quantity(item[key] ?? '0', item.product.unit),
  });

  return (
    <DataList
      label={t('transfers.products')}
      rows={items}
      rowKey={({ product }) => product.id}
      columns={[
        {
          key: 'product',
          header: t('transfers.product'),
          render: ({ product }) => <TextLink to={`/stock/${product.id}`}>{product.name}</TextLink>,
        },
        quantityColumn('requestedQuantity', t('transfers.asked')),
        ...(isSent ? [quantityColumn('sentQuantity', t('transfers.sent'))] : []),
        ...(isReceived ? [quantityColumn('receivedQuantity', t('transfers.received'))] : []),
        ...(isShort ? [quantityColumn('missingQuantity', t('transfers.missing'))] : []),
      ]}
    />
  );
}

function TransferHistory({ events }: Pick<TransferDetails, 'events'>) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <ol className="space-y-4">
      {events.map(({ id, status, note, doneBy, createdAt }, index) => (
        <li key={id} className="border-l-2 border-line pl-4">
          <p className="font-medium">
            {/* The first event is always the request, also when it needed no approval. */}
            {t(`transfers.events.${index === 0 ? 'PENDING_APPROVAL' : status}`)}
          </p>
          {note && <p className="wrap-anywhere">{note}</p>}
          <p className="text-sm text-ink-muted">
            <time dateTime={createdAt}>{format.dateTime(createdAt)}</time> · {doneBy}
          </p>
        </li>
      ))}
    </ol>
  );
}

import { roleHasPermission, type StockMovement, type StockMovementQuery } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { DataList, type Column } from '@/components/ui/data-list';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { Pagination } from '@/components/ui/pagination';
import { TextLink } from '@/components/ui/text-link';
import { useActiveCompany, usePermission } from '@/features/session/use-session';
import { useFormat } from '@/lib/use-format';
import { ReverseDialog } from './reverse-dialog';
import { useStockMovements } from './stock-queries';

interface MovementHistoryProps {
  query: StockMovementQuery;
  onPageChange: (page: number) => void;
  onReversed: () => void;
  emptyText: string;
}

/** Names each product unless the history is about a single one. */
export function MovementHistory({
  query,
  onPageChange,
  onReversed,
  emptyText,
}: MovementHistoryProps) {
  const movements = useStockMovements(query);
  if (movements.isPending) {
    return movements.fetchStatus === 'idle' ? null : <Loading />;
  }
  if (movements.isLoadingError) {
    return <LoadError error={movements.error} onRetry={() => void movements.refetch()} />;
  }
  const { items, total } = movements.data;
  if (total === 0) {
    return (
      <p role="status" className="text-ink-muted">
        {emptyText}
      </p>
    );
  }
  return (
    <div className="space-y-4" aria-busy={movements.isPlaceholderData}>
      <MovementList
        movements={items}
        showsProduct={query.productId === undefined}
        onReversed={onReversed}
      />
      <Pagination page={query.page} total={total} onChange={onPageChange} />
    </div>
  );
}

interface MovementListProps {
  movements: StockMovement[];
  showsProduct: boolean;
  onReversed: () => void;
}

function MovementList({ movements, showsProduct, onReversed }: MovementListProps) {
  const { t } = useTranslation();
  const canCorrect = usePermission('stock.correct');
  const format = useFormat();
  const columns: [Column<StockMovement>, ...Column<StockMovement>[]] = [
    {
      key: 'entry',
      header: t('movements.entry'),
      render: ({ product, transaction }) => (
        <div className="space-y-1">
          {showsProduct && <TextLink to={`/stock/${product.id}`}>{product.name}</TextLink>}
          <div>
            {t(`movements.types.${transaction.type}`)}{' '}
            {transaction.isReversed && <Badge tone="neutral">{t('movements.reversed')}</Badge>}
          </div>
          <EntryNotes transaction={transaction} />
        </div>
      ),
    },
    {
      key: 'location',
      header: t('stock.location'),
      render: ({ locationName }) => locationName,
    },
    {
      key: 'change',
      header: t('movements.change'),
      isNumeric: true,
      render: ({ quantityChange, product }) => format.change(quantityChange, product.unit),
    },
    {
      key: 'balanceAfter',
      header: t('movements.balanceAfter'),
      isNumeric: true,
      render: ({ balanceAfter, product }) => format.quantity(balanceAfter, product.unit),
    },
    {
      key: 'posted',
      header: t('movements.posted'),
      render: ({ postedAt, postedBy }) => (
        <>
          <time dateTime={postedAt}>{format.dateTime(postedAt)}</time>
          <span className="block text-sm text-ink-muted">{postedBy}</span>
        </>
      ),
    },
  ];

  return (
    <DataList
      label={t('movements.title')}
      rows={movements}
      rowKey={({ id }) => id}
      columns={columns}
      {...(canCorrect && {
        actions: {
          header: t('common.actions'),
          render: (movement: StockMovement) =>
            movement.transaction.type !== 'REVERSAL' &&
            movement.transaction.document === null &&
            !movement.transaction.isReversed && (
              <ReverseDialog movement={movement} onReversed={onReversed} />
            ),
        },
      })}
    />
  );
}

const documentPages = {
  TRANSFER: { path: '/transfers', permission: 'transfers.record' },
  PURCHASE: { path: '/purchases', permission: 'purchases.manage' },
  SALE: { path: '/sales', permission: 'sales.record' },
} as const;

function EntryNotes({ transaction }: Pick<StockMovement, 'transaction'>) {
  const { t } = useTranslation();
  const { role } = useActiveCompany();
  const { reason, reference, document } = transaction;
  const page = document && documentPages[document.type];
  const linksToDocument = page !== null && roleHasPermission(role, page.permission);
  const notes = [
    reason,
    !linksToDocument && reference && t('movements.reference', { reference }),
  ].filter(Boolean);
  return (
    <>
      {linksToDocument && (
        <TextLink to={`${page.path}/${document?.id ?? ''}`} className="text-sm">
          {reference}
        </TextLink>
      )}
      {notes.length > 0 && (
        <p className="text-sm font-normal wrap-anywhere text-ink-muted">{notes.join(' · ')}</p>
      )}
    </>
  );
}

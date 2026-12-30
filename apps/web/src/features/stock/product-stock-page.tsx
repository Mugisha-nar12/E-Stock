import type { Location, StockItem } from '@e-stock/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { BackLink } from '@/components/ui/back-link';
import { Card } from '@/components/ui/card';
import { DataList } from '@/components/ui/data-list';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { SuccessNotice } from '@/components/ui/success-notice';
import { TextLink } from '@/components/ui/text-link';
import { useLocations } from '@/features/locations/locations-queries';
import { usePermission } from '@/features/session/use-session';
import { toSearchParams } from '@/lib/search-params';
import { useFormat } from '@/lib/use-format';
import { InTransit } from './in-transit';
import { MovementHistory } from './movement-history';
import { StockAlertBadge } from './stock-alert-badge';
import { StockEntryDialog } from './stock-entry-dialog';
import { readMovementQuery } from './stock-filters';
import { useStockItem } from './stock-queries';

export function ProductStockPage() {
  const { t } = useTranslation();
  const { productId = '' } = useParams();
  const stock = useStockItem(productId);
  const locations = useLocations();
  const failed = [stock, locations].find(({ isLoadingError }) => isLoadingError);

  return (
    <>
      <BackLink to="/stock">{t('stock.back')}</BackLink>
      {failed?.error && <LoadError error={failed.error} onRetry={() => void failed.refetch()} />}
      {!failed && (stock.isPending || locations.isPending) && <Loading />}
      {stock.data && locations.data && (
        <ProductStock key={productId} stock={stock.data} locations={locations.data} />
      )}
    </>
  );
}

interface ProductStockProps {
  stock: StockItem;
  locations: Location[];
}

function ProductStock({ stock, locations }: ProductStockProps) {
  const { t } = useTranslation();
  const { product } = stock;
  const [message, setMessage] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const { page } = readMovementQuery(searchParams);

  return (
    <>
      <PageHeader
        title={product.name}
        description={t('products.detailsDescription', { sku: product.sku })}
      />
      {message && <SuccessNotice message={message} />}
      <Card className="space-y-5">
        <Balances stock={stock} />
        <EntryButtons stock={stock} locations={locations} onSaved={setMessage} />
      </Card>
      <Card className="space-y-5">
        <h2 className="text-lg font-semibold">{t('movements.title')}</h2>
        <MovementHistory
          query={{ productId: product.id, page }}
          onPageChange={(next) => {
            setSearchParams(toSearchParams({ page: next }));
          }}
          onReversed={() => {
            setMessage(t('movements.reversedMessage'));
          }}
          emptyText={t('stock.noHistory')}
        />
      </Card>
    </>
  );
}

function Balances({ stock }: { stock: StockItem }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { product, quantity, minimumStock, alert, inTransit, balances } = stock;
  return (
    <>
      <div>
        <h2 className="text-sm text-ink-muted">{t('stock.inStock')}</h2>
        <p className="text-3xl font-semibold tracking-tight wrap-anywhere">
          {format.quantity(quantity, product.unit)}
        </p>
        <InTransit quantity={inTransit} unit={product.unit} />
        {alert && (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <StockAlertBadge alert={alert} />
            {t('stock.minimum', { quantity: format.quantity(minimumStock, product.unit) })}
          </p>
        )}
      </div>
      {balances.length > 0 && (
        <DataList
          label={t('stock.byLocation')}
          rows={balances}
          rowKey={({ locationId }) => locationId}
          columns={[
            {
              key: 'location',
              header: t('stock.location'),
              render: ({ locationName }) => locationName,
            },
            {
              key: 'quantity',
              header: t('stock.quantity'),
              isNumeric: true,
              render: (balance) => format.quantity(balance.quantity, product.unit),
            },
          ]}
        />
      )}
    </>
  );
}

/** Offers only the entries that can succeed. */
function EntryButtons({
  stock,
  locations,
  onSaved,
}: ProductStockProps & { onSaved: (message: string) => void }) {
  const { t } = useTranslation();
  const canCorrect = usePermission('stock.correct');
  const canManageLocations = usePermission('locations.manage');
  const inUse = locations.filter(({ status }) => status === 'ACTIVE');
  const quantities = new Map(stock.balances.map((balance) => [balance.locationId, balance]));
  const withStock = inUse.filter(({ id }) => Number(quantities.get(id)?.quantity ?? 0) > 0);
  const withoutHistory = inUse.filter(({ id }) => !quantities.has(id));

  if (inUse.length === 0) {
    return (
      <p className="text-ink-muted">
        {t(canManageLocations ? 'stock.noLocation' : 'locations.emptyAssigned')}{' '}
        {canManageLocations && <TextLink to="/locations">{t('stock.goToLocations')}</TextLink>}
      </p>
    );
  }
  const shared = { stock, onSaved };
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <StockEntryDialog type="STOCK_IN" locations={inUse} {...shared} />
      {withStock.length > 0 && (
        <StockEntryDialog type="STOCK_OUT" locations={withStock} {...shared} />
      )}
      {canCorrect && withoutHistory.length > 0 && (
        <StockEntryDialog type="OPENING_BALANCE" locations={withoutHistory} {...shared} />
      )}
      {canCorrect && stock.balances.length > 0 && (
        <StockEntryDialog type="ADJUSTMENT" locations={inUse} {...shared} />
      )}
    </div>
  );
}

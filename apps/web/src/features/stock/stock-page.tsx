import type { StockItem, StockQuery } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { SearchField } from '@/components/form/search-field';
import { PageHeader } from '@/components/page-header';
import { buttonClassName } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataList } from '@/components/ui/data-list';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { Pagination } from '@/components/ui/pagination';
import { TextLink } from '@/components/ui/text-link';
import { CategoryFilter } from '@/features/categories/category-filter';
import { LocationFilter } from '@/features/locations/location-filter';
import { toSearchParams } from '@/lib/search-params';
import { useFormat } from '@/lib/use-format';
import { InTransit } from './in-transit';
import { StockAlertBadge } from './stock-alert-badge';
import { StockAlertField } from './stock-alert-field';
import { readStockQuery } from './stock-filters';
import { StockLevel } from './stock-level';
import { useStock } from './stock-queries';

export function StockPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = readStockQuery(searchParams);
  const stock = useStock(query);

  const showStock = (change: Partial<StockQuery>) => {
    // Another filter means another list, which starts at its first page.
    setSearchParams(toSearchParams({ ...query, page: 1, ...change }));
  };

  return (
    <>
      <PageHeader title={t('stock.title')} description={t('stock.description')} />
      <Card className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <SearchField
            label={t('products.searchLabel')}
            value={query.search}
            onSearch={(search) => {
              showStock({ search });
            }}
          />
          <CategoryFilter
            value={query.categoryId}
            onChange={(categoryId) => {
              showStock({ categoryId });
            }}
          />
          <LocationFilter
            value={query.locationId}
            onChange={(locationId) => {
              showStock({ locationId });
            }}
          />
          <StockAlertField
            value={query.alert}
            onChange={(alert) => {
              showStock({ alert });
            }}
          />
        </div>
        {stock.isPending && <Loading />}
        {stock.isLoadingError && (
          <LoadError error={stock.error} onRetry={() => void stock.refetch()} />
        )}
        {stock.data?.total === 0 && <NoStock isFiltered={searchParams.size > 0} />}
        {stock.data && stock.data.total > 0 && (
          <div className="space-y-4" aria-busy={stock.isPlaceholderData}>
            <StockList items={stock.data.items} />
            <Pagination
              page={query.page}
              total={stock.data.total}
              onChange={(page) => {
                showStock({ page });
              }}
            />
          </div>
        )}
      </Card>
    </>
  );
}

function NoStock({ isFiltered }: { isFiltered: boolean }) {
  const { t } = useTranslation();
  return (
    <div role="status" className="space-y-2">
      <p>{t(isFiltered ? 'products.noMatches' : 'products.empty')}</p>
      {isFiltered ? (
        <TextLink to="/stock">{t('products.clearFilters')}</TextLink>
      ) : (
        <TextLink to="/products">{t('stock.goToProducts')}</TextLink>
      )}
    </div>
  );
}

function StockList({ items }: { items: StockItem[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <DataList
      label={t('stock.title')}
      rows={items}
      rowKey={({ product }) => product.id}
      columns={[
        {
          key: 'product',
          header: t('stock.product'),
          render: ({ product }) => (
            <>
              {product.name}
              <span className="block text-sm font-normal text-ink-muted">{product.sku}</span>
            </>
          ),
        },
        {
          key: 'level',
          header: t('stock.alertFilter'),
          render: ({ alert, ...item }) => (
            <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 md:justify-start">
              <StockLevel alert={alert} {...item} />
              <StockAlertBadge alert={alert} />
            </div>
          ),
        },
        {
          key: 'quantity',
          header: t('stock.quantity'),
          isNumeric: true,
          render: ({ product, quantity, inTransit }) => (
            <>
              {format.quantity(quantity, product.unit)}
              <InTransit quantity={inTransit} unit={product.unit} />
            </>
          ),
        },
      ]}
      actions={{
        header: t('common.actions'),
        render: ({ product }) => (
          <Link
            to={`/stock/${product.id}`}
            className={buttonClassName({ variant: 'secondary' })}
            aria-label={t('stock.openNamed', { name: product.name })}
          >
            {t('stock.open')}
          </Link>
        ),
      }}
    />
  );
}

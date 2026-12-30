import type { Product, ProductQuery } from '@e-stock/contracts';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { buttonClassName } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataList, type Column } from '@/components/ui/data-list';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { Pagination } from '@/components/ui/pagination';
import { SuccessNotice } from '@/components/ui/success-notice';
import { TextLink } from '@/components/ui/text-link';
import { usePermission } from '@/features/session/use-session';
import { useFormat } from '@/lib/use-format';
import { readProductQuery, toSearchParams } from './product-filters';
import { ProductSearch } from './product-search';
import { useProducts } from './products-queries';

/** Passed along after a product is added. */
export interface ProductsPageState {
  createdName: string;
}

export function ProductsPage() {
  const { t } = useTranslation();
  const canManage = usePermission('products.manage');
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useLocation().state as ProductsPageState | null;
  const query = readProductQuery(searchParams);
  const products = useProducts(query);

  const showProducts = (change: Partial<ProductQuery>) => {
    // Another filter means another list, which starts at its first page.
    setSearchParams(toSearchParams({ ...query, page: 1, ...change }));
  };

  return (
    <>
      <PageHeader
        title={t('products.title')}
        description={t('products.description')}
        action={
          canManage && (
            <Link to="/products/new" className={buttonClassName({ variant: 'primary' })}>
              <Plus aria-hidden="true" className="size-4" />
              {t('products.add')}
            </Link>
          )
        }
      />
      {state && <SuccessNotice message={t('products.created', { name: state.createdName })} />}
      <Card className="space-y-5">
        <ProductSearch query={query} onChange={showProducts} />
        {products.isPending && <Loading />}
        {products.isLoadingError && (
          <LoadError error={products.error} onRetry={() => void products.refetch()} />
        )}
        {products.data?.total === 0 && <NoProducts isFiltered={searchParams.size > 0} />}
        {products.data && products.data.total > 0 && (
          <div className="space-y-4" aria-busy={products.isPlaceholderData}>
            <ProductList products={products.data.items} canManage={canManage} />
            <Pagination
              page={query.page}
              total={products.data.total}
              onChange={(page) => {
                showProducts({ page });
              }}
            />
          </div>
        )}
      </Card>
    </>
  );
}

function NoProducts({ isFiltered }: { isFiltered: boolean }) {
  const { t } = useTranslation();
  const canManage = usePermission('products.manage');
  if (isFiltered) {
    return (
      <div role="status" className="space-y-2">
        <p>{t('products.noMatches')}</p>
        <TextLink to="/products">{t('products.clearFilters')}</TextLink>
      </div>
    );
  }
  return (
    <p className="text-ink-muted">
      {t('products.empty')} {canManage && t('products.emptyManage')}
    </p>
  );
}

function ProductList({ products, canManage }: { products: Product[]; canManage: boolean }) {
  const { t } = useTranslation();
  const canViewCost = usePermission('products.viewCost');
  const format = useFormat();
  const costColumn: Column<Product> = {
    key: 'purchasePrice',
    header: t('products.purchasePrice'),
    isNumeric: true,
    render: ({ purchasePrice }) => purchasePrice && format.price(purchasePrice),
  };

  return (
    <DataList
      label={t('products.title')}
      rows={products}
      rowKey={({ id }) => id}
      columns={[
        {
          key: 'name',
          header: t('products.name'),
          render: ({ name, sku }) => (
            <>
              {name}
              <span className="block text-sm font-normal text-ink-muted">{sku}</span>
            </>
          ),
        },
        {
          key: 'category',
          header: t('products.category'),
          render: ({ category }) => category?.name ?? t('products.noCategory'),
        },
        { key: 'unit', header: t('products.unit'), render: ({ unit }) => unit },
        ...(canViewCost ? [costColumn] : []),
        {
          key: 'sellingPrice',
          header: t('products.sellingPrice'),
          isNumeric: true,
          render: ({ sellingPrice }) => format.price(sellingPrice),
        },
      ]}
      actions={{
        header: t('common.actions'),
        render: ({ id, name }) => (
          <Link
            to={`/products/${id}`}
            className={buttonClassName({ variant: 'secondary' })}
            aria-label={t(canManage ? 'common.editNamed' : 'products.viewNamed', { name })}
          >
            {t(canManage ? 'common.edit' : 'products.view')}
          </Link>
        ),
      }}
    />
  );
}

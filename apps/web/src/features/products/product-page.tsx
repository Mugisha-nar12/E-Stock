import type { Product } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { BackLink } from '@/components/ui/back-link';
import { buttonClassName } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { SuccessNotice } from '@/components/ui/success-notice';
import { usePermission } from '@/features/session/use-session';
import { useFormat } from '@/lib/use-format';
import { ProductForm } from './product-form';
import { useProduct, useSaveProduct } from './products-queries';

export function ProductPage() {
  const { t } = useTranslation();
  const { productId = '' } = useParams();
  const canManage = usePermission('products.manage');
  const product = useProduct(productId);

  return (
    <>
      <BackLink to="/products">{t('products.back')}</BackLink>
      {product.isPending && <Loading />}
      {product.isLoadingError && (
        <LoadError error={product.error} onRetry={() => void product.refetch()} />
      )}
      {product.data && (
        <>
          <PageHeader
            title={product.data.name}
            description={t('products.detailsDescription', { sku: product.data.sku })}
            action={
              <Link
                to={`/stock/${productId}`}
                className={buttonClassName({ variant: 'secondary' })}
              >
                {t('products.seeStock')}
              </Link>
            }
          />
          <Card>
            {canManage ? (
              <EditProduct key={productId} product={product.data} />
            ) : (
              <ProductDetails product={product.data} />
            )}
          </Card>
        </>
      )}
    </>
  );
}

function EditProduct({ product }: { product: Product }) {
  const { t } = useTranslation();
  const saveProduct = useSaveProduct(product.id);
  return (
    <div className="space-y-5">
      {saveProduct.isSuccess && <SuccessNotice message={t('common.saved')} />}
      <ProductForm
        product={product}
        isPending={saveProduct.isPending}
        error={saveProduct.error}
        onSubmit={saveProduct.mutate}
      />
    </div>
  );
}

function ProductDetails({ product }: { product: Product }) {
  const { t } = useTranslation();
  const format = useFormat();
  const details = [
    [t('products.barcode'), product.barcode],
    [t('products.category'), product.category?.name ?? t('products.noCategory')],
    [t('products.unit'), product.unit],
    [t('products.sellingPrice'), format.price(product.sellingPrice)],
    [t('products.minimumStock'), format.quantity(product.minimumStock, product.unit)],
    [t('common.status'), t(`recordStatus.${product.status}`)],
    [t('products.descriptionField'), product.description],
  ] as const;

  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {details.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-ink-muted">{label}</dt>
          <dd className="font-medium wrap-anywhere">{value ?? t('common.notGiven')}</dd>
        </div>
      ))}
    </dl>
  );
}

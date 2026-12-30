import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { BackLink } from '@/components/ui/back-link';
import { Card } from '@/components/ui/card';
import { NoAccess } from '@/components/ui/no-access';
import { usePermission } from '@/features/session/use-session';
import { ProductForm } from './product-form';
import type { ProductsPageState } from './products-page';
import { useSaveProduct } from './products-queries';

export function NewProductPage() {
  return usePermission('products.manage') ? <AddProduct /> : <NoAccess />;
}

function AddProduct() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const saveProduct = useSaveProduct();

  return (
    <>
      <BackLink to="/products">{t('products.back')}</BackLink>
      <PageHeader title={t('products.newTitle')} description={t('products.newDescription')} />
      <Card>
        <ProductForm
          isPending={saveProduct.isPending}
          error={saveProduct.error}
          onSubmit={(product) => {
            saveProduct.mutate(product, {
              onSuccess: ({ name }) => {
                const state: ProductsPageState = { createdName: name };
                void navigate('/products', { state });
              },
            });
          }}
        />
      </Card>
    </>
  );
}

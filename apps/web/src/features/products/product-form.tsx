import {
  productInputSchema,
  type Category,
  type Product,
  type ProductFormInput,
  type ProductInput,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { SelectField } from '@/components/form/select-field';
import { StatusField } from '@/components/form/status-field';
import { TextField } from '@/components/form/text-field';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { useCategories } from '@/features/categories/categories-queries';
import { useActiveCompany } from '@/features/session/use-session';

interface ProductFormProps {
  /** Leave out for a new product. */
  product?: Product;
  isPending: boolean;
  error: Error | null;
  onSubmit: (product: ProductInput) => void;
}

export function ProductForm(props: ProductFormProps) {
  const categories = useCategories();
  // The categories must be there first, or the saved one would not be selected.
  if (categories.isPending) {
    return <Loading />;
  }
  if (categories.isLoadingError) {
    return <LoadError error={categories.error} onRetry={() => void categories.refetch()} />;
  }
  return <ProductFields {...props} categories={categories.data} />;
}

function ProductFields({
  product,
  categories,
  isPending,
  error,
  onSubmit,
}: ProductFormProps & { categories: Category[] }) {
  const { t } = useTranslation();
  const { currency } = useActiveCompany();
  const unitListId = useId();
  const { register, handleSubmit, formState } = useForm<ProductFormInput, unknown, ProductInput>({
    resolver: zodResolver(productInputSchema),
    defaultValues: {
      name: product?.name ?? '',
      sku: product?.sku ?? '',
      barcode: product?.barcode ?? '',
      categoryId: product?.category?.id ?? '',
      description: product?.description ?? '',
      unit: product?.unit ?? '',
      purchasePrice: product?.purchasePrice ?? '',
      sellingPrice: product?.sellingPrice ?? '',
      minimumStock: product?.minimumStock ?? '0',
      status: product?.status ?? 'ACTIVE',
    },
  });
  const { errors } = formState;
  const priceHint = t('products.pricePerUnit', { currency });

  return (
    <Form
      submitLabel={t(product ? 'common.save' : 'products.add')}
      isPending={isPending}
      error={error}
      onSubmit={handleSubmit(onSubmit)}
    >
      <TextField label={t('products.name')} error={errors.name} {...register('name')} />
      <div className="grid gap-5 md:grid-cols-2">
        <TextField
          label={t('products.sku')}
          hint={t('products.skuHint')}
          error={errors.sku}
          {...register('sku')}
        />
        <TextField
          label={t('products.barcode')}
          isOptional
          error={errors.barcode}
          {...register('barcode')}
        />
        <SelectField
          label={t('products.category')}
          error={errors.categoryId}
          {...register('categoryId')}
        >
          <option value="">{t('products.noCategory')}</option>
          {categories.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t('products.unit')}
          hint={t('products.unitHint')}
          list={unitListId}
          error={errors.unit}
          {...register('unit')}
        />
        <TextField
          label={t('products.purchasePrice')}
          hint={priceHint}
          inputMode="decimal"
          error={errors.purchasePrice}
          {...register('purchasePrice')}
        />
        <TextField
          label={t('products.sellingPrice')}
          hint={priceHint}
          inputMode="decimal"
          error={errors.sellingPrice}
          {...register('sellingPrice')}
        />
        <TextField
          label={t('products.minimumStock')}
          hint={t('products.minimumStockHint')}
          inputMode="decimal"
          error={errors.minimumStock}
          {...register('minimumStock')}
        />
        {product && <StatusField error={errors.status} {...register('status')} />}
      </div>
      <TextField
        label={t('products.descriptionField')}
        isOptional
        error={errors.description}
        {...register('description')}
      />
      <datalist id={unitListId}>
        {t('products.unitSuggestions')
          .split(', ')
          .map((unit) => (
            <option key={unit} value={unit} />
          ))}
      </datalist>
    </Form>
  );
}

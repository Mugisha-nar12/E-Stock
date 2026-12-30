import {
  newTransferSchema,
  type NewTransfer,
  type NewTransferInput,
  type StockItem,
  type TransferLocation,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useFieldArray, useForm, useWatch, type FieldError } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { FieldProps } from '@/components/form/field';
import { Form } from '@/components/form/form';
import { SelectField } from '@/components/form/select-field';
import { TextAreaField } from '@/components/form/text-area-field';
import { TextField } from '@/components/form/text-field';
import { useValidationText } from '@/components/form/use-validation-text';
import { PageHeader } from '@/components/page-header';
import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { ProductPicker } from '@/features/products/product-picker';
import { useStockItem } from '@/features/stock/stock-queries';
import { showFieldErrors } from '@/lib/show-field-errors';
import { useFormat } from '@/lib/use-format';
import type { TransferPageState } from './transfer-page';
import { useCreateTransfer, useTransferLocations } from './transfers-queries';

type Product = StockItem['product'];

export function NewTransferPage() {
  const { t } = useTranslation();
  const locations = useTransferLocations();
  return (
    <>
      <BackLink to="/transfers">{t('transfers.back')}</BackLink>
      <PageHeader title={t('transfers.newTitle')} description={t('transfers.newDescription')} />
      <Card>
        {locations.isPending && <Loading />}
        {locations.isLoadingError && (
          <LoadError error={locations.error} onRetry={() => void locations.refetch()} />
        )}
        {locations.data && <NewTransfer locations={locations.data} />}
      </Card>
    </>
  );
}

function NewTransfer({ locations }: { locations: TransferLocation[] }) {
  const { t } = useTranslation();
  if (locations.length < 2) {
    return <p>{t('transfers.needsTwoLocations')}</p>;
  }
  if (!locations.some(({ isYours }) => isYours)) {
    return <p>{t('locations.emptyAssigned')}</p>;
  }
  return <TransferForm locations={locations} />;
}

function TransferForm({ locations }: { locations: TransferLocation[] }) {
  const { t } = useTranslation();
  const validationText = useValidationText();
  const navigate = useNavigate();
  const createTransfer = useCreateTransfer();
  const [products, setProducts] = useState<ReadonlyMap<string, Product>>(new Map());
  const { register, handleSubmit, control, formState, setValue, getValues, setError } = useForm<
    NewTransferInput,
    unknown,
    NewTransfer
  >({
    resolver: zodResolver(newTransferSchema),
    defaultValues: {
      fromLocationId: '',
      toLocationId: '',
      note: '',
      items: [],
      // Stays the same for every try of this form, so that a repeated try is saved only once.
      requestKey: crypto.randomUUID(),
    },
  });
  const { errors } = formState;
  const items = useFieldArray({ control, name: 'items' });
  const fromLocationId = useWatch({ control, name: 'fromLocationId' });
  const source = locations.find(({ id }) => id === fromLocationId);
  const itemsError = errors.items?.root ?? (errors.items as FieldError | undefined);

  /** One end must be a place where this person works. */
  const destinationsFor = (from: TransferLocation | undefined) =>
    locations.filter(({ id, isYours }) => id !== from?.id && (isYours || (from?.isYours ?? true)));

  return (
    <Form
      submitLabel={t('transfers.submit')}
      isPending={createTransfer.isPending}
      error={createTransfer.error}
      onSubmit={handleSubmit((transfer) => {
        createTransfer.mutate(transfer, {
          onSuccess: ({ id }) => {
            const state: TransferPageState = { isNew: true };
            void navigate(`/transfers/${id}`, { state });
          },
          onError: (error) => {
            showFieldErrors(error, setError);
          },
        });
      })}
    >
      <div className="grid gap-5 md:grid-cols-2">
        <LocationSelect
          label={t('transfers.from')}
          locations={locations}
          error={errors.fromLocationId}
          {...register('fromLocationId', {
            onChange: () => {
              const from = locations.find(({ id }) => id === getValues('fromLocationId'));
              if (!destinationsFor(from).some(({ id }) => id === getValues('toLocationId'))) {
                setValue('toLocationId', '');
              }
            },
          })}
        />
        <LocationSelect
          label={t('transfers.to')}
          locations={destinationsFor(source)}
          error={errors.toLocationId}
          {...register('toLocationId')}
        />
      </div>
      <fieldset className="space-y-4">
        <legend className="font-semibold">{t('transfers.products')}</legend>
        {items.fields.map(({ id, productId }, index) => {
          const product = products.get(productId);
          return (
            product && (
              <ItemField
                key={id}
                product={product}
                source={source}
                error={errors.items?.[index]?.quantity}
                onRemove={() => {
                  items.remove(index);
                }}
                {...register(`items.${index}.quantity`)}
              />
            )
          );
        })}
        {source ? (
          <ProductPicker
            locationId={source.id}
            showsQuantity={source.isYours}
            needsStock
            addedIds={items.fields.map(({ productId }) => productId)}
            onAdd={({ product }) => {
              setProducts((known) => new Map(known).set(product.id, product));
              items.append({ productId: product.id, quantity: '' }, { shouldFocus: false });
            }}
          />
        ) : (
          <p className="text-ink-muted">{t('transfers.chooseFromFirst')}</p>
        )}
        {itemsError?.message && (
          <p role="alert" className="text-sm font-medium text-danger">
            {validationText(itemsError.message)}
          </p>
        )}
      </fieldset>
      <TextAreaField
        label={t('transfers.note')}
        hint={t('transfers.noteHint')}
        isOptional
        error={errors.note}
        {...register('note')}
      />
    </Form>
  );
}

type LocationSelectProps = React.ComponentProps<typeof SelectField> & {
  locations: TransferLocation[];
};

function LocationSelect({ locations, ...props }: LocationSelectProps) {
  const { t } = useTranslation();
  return (
    <SelectField {...props}>
      <option value="">{t('transfers.chooseLocation')}</option>
      {locations.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}

type ItemFieldProps = Omit<React.ComponentProps<typeof TextField>, 'label' | 'hint'> &
  Pick<FieldProps, 'error'> & {
    product: Product;
    source: TransferLocation | undefined;
    onRemove: () => void;
  };

function ItemField({ product, source, onRemove, ...input }: ItemFieldProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const stock = useStockItem(product.id);
  const { name, unit } = product;
  const available = stock.data?.balances.find(({ locationId }) => locationId === source?.id);
  const hint =
    stock.data && source?.isYours
      ? t('productPicker.availableHint', {
          unit,
          quantity: format.quantity(available?.quantity ?? '0', unit),
        })
      : t('stock.quantityHint', { unit });
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 grow wrap-anywhere">
        <TextField label={name} hint={hint} inputMode="decimal" autoComplete="off" {...input} />
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="mt-6.5"
        aria-label={t('productPicker.removeNamed', { name })}
        onClick={onRemove}
      >
        <X aria-hidden="true" className="size-5" />
      </Button>
    </div>
  );
}

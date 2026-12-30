import {
  addAmounts,
  businessDay,
  lineTotal,
  newTradeSchema,
  priceField,
  quantityField,
  type Contact,
  type Location,
  type NewTrade,
  type NewTradeInput,
  type StockItem,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useFieldArray, useForm, useWatch, type FieldError } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Form } from '@/components/form/form';
import { SelectField } from '@/components/form/select-field';
import { TextAreaField } from '@/components/form/text-area-field';
import { TextField } from '@/components/form/text-field';
import { useValidationText } from '@/components/form/use-validation-text';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { NoAccess } from '@/components/ui/no-access';
import { TextLink } from '@/components/ui/text-link';
import { ContactField } from '@/features/contacts/contact-field';
import { useLocations } from '@/features/locations/locations-queries';
import { ProductPicker } from '@/features/products/product-picker';
import { useActiveCompany, usePermission } from '@/features/session/use-session';
import { showFieldErrors } from '@/lib/show-field-errors';
import { useFormat } from '@/lib/use-format';
import { TradeItemFields } from './trade-item-fields';
import { tradeKinds, type TradeKind } from './trade-kind';
import type { TradePageState } from './trade-page';
import { useConfirmTrade } from './trades-queries';

export function NewPurchasePage() {
  return <NewTradePage kind="purchase" />;
}

export function NewSalePage() {
  return <NewTradePage kind="sale" />;
}

function NewTradePage({ kind }: { kind: TradeKind }) {
  return usePermission(tradeKinds[kind].record) ? <NewTradeCard kind={kind} /> : <NoAccess />;
}

function NewTradeCard({ kind }: { kind: TradeKind }) {
  const { t } = useTranslation();
  const locations = useLocations();
  const inUse = locations.data?.filter(({ status }) => status === 'ACTIVE');
  return (
    <>
      <TextLink to={tradeKinds[kind].path}>{t(`trades.${kind}.back`)}</TextLink>
      <PageHeader
        title={t(`trades.${kind}.add`)}
        description={t(`trades.${kind}.newDescription`)}
      />
      <Card>
        {locations.isPending && <Loading />}
        {locations.isLoadingError && (
          <LoadError error={locations.error} onRetry={() => void locations.refetch()} />
        )}
        {inUse?.length === 0 && <p>{t('trades.needsLocation')}</p>}
        {inUse && inUse.length > 0 && <TradeForm kind={kind} locations={inUse} />}
      </Card>
    </>
  );
}

/** What a line costs, or nothing while its fields are not complete. */
function amountOf({ quantity, unitPrice }: NewTradeInput['items'][number]): string | null {
  const isValid =
    quantityField.safeParse(quantity).success && priceField.safeParse(unitPrice).success;
  return isValid ? lineTotal(quantity.trim(), unitPrice.trim()) : null;
}

function TradeForm({ kind, locations }: { kind: TradeKind; locations: Location[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  const validationText = useValidationText();
  const navigate = useNavigate();
  const { timeZone } = useActiveCompany();
  const canSetPrice = usePermission('sales.manage');
  const confirmTrade = useConfirmTrade(kind);
  const [products, setProducts] = useState<ReadonlyMap<string, StockItem['product']>>(new Map());
  const [contact, setContact] = useState<Contact | null>(null);
  const today = businessDay(timeZone);
  const { register, handleSubmit, control, formState, setValue, setError } = useForm<
    NewTradeInput,
    unknown,
    NewTrade
  >({
    resolver: zodResolver(newTradeSchema),
    defaultValues: {
      locationId: locations.length === 1 ? (locations[0]?.id ?? '') : '',
      contactId: null,
      date: today,
      invoiceNumber: '',
      note: '',
      items: [],
      // Stays the same for every try of this form, so that a repeated try is saved only once.
      requestKey: crypto.randomUUID(),
    },
  });
  const { errors } = formState;
  const items = useFieldArray({ control, name: 'items' });
  const locationId = useWatch({ control, name: 'locationId' });
  const amounts = useWatch({ control, name: 'items' }).map(amountOf);
  const itemsError = errors.items?.root ?? (errors.items as FieldError | undefined);

  const addProduct = ({ product, purchasePrice, sellingPrice }: StockItem) => {
    const unitPrice = kind === 'purchase' ? (purchasePrice ?? '') : sellingPrice;
    setProducts((known) => new Map(known).set(product.id, product));
    items.append({ productId: product.id, quantity: '', unitPrice }, { shouldFocus: false });
  };

  return (
    <Form
      submitLabel={t(`trades.${kind}.confirm`)}
      isPending={confirmTrade.isPending}
      error={confirmTrade.error}
      onSubmit={handleSubmit((trade) => {
        confirmTrade.mutate(trade, {
          onSuccess: ({ id }) => {
            const state: TradePageState = { isNew: true };
            void navigate(`${tradeKinds[kind].path}/${id}`, { state });
          },
          onError: (error) => {
            showFieldErrors(error, setError);
          },
        });
      })}
    >
      <ContactField
        kind={tradeKinds[kind].contact}
        value={contact}
        error={errors.contactId}
        onChange={(chosen) => {
          setContact(chosen);
          setValue('contactId', chosen?.id ?? null, { shouldValidate: true });
        }}
      />
      <div className="grid gap-5 md:grid-cols-3">
        <SelectField
          label={t(`trades.${kind}.location`)}
          error={errors.locationId}
          {...register('locationId')}
        >
          <option value="">{t('stock.chooseLocation')}</option>
          {locations.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t('trades.date')}
          type="date"
          max={today}
          error={errors.date}
          {...register('date')}
        />
        <TextField
          label={t(`trades.${kind}.invoiceNumber`)}
          isOptional
          error={errors.invoiceNumber}
          {...register('invoiceNumber')}
        />
      </div>
      <fieldset className="space-y-4">
        <legend className="font-semibold">{t('trades.products')}</legend>
        {kind === 'sale' && !canSetPrice && (
          <p className="text-sm text-ink-muted">{t('trades.fixedPrices')}</p>
        )}
        {items.fields.map(({ id, productId }, index) => {
          const product = products.get(productId);
          return (
            product && (
              <TradeItemFields
                key={id}
                kind={kind}
                product={product}
                locationId={locationId}
                amount={amounts[index] ?? null}
                quantity={{
                  ...register(`items.${index}.quantity`),
                  error: errors.items?.[index]?.quantity,
                }}
                unitPrice={{
                  ...register(`items.${index}.unitPrice`),
                  error: errors.items?.[index]?.unitPrice,
                  readOnly: kind === 'sale' && !canSetPrice,
                }}
                onRemove={() => {
                  items.remove(index);
                }}
              />
            )
          );
        })}
        {locationId ? (
          <ProductPicker
            locationId={locationId}
            showsQuantity
            needsStock={kind === 'sale'}
            addedIds={items.fields.map(({ productId }) => productId)}
            onAdd={addProduct}
          />
        ) : (
          <p className="text-ink-muted">{t('trades.chooseLocationFirst')}</p>
        )}
        {itemsError?.message && (
          <p role="alert" className="text-sm font-medium text-danger">
            {validationText(itemsError.message)}
          </p>
        )}
      </fieldset>
      <p className="flex justify-between gap-4 border-y border-line py-4 text-lg font-semibold">
        <span>{t('trades.total')}</span>
        <output className="tabular-nums">
          {format.price(addAmounts(amounts.filter((amount) => amount !== null)))}
        </output>
      </p>
      <TextAreaField
        label={t('trades.note')}
        isOptional
        error={errors.note}
        {...register('note')}
      />
    </Form>
  );
}

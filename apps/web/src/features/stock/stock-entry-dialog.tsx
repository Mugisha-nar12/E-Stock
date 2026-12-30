import {
  stockFormSchema,
  type Location,
  type StockFormEntry,
  type StockFormInput,
  type StockItem,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, Flag } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { SelectField } from '@/components/form/select-field';
import { TextField } from '@/components/form/text-field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useFormat } from '@/lib/use-format';
import { useSaveStockEntry } from './stock-queries';

const icons = {
  STOCK_IN: ArrowDownToLine,
  STOCK_OUT: ArrowUpFromLine,
  OPENING_BALANCE: Flag,
  ADJUSTMENT: ClipboardCheck,
};

interface StockEntryDialogProps {
  type: StockFormEntry['type'];
  stock: StockItem;
  /** Where this entry is possible. */
  locations: Location[];
  onSaved: (message: string) => void;
}

export function StockEntryDialog(props: StockEntryDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { type, stock, onSaved } = props;
  const { name } = stock.product;
  const Icon = icons[type];
  return (
    <Dialog
      title={t(`stock.entries.${type}.title`, { name })}
      description={t(`stock.entries.${type}.description`)}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button variant={type === 'STOCK_IN' ? 'primary' : 'secondary'}>
          <Icon aria-hidden="true" className="size-4" />
          {t(`stock.entries.${type}.button`)}
        </Button>
      }
    >
      <StockEntryForm
        {...props}
        onSaved={(message) => {
          setIsOpen(false);
          onSaved(message);
        }}
      />
    </Dialog>
  );
}

function StockEntryForm({ type, stock, locations, onSaved }: StockEntryDialogProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const saveEntry = useSaveStockEntry();
  const { product, balances } = stock;
  const { register, handleSubmit, control, formState } = useForm<
    StockFormInput,
    unknown,
    StockFormEntry
  >({
    resolver: zodResolver(stockFormSchema),
    defaultValues: {
      type,
      productId: product.id,
      locationId: locations.length === 1 ? (locations[0]?.id ?? '') : '',
      quantity: '',
      reference: '',
      reason: '',
      // Stays the same for every try of this form, so that a repeated try is saved only once.
      requestKey: crypto.randomUUID(),
    },
  });
  const { errors } = formState;
  const locationId = useWatch({ control, name: 'locationId' });
  const recorded = balances.find((balance) => balance.locationId === locationId)?.quantity ?? '0';

  return (
    <Form
      submitLabel={t(`stock.entries.${type}.submit`)}
      isPending={saveEntry.isPending}
      error={saveEntry.error}
      onSubmit={handleSubmit((entry) => {
        saveEntry.mutate(entry, {
          onSuccess: () => {
            onSaved(t(`stock.entries.${type}.saved`));
          },
        });
      })}
    >
      <SelectField
        label={t('stock.location')}
        error={errors.locationId}
        {...(locationId && {
          hint: t('stock.recorded', { quantity: format.quantity(recorded, product.unit) }),
        })}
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
        label={t(type === 'ADJUSTMENT' ? 'stock.countedQuantity' : 'stock.quantity')}
        hint={t('stock.quantityHint', { unit: product.unit })}
        inputMode="decimal"
        autoComplete="off"
        error={errors.quantity}
        {...register('quantity')}
      />
      <TextField
        label={t('stock.reason')}
        hint={t(`stock.entries.${type}.reasonHint`)}
        isOptional={type === 'OPENING_BALANCE'}
        error={errors.reason}
        {...register('reason')}
      />
      <TextField
        label={t('stock.reference')}
        hint={t('stock.referenceHint')}
        isOptional
        error={errors.reference}
        {...register('reference')}
      />
    </Form>
  );
}

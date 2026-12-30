import type { StockItem } from '@e-stock/contracts';
import { X } from 'lucide-react';
import { useId, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { TextField } from '@/components/form/text-field';
import { Button } from '@/components/ui/button';
import { useStockItem } from '@/features/stock/stock-queries';
import { useFormat } from '@/lib/use-format';
import type { TradeKind } from './trade-kind';

type InputProps = Omit<ComponentProps<typeof TextField>, 'label' | 'hint'>;

interface TradeItemFieldsProps {
  kind: TradeKind;
  product: StockItem['product'];
  locationId: string;
  /** The total of this line, once both fields are filled in. */
  amount: string | null;
  quantity: InputProps;
  unitPrice: InputProps;
  onRemove: () => void;
}

/** One product of a new purchase or sale. */
export function TradeItemFields({
  kind,
  product: { id, name, unit },
  locationId,
  amount,
  quantity,
  unitPrice,
  onRemove,
}: TradeItemFieldsProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const nameId = useId();
  const stock = useStockItem(id);
  const available = stock.data?.balances.find((balance) => balance.locationId === locationId);
  const quantityHint =
    stock.data && locationId
      ? t('productPicker.availableHint', {
          unit,
          quantity: format.quantity(available?.quantity ?? '0', unit),
        })
      : t('stock.quantityHint', { unit });
  return (
    <div role="group" aria-labelledby={nameId} className="rounded-lg border border-line p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p id={nameId} className="min-w-0 font-medium wrap-anywhere">
          {name}
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('productPicker.removeNamed', { name })}
          onClick={onRemove}
        >
          <X aria-hidden="true" className="size-5" />
        </Button>
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <TextField
          label={t('trades.quantity')}
          hint={quantityHint}
          inputMode="decimal"
          autoComplete="off"
          {...quantity}
        />
        <TextField
          label={t(`trades.${kind}.unitPrice`)}
          hint={t('trades.unitPriceHint', { unit })}
          inputMode="decimal"
          autoComplete="off"
          {...unitPrice}
        />
        <p className="flex justify-between gap-2 sm:block sm:text-right">
          <span className="text-sm text-ink-muted sm:block">{t('trades.lineTotal')}</span>
          <span className="font-medium tabular-nums sm:mt-3 sm:block">
            {amount ? format.price(amount) : '–'}
          </span>
        </p>
      </div>
    </div>
  );
}

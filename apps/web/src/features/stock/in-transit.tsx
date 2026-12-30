import { useTranslation } from 'react-i18next';
import { useFormat } from '@/lib/use-format';

/** Shows what is on the way between locations, if anything is. */
export function InTransit({ quantity, unit }: { quantity: string; unit: string }) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    Number(quantity) > 0 && (
      <span className="block text-sm text-ink-muted">
        {t('stock.inTransit', { quantity: format.quantity(quantity, unit) })}
      </span>
    )
  );
}

import type { StockItem } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { useFormat } from '@/lib/use-format';

const barColours = { OUT: 'bg-danger', LOW: 'bg-warning' } as const;

/**
 * Shows how the quantity compares with the minimum stock. The mark in the middle of the bar is the
 * minimum, and the bar is full at twice the minimum. The bar is only a drawing, so rounding is fine.
 */
export function StockLevel({
  product,
  quantity,
  minimumStock,
  alert,
}: Pick<StockItem, 'product' | 'quantity' | 'minimumStock' | 'alert'>) {
  const { t } = useTranslation();
  const format = useFormat();
  const minimum = Number(minimumStock);
  if (minimum === 0) {
    return <span className="text-sm text-ink-muted">{t('stock.noMinimum')}</span>;
  }
  const filled = Math.min((Number(quantity) / (minimum * 2)) * 100, 100);
  return (
    <div className="w-36 max-w-full">
      <div aria-hidden="true" className="relative h-2 rounded-full bg-line print:hidden">
        <div
          className={cn('h-full rounded-full', alert ? barColours[alert] : 'bg-primary')}
          style={{ width: `${String(filled)}%` }}
        />
        <div className="absolute -inset-y-1 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-ink" />
      </div>
      <p className="mt-1.5 text-sm text-ink-muted">
        {t('stock.minimum', { quantity: format.quantity(minimumStock, product.unit) })}
      </p>
    </div>
  );
}

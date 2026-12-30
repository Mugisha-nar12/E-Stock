import type { StockItem } from '@e-stock/contracts';

/** A product with its SKU below the name. */
export function ProductCell({ product: { name, sku } }: Pick<StockItem, 'product'>) {
  return (
    <>
      {name}
      <span className="block text-sm font-normal text-ink-muted">{sku}</span>
    </>
  );
}

import type { StockItem } from '@e-stock/contracts';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchField } from '@/components/form/search-field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { useStock } from '@/features/stock/stock-queries';
import { useFormat } from '@/lib/use-format';

interface ProductPickerProps {
  /** Where the goods leave or arrive. */
  locationId: string;
  /** Only people who work at the location may see what it has. */
  showsQuantity: boolean;
  /** Refuses products that the location does not have. */
  needsStock: boolean;
  addedIds: string[];
  onAdd: (item: StockItem) => void;
}

/** Stays open, so that several products can be added one after the other. */
export function ProductPicker(props: ProductPickerProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog
      title={t('productPicker.addProducts')}
      description={t('productPicker.addProductsDescription')}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button variant="secondary">
          <Plus aria-hidden="true" className="size-4" />
          {t('productPicker.addProducts')}
        </Button>
      }
    >
      <div className="space-y-5">
        <ProductSearch {...props} />
        <Button
          className="w-full"
          onClick={() => {
            setIsOpen(false);
          }}
        >
          {t('productPicker.done')}
        </Button>
      </div>
    </Dialog>
  );
}

function ProductSearch({
  locationId,
  showsQuantity,
  needsStock,
  addedIds,
  onAdd,
}: ProductPickerProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const stock = useStock({ search, locationId, page: 1 });

  return (
    <>
      <SearchField label={t('products.searchLabel')} value={search} onSearch={setSearch} />
      {stock.isPending && <Loading />}
      {stock.isLoadingError && (
        <LoadError error={stock.error} onRetry={() => void stock.refetch()} />
      )}
      {stock.data?.total === 0 && (
        <p role="status">{t(search ? 'products.noMatches' : 'products.empty')}</p>
      )}
      {stock.data && stock.data.total > 0 && (
        <ul className="divide-y divide-line" aria-busy={stock.isPlaceholderData}>
          {stock.data.items.map((item) => (
            <ProductOption
              key={item.product.id}
              item={item}
              showsQuantity={showsQuantity}
              needsStock={needsStock}
              isAdded={addedIds.includes(item.product.id)}
              onAdd={onAdd}
            />
          ))}
        </ul>
      )}
      {stock.data && stock.data.total > stock.data.items.length && (
        <p className="text-sm text-ink-muted">
          {t('productPicker.firstResults', {
            shown: stock.data.items.length,
            total: stock.data.total,
          })}
        </p>
      )}
    </>
  );
}

type ProductOptionProps = Pick<ProductPickerProps, 'showsQuantity' | 'needsStock' | 'onAdd'> & {
  item: StockItem;
  isAdded: boolean;
};

function ProductOption({ item, showsQuantity, needsStock, isAdded, onAdd }: ProductOptionProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const {
    product: { name, sku, unit },
    quantity,
  } = item;
  const isUnavailable = showsQuantity && needsStock && Number(quantity) === 0;
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0 wrap-anywhere">
        <p className="font-medium">{name}</p>
        <p className="text-sm text-ink-muted">
          {[sku, showsQuantity && format.quantity(quantity, unit)].filter(Boolean).join(' · ')}
        </p>
      </div>
      <Button
        variant="secondary"
        disabled={isAdded || isUnavailable}
        aria-label={isAdded ? undefined : t('productPicker.addNamed', { name })}
        onClick={() => {
          onAdd(item);
        }}
      >
        {t(isAdded ? 'productPicker.added' : 'productPicker.addShort')}
      </Button>
    </li>
  );
}

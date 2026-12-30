import { recordStatusSchema, type ProductQuery } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { SearchField } from '@/components/form/search-field';
import { StatusField } from '@/components/form/status-field';
import { CategoryFilter } from '@/features/categories/category-filter';

interface ProductSearchProps {
  query: ProductQuery;
  onChange: (change: Partial<ProductQuery>) => void;
}

export function ProductSearch({ query, onChange }: ProductSearchProps) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr]">
      <SearchField
        label={t('products.searchLabel')}
        value={query.search}
        onSearch={(search) => {
          onChange({ search });
        }}
      />
      <CategoryFilter
        value={query.categoryId}
        onChange={(categoryId) => {
          onChange({ categoryId });
        }}
      />
      <StatusField
        value={query.status}
        onChange={(event) => {
          onChange({ status: recordStatusSchema.parse(event.target.value) });
        }}
      />
    </div>
  );
}

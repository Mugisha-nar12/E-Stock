import { recordStatusSchema, type ProductQuery } from '@e-stock/contracts';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SelectField } from '@/components/form/select-field';
import { StatusField } from '@/components/form/status-field';
import { TextField } from '@/components/form/text-field';
import { Button } from '@/components/ui/button';
import { useCategories } from '@/features/categories/categories-queries';

interface ProductSearchProps {
  query: ProductQuery;
  onChange: (change: Partial<ProductQuery>) => void;
}

export function ProductSearch({ query, onChange }: ProductSearchProps) {
  const { t } = useTranslation();
  const categories = useCategories();
  const [text, setText] = useState(query.search);
  const [shownSearch, setShownSearch] = useState(query.search);
  // Follows the address when the filters are cleared or Back is used.
  if (query.search !== shownSearch) {
    setShownSearch(query.search);
    setText(query.search);
  }

  return (
    <form
      role="search"
      className="grid gap-4 md:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr]"
      onSubmit={(event) => {
        event.preventDefault();
        onChange({ search: text.trim() });
      }}
    >
      <div className="flex items-end gap-2">
        <div className="grow">
          <TextField
            type="search"
            label={t('products.searchLabel')}
            maxLength={100}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        </div>
        <Button type="submit" variant="secondary" size="icon" aria-label={t('products.search')}>
          <Search aria-hidden="true" className="size-5" />
        </Button>
      </div>
      <SelectField
        label={t('products.category')}
        value={query.categoryId ?? ''}
        onChange={(event) => {
          onChange({ categoryId: event.target.value || undefined });
        }}
      >
        <option value="">{t('products.allCategories')}</option>
        {categories.data?.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      <StatusField
        value={query.status}
        onChange={(event) => {
          onChange({ status: recordStatusSchema.parse(event.target.value) });
        }}
      />
    </form>
  );
}

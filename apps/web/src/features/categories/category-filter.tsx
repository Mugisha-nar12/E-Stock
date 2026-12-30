import { useTranslation } from 'react-i18next';
import { SelectField } from '@/components/form/select-field';
import { useCategories } from './categories-queries';

interface CategoryFilterProps {
  value: string | undefined;
  onChange: (categoryId: string | undefined) => void;
}

export function CategoryFilter({ value = '', onChange }: CategoryFilterProps) {
  const { t } = useTranslation();
  const categories = useCategories();
  return (
    <SelectField
      label={t('products.category')}
      value={value}
      onChange={(event) => {
        onChange(event.target.value || undefined);
      }}
    >
      <option value="">{t('products.allCategories')}</option>
      {categories.data?.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}

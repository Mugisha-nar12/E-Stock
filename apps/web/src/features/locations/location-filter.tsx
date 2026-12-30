import { useTranslation } from 'react-i18next';
import { SelectField } from '@/components/form/select-field';
import { useLocations } from './locations-queries';

interface LocationFilterProps {
  value: string | undefined;
  onChange: (locationId: string | undefined) => void;
}

export function LocationFilter({ value = '', onChange }: LocationFilterProps) {
  const { t } = useTranslation();
  const locations = useLocations();
  return (
    <SelectField
      label={t('stock.location')}
      value={value}
      onChange={(event) => {
        onChange(event.target.value || undefined);
      }}
    >
      <option value="">{t('stock.allLocations')}</option>
      {locations.data?.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}

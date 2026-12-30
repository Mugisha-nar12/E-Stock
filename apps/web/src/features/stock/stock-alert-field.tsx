import { stockAlertFilterSchema, type StockAlertFilter } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { SelectField } from '@/components/form/select-field';

interface StockAlertFieldProps {
  value: StockAlertFilter | undefined;
  onChange: (alert: StockAlertFilter | undefined) => void;
}

export function StockAlertField({ value, onChange }: StockAlertFieldProps) {
  const { t } = useTranslation();
  return (
    <SelectField
      label={t('stock.alertFilter')}
      value={value ?? ''}
      onChange={(event) => {
        onChange(stockAlertFilterSchema.safeParse(event.target.value).data);
      }}
    >
      <option value="">{t('stock.allLevels')}</option>
      {stockAlertFilterSchema.options.map((option) => (
        <option key={option} value={option}>
          {t(`stock.alerts.${option}`)}
        </option>
      ))}
    </SelectField>
  );
}

import { recordStatusSchema } from '@e-stock/contracts';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { SelectField } from './select-field';

type StatusFieldProps = Omit<ComponentProps<typeof SelectField>, 'label' | 'children'>;

export function StatusField(props: StatusFieldProps) {
  const { t } = useTranslation();
  return (
    <SelectField label={t('common.status')} {...props}>
      {recordStatusSchema.options.map((status) => (
        <option key={status} value={status}>
          {t(`recordStatus.${status}`)}
        </option>
      ))}
    </SelectField>
  );
}

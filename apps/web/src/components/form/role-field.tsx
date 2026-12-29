import { roleSchema, type Role } from '@e-stock/contracts';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { SelectField } from './select-field';

type RoleFieldProps = Omit<ComponentProps<typeof SelectField>, 'label' | 'hint' | 'children'> & {
  selectedRole: Role;
};

export function RoleField({ selectedRole, ...props }: RoleFieldProps) {
  const { t } = useTranslation();
  return (
    <SelectField label={t('fields.role')} hint={t(`roleDescriptions.${selectedRole}`)} {...props}>
      {roleSchema.options.map((role) => (
        <option key={role} value={role}>
          {t(`roles.${role}`)}
        </option>
      ))}
    </SelectField>
  );
}

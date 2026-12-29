import type { ComponentProps } from 'react';
import { controlClassName, Field, type FieldProps } from './field';

export function SelectField({
  label,
  hint,
  error,
  ...selectProps
}: Omit<FieldProps, 'isOptional'> & Omit<ComponentProps<'select'>, 'id' | 'className'>) {
  return (
    <Field label={label} error={error} {...(hint && { hint })}>
      {(control) => <select {...selectProps} {...control} className={controlClassName} />}
    </Field>
  );
}

import type { ComponentProps } from 'react';
import { controlClassName, Field, type FieldProps } from './field';

export function TextField({
  label,
  hint,
  isOptional,
  error,
  ...inputProps
}: FieldProps & Omit<ComponentProps<'input'>, 'id' | 'className'>) {
  return (
    <Field {...{ label, error }} {...(hint && { hint })} {...(isOptional && { isOptional })}>
      {(control) => <input {...inputProps} {...control} className={controlClassName} />}
    </Field>
  );
}

import type { ComponentProps } from 'react';
import { controlClassName, Field, type FieldProps } from './field';

export function TextAreaField({
  label,
  hint,
  isOptional,
  error,
  ...textAreaProps
}: FieldProps & Omit<ComponentProps<'textarea'>, 'id' | 'className'>) {
  return (
    <Field {...{ label, error }} {...(hint && { hint })} {...(isOptional && { isOptional })}>
      {(control) => (
        <textarea rows={3} {...textAreaProps} {...control} className={controlClassName} />
      )}
    </Field>
  );
}

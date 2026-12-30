import type { FieldProps } from './field';
import { useState } from 'react';
import { TextField } from './text-field';

/** Years such as 0202 appear while someone is still typing. */
const EARLIEST = '2000-01-01';
const LATEST = '2099-12-31';

interface DateFieldProps extends FieldProps {
  /** The date that is applied now, or empty. */
  value: string;
  onChange: (date: string) => void;
}

/** Reports a date as soon as it is complete. */
export function DateField({ value, onChange, ...field }: DateFieldProps) {
  const [text, setText] = useState(value);
  const [shownValue, setShownValue] = useState(value);
  // Follows the address when another period is chosen or Back is used.
  if (value !== shownValue) {
    setShownValue(value);
    setText(value);
  }
  return (
    <TextField
      {...field}
      type="date"
      min={EARLIEST}
      max={LATEST}
      value={text}
      onChange={({ target }) => {
        setText(target.value);
        if (target.value && target.validity.valid) {
          onChange(target.value);
        }
      }}
    />
  );
}

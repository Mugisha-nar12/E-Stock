import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useValidationText } from './use-validation-text';

export interface FieldProps {
  label: string;
  hint?: string;
  isOptional?: boolean;
  /** The problem that React Hook Form reports for this field. */
  error?: { message?: string } | undefined;
}

export interface ControlProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

export const controlClassName =
  'block min-h-11 w-full rounded-lg border border-control bg-surface px-3 py-2 text-base aria-invalid:border-danger [&[readonly]]:bg-canvas';

/** Connects a label, hint and error message to a form control. */
export function Field({
  label,
  hint,
  isOptional = false,
  error,
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const { t } = useTranslation();
  const validationText = useValidationText();
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {isOptional && (
          <span className="font-normal text-ink-muted">{` (${t('common.optional')})`}</span>
        )}
      </label>
      {children({
        id,
        'aria-invalid': error !== undefined,
        'aria-describedby': describedBy || undefined,
      })}
      {hint && (
        <p id={hintId} className="text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm font-medium text-danger">
          {validationText(error.message)}
        </p>
      )}
    </div>
  );
}

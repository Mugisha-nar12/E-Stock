import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from './api-client';

/** Puts what the server refused beside the fields, such as a quantity above the stock. */
export function showFieldErrors<Values extends FieldValues>(
  error: Error,
  setError: UseFormSetError<Values>,
): void {
  if (!(error instanceof ApiError)) {
    return;
  }
  for (const [index, { path, message }] of error.details.entries()) {
    setError(path as Path<Values>, { message }, { shouldFocus: index === 0 });
  }
}

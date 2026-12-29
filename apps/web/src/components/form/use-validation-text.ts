import { validationMessages } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';

const knownKeys = Object.values(validationMessages);

/** Turns the message key from a shared schema into text in the user's language. */
export function useValidationText(): (message: string | undefined) => string {
  const { t } = useTranslation();
  return (message) => t(knownKeys.find((key) => key === message) ?? 'errors.VALIDATION_FAILED');
}

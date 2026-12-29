import { useTranslation } from 'react-i18next';
import { ApiError } from './api-client';

/** Returns a function that explains a failed request in the user's language. */
export function useErrorText(): (error: Error) => string {
  const { t } = useTranslation();
  return (error) => t(`errors.${error instanceof ApiError ? error.code : 'INTERNAL_ERROR'}`);
}

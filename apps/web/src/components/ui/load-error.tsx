import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useErrorText } from '@/lib/use-error-text';
import { Button } from './button';
import { ErrorNotice } from './error-notice';

interface LoadErrorProps {
  error: Error;
  onRetry: () => void;
  children?: ReactNode;
}

/** Shown in place of content that could not be loaded. */
export function LoadError({ error, onRetry, children }: LoadErrorProps) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  return (
    <ErrorNotice
      title={t('errors.loadTitle')}
      message={errorText(error)}
      action={
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="secondary" onClick={onRetry}>
            {t('common.tryAgain')}
          </Button>
          {children}
        </div>
      }
    />
  );
}

import type { ReactNode, SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';
import { useErrorText } from '@/lib/use-error-text';

interface FormProps {
  submitLabel: string;
  isPending: boolean;
  /** The failed request, if the last try did not work. */
  error: Error | null;
  /** The result of `handleSubmit` from React Hook Form. */
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>;
  children: ReactNode;
}

/** Lays out fields, the problem with the last try and the submit button. */
export function Form({ submitLabel, isPending, error, onSubmit, children }: FormProps) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  return (
    <form noValidate className="space-y-5" onSubmit={(event) => void onSubmit(event)}>
      {children}
      {error && <ErrorNotice title={t('errors.title')} message={errorText(error)} />}
      <Button type="submit" disabled={isPending} aria-busy={isPending} className="w-full sm:w-auto">
        {submitLabel}
      </Button>
    </form>
  );
}

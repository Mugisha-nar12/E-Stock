import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { useErrorText } from '@/lib/use-error-text';
import { Button } from './button';
import { Dialog } from './dialog';
import { ErrorNotice } from './error-notice';

interface ConfirmDialogProps extends Omit<ComponentProps<typeof Dialog>, 'children'> {
  confirmLabel: string;
  cancelLabel: string;
  isPending: boolean;
  error: Error | null;
  onConfirm: () => void;
}

/** Asks before a step that cannot be undone. */
export function ConfirmDialog({
  confirmLabel,
  cancelLabel,
  isPending,
  error,
  onConfirm,
  ...dialogProps
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  return (
    <Dialog {...dialogProps}>
      <div className="space-y-5">
        {error && <ErrorNotice title={t('errors.title')} message={errorText(error)} />}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="danger" disabled={isPending} onClick={onConfirm}>
            {confirmLabel}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              dialogProps.onOpenChange(false);
            }}
          >
            {cancelLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

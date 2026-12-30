import { transferReasonSchema, type TransferReason } from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { TextField } from '@/components/form/text-field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useTransferStep } from './transfers-queries';

const steps = {
  REJECT: { path: 'rejection', texts: 'reject' },
  CANCEL: { path: 'cancellation', texts: 'cancel' },
} as const;

interface ReasonDialogProps {
  transferId: string;
  action: keyof typeof steps;
  onDone: () => void;
}

/** Ends a transfer before any stock has moved. */
export function ReasonDialog({ transferId, action, onDone }: ReasonDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { texts } = steps[action];
  return (
    <Dialog
      title={t(`transfers.${texts}.title`)}
      description={t(`transfers.${texts}.description`)}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={<Button variant="secondary">{t(`transfers.actions.${action}`)}</Button>}
    >
      <ReasonForm
        transferId={transferId}
        action={action}
        onDone={() => {
          setIsOpen(false);
          onDone();
        }}
      />
    </Dialog>
  );
}

function ReasonForm({ transferId, action, onDone }: ReasonDialogProps) {
  const { t } = useTranslation();
  const { path, texts } = steps[action];
  const step = useTransferStep(transferId);
  const { register, handleSubmit, formState } = useForm<TransferReason>({
    resolver: zodResolver(transferReasonSchema),
    defaultValues: { reason: '' },
  });
  return (
    <Form
      submitLabel={t(`transfers.${texts}.submit`)}
      isPending={step.isPending}
      error={step.error}
      onSubmit={handleSubmit((body) => {
        step.mutate({ path, body }, { onSuccess: onDone });
      })}
    >
      <TextField
        label={t('transfers.reason')}
        hint={t(`transfers.${texts}.hint`)}
        error={formState.errors.reason}
        {...register('reason')}
      />
    </Form>
  );
}

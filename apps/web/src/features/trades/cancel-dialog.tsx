import {
  tradeCancellationSchema,
  type TradeCancellation,
  type TradeDetails,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { TextField } from '@/components/form/text-field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import type { TradeKind } from './trade-kind';
import { useCancelTrade } from './trades-queries';

interface CancelDialogProps {
  kind: TradeKind;
  trade: TradeDetails;
  onDone: () => void;
}

export function CancelDialog({ kind, trade, onDone }: CancelDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog
      title={t(`trades.${kind}.cancelTitle`)}
      description={t(`trades.${kind}.cancelDescription`, { location: trade.location.name })}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={<Button variant="secondary">{t(`trades.${kind}.cancel`)}</Button>}
    >
      <CancelForm
        kind={kind}
        trade={trade}
        onDone={() => {
          setIsOpen(false);
          onDone();
        }}
      />
    </Dialog>
  );
}

function CancelForm({ kind, trade, onDone }: CancelDialogProps) {
  const { t } = useTranslation();
  const cancelTrade = useCancelTrade(kind, trade.id);
  const { register, handleSubmit, formState } = useForm<TradeCancellation>({
    resolver: zodResolver(tradeCancellationSchema),
    defaultValues: { reason: '' },
  });
  return (
    <Form
      submitLabel={t('trades.confirmCancel')}
      isPending={cancelTrade.isPending}
      error={cancelTrade.error}
      onSubmit={handleSubmit((cancellation) => {
        cancelTrade.mutate(cancellation, { onSuccess: onDone });
      })}
    >
      <TextField
        label={t('trades.reason')}
        hint={t('trades.reasonHint')}
        error={formState.errors.reason}
        {...register('reason')}
      />
    </Form>
  );
}

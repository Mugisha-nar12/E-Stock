import { stockReversalSchema, type StockMovement, type StockReversal } from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { TextField } from '@/components/form/text-field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useFormat } from '@/lib/use-format';
import { useReverseStockEntry } from './stock-queries';

interface ReverseDialogProps {
  movement: StockMovement;
  onReversed: () => void;
}

export function ReverseDialog({ movement, onReversed }: ReverseDialogProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const [isOpen, setIsOpen] = useState(false);
  const { product, quantityChange, transaction, locationName } = movement;
  const change = format.change(quantityChange, product.unit);
  return (
    <Dialog
      title={t('movements.reverseTitle')}
      description={t('movements.reverseDescription', {
        name: product.name,
        change,
        location: locationName,
      })}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button
          variant="secondary"
          aria-label={t('movements.reverseNamed', { name: product.name, change })}
        >
          {t('movements.reverse')}
        </Button>
      }
    >
      <ReverseForm
        transactionId={transaction.id}
        onReversed={() => {
          setIsOpen(false);
          onReversed();
        }}
      />
    </Dialog>
  );
}

function ReverseForm({
  transactionId,
  onReversed,
}: {
  transactionId: string;
  onReversed: () => void;
}) {
  const { t } = useTranslation();
  const reverseEntry = useReverseStockEntry(transactionId);
  const { register, handleSubmit, formState } = useForm<StockReversal>({
    resolver: zodResolver(stockReversalSchema),
    defaultValues: { reason: '', requestKey: crypto.randomUUID() },
  });
  return (
    <Form
      submitLabel={t('movements.confirmReverse')}
      isPending={reverseEntry.isPending}
      error={reverseEntry.error}
      onSubmit={handleSubmit((reversal) => {
        reverseEntry.mutate(reversal, { onSuccess: onReversed });
      })}
    >
      <TextField
        label={t('stock.reason')}
        hint={t('movements.reverseReasonHint')}
        error={formState.errors.reason}
        {...register('reason')}
      />
    </Form>
  );
}

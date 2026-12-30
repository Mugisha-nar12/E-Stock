import {
  transferReceiptSchema,
  type TransferDetails,
  type TransferItem,
  type TransferReceipt,
  type TransferReceiptInput,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { PackageCheck, Truck } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { TextField } from '@/components/form/text-field';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { showFieldErrors } from '@/lib/show-field-errors';
import { useFormat } from '@/lib/use-format';
import { useTransferStep } from './transfers-queries';

const steps = {
  SEND: { texts: 'send', icon: Truck },
  RECEIVE: { texts: 'receive', icon: PackageCheck },
} as const;

interface QuantitiesDialogProps {
  transfer: TransferDetails;
  action: keyof typeof steps;
  onDone: () => void;
}

/** Asks what really left or arrived, starting from what was expected. */
export function QuantitiesDialog({ transfer, action, onDone }: QuantitiesDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { texts, icon: Icon } = steps[action];
  return (
    <Dialog
      title={t(`transfers.${texts}.title`)}
      description={t(`transfers.${texts}.description`, {
        from: transfer.from.name,
        to: transfer.to.name,
      })}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button>
          <Icon aria-hidden="true" className="size-4" />
          {t(`transfers.actions.${action}`)}
        </Button>
      }
    >
      <QuantitiesForm
        transfer={transfer}
        action={action}
        onDone={() => {
          setIsOpen(false);
          onDone();
        }}
      />
    </Dialog>
  );
}

function QuantitiesForm({ transfer, action, onDone }: QuantitiesDialogProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const step = useTransferStep(transfer.id);
  const isReceiving = action === 'RECEIVE';
  const { texts } = steps[action];
  // Kept as they were when the dialog opened, so that a refresh does not change them.
  const [expected] = useState(() =>
    transfer.items.map(({ product, requestedQuantity, sentQuantity }: TransferItem) => ({
      product,
      quantity: isReceiving ? (sentQuantity ?? '0') : requestedQuantity,
    })),
  );
  const { register, handleSubmit, control, formState, setError } = useForm<
    TransferReceiptInput,
    unknown,
    TransferReceipt
  >({
    resolver: zodResolver(transferReceiptSchema),
    defaultValues: {
      items: expected.map(({ product, quantity }) => ({ productId: product.id, quantity })),
      note: '',
    },
  });
  const { errors } = formState;
  const entered = useWatch({ control, name: 'items' });
  const isShort =
    isReceiving &&
    expected.some(({ quantity }, index) => Number(entered[index]?.quantity) < Number(quantity));

  return (
    <Form
      submitLabel={t(`transfers.${texts}.submit`)}
      isPending={step.isPending}
      error={step.error}
      onSubmit={handleSubmit(({ items, note }) => {
        step.mutate(
          isReceiving
            ? { path: 'receipt', body: { items, note: isShort ? note : null } }
            : { path: 'dispatch', body: { items } },
          {
            onSuccess: onDone,
            onError: (error) => {
              showFieldErrors(error, setError);
            },
          },
        );
      })}
    >
      {expected.map(
        ({ product, quantity }, index) =>
          Number(quantity) > 0 && (
            <TextField
              key={product.id}
              label={product.name}
              hint={t(`transfers.${texts}.hint`, {
                unit: product.unit,
                quantity: format.quantity(quantity, product.unit),
              })}
              inputMode="decimal"
              autoComplete="off"
              error={errors.items?.[index]?.quantity}
              {...register(`items.${index}.quantity`)}
            />
          ),
      )}
      {isShort && (
        <TextField
          label={t('transfers.receive.missing')}
          hint={t('transfers.receive.missingHint')}
          error={errors.note}
          {...register('note')}
        />
      )}
    </Form>
  );
}

import { X } from 'lucide-react';
import { Dialog as RadixDialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './button';

interface DialogProps {
  title: string;
  description: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  trigger: ReactNode;
  /** Mounted only while the dialog is open, so a form inside always starts fresh. */
  children: ReactNode;
}

export function Dialog({
  title,
  description,
  isOpen,
  onOpenChange,
  trigger,
  children,
}: DialogProps) {
  const { t } = useTranslation();
  return (
    <RadixDialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-20 bg-ink/50" />
        <RadixDialog.Content className="fixed top-1/2 left-1/2 z-20 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-1/2 overflow-y-auto rounded-xl bg-surface p-5 shadow-xl">
          <div className="mb-5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <RadixDialog.Title className="text-lg font-semibold wrap-anywhere">
                {title}
              </RadixDialog.Title>
              <RadixDialog.Description className="mt-1 wrap-anywhere text-ink-muted">
                {description}
              </RadixDialog.Description>
            </div>
            <RadixDialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common.close')}>
                <X aria-hidden="true" className="size-5" />
              </Button>
            </RadixDialog.Close>
          </div>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

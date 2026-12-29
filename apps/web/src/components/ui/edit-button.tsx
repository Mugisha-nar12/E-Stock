import { Pencil } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './button';

type EditButtonProps = Omit<ComponentProps<typeof Button>, 'variant' | 'children'> & {
  /** What the button edits, for screen readers. */
  name: string;
};

/** Passes other properties on, because dialogs add their own to the button that opens them. */
export function EditButton({ name, ...props }: EditButtonProps) {
  const { t } = useTranslation();
  return (
    <Button variant="secondary" aria-label={t('common.editNamed', { name })} {...props}>
      <Pencil aria-hidden="true" className="size-4" />
      {t('common.edit')}
    </Button>
  );
}

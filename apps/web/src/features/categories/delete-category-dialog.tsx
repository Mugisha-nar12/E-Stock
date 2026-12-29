import type { Category } from '@e-stock/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDeleteCategory } from './categories-queries';

interface DeleteCategoryDialogProps {
  category: Category;
  onDeleted: (name: string) => void;
}

export function DeleteCategoryDialog({ category, onDeleted }: DeleteCategoryDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { id, name } = category;
  const deleteCategory = useDeleteCategory(id);

  return (
    <ConfirmDialog
      title={t('categories.deleteTitle', { name })}
      description={t('categories.deleteDescription')}
      confirmLabel={t('categories.confirmDelete')}
      cancelLabel={t('categories.keep')}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <Button variant="ghost" aria-label={t('categories.deleteNamed', { name })}>
          {t('categories.delete')}
        </Button>
      }
      isPending={deleteCategory.isPending}
      error={deleteCategory.error}
      onConfirm={() => {
        deleteCategory.mutate(undefined, {
          onSuccess: () => {
            setIsOpen(false);
            onDeleted(name);
          },
        });
      }}
    />
  );
}

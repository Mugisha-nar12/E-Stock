import {
  categoryInputSchema,
  type Category,
  type CategoryFormInput,
  type CategoryInput,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { TextField } from '@/components/form/text-field';
import { Dialog } from '@/components/ui/dialog';
import { useSaveCategory } from './categories-queries';

interface CategoryDialogProps {
  /** Leave out to add a new category. */
  category?: Category;
  trigger: ReactNode;
  onSaved: (name: string) => void;
}

export function CategoryDialog({ category, trigger, onSaved }: CategoryDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog
      title={category ? t('common.editNamed', { name: category.name }) : t('categories.add')}
      description={t(category ? 'categories.editDescription' : 'categories.addDescription')}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={trigger}
    >
      <CategoryForm
        {...(category && { category })}
        onSaved={(name) => {
          setIsOpen(false);
          onSaved(name);
        }}
      />
    </Dialog>
  );
}

function CategoryForm({ category, onSaved }: Pick<CategoryDialogProps, 'category' | 'onSaved'>) {
  const { t } = useTranslation();
  const saveCategory = useSaveCategory(category?.id);
  const { register, handleSubmit, formState } = useForm<CategoryFormInput, unknown, CategoryInput>({
    resolver: zodResolver(categoryInputSchema),
    defaultValues: { name: category?.name ?? '', description: category?.description ?? '' },
  });

  return (
    <Form
      submitLabel={t(category ? 'common.save' : 'categories.add')}
      isPending={saveCategory.isPending}
      error={saveCategory.error}
      onSubmit={handleSubmit((values) => {
        saveCategory.mutate(values, {
          onSuccess: ({ name }) => {
            onSaved(name);
          },
        });
      })}
    >
      <TextField label={t('categories.name')} error={formState.errors.name} {...register('name')} />
      <TextField
        label={t('categories.descriptionField')}
        isOptional
        error={formState.errors.description}
        {...register('description')}
      />
    </Form>
  );
}

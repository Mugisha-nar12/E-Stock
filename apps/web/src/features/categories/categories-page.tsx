import type { Category } from '@e-stock/contracts';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataList } from '@/components/ui/data-list';
import { EditButton } from '@/components/ui/edit-button';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { NoAccess } from '@/components/ui/no-access';
import { SuccessNotice } from '@/components/ui/success-notice';
import { TextLink } from '@/components/ui/text-link';
import { usePermission } from '@/features/session/use-session';
import { useCategories } from './categories-queries';
import { CategoryDialog } from './category-dialog';
import { DeleteCategoryDialog } from './delete-category-dialog';

export function CategoriesPage() {
  return usePermission('products.manage') ? <ManageCategories /> : <NoAccess />;
}

function ManageCategories() {
  const { t } = useTranslation();
  const categories = useCategories();
  const canSetUp = usePermission('company.setUp');
  const [notice, setNotice] = useState<string | null>(null);
  const showSaved = (name: string) => {
    setNotice(t('categories.saved', { name }));
  };

  return (
    <>
      <PageHeader
        title={t('categories.title')}
        description={t('categories.description')}
        action={
          <CategoryDialog
            trigger={
              <Button>
                <Plus aria-hidden="true" className="size-4" />
                {t('categories.add')}
              </Button>
            }
            onSaved={showSaved}
          />
        }
      />
      {notice && <SuccessNotice message={notice} />}
      <Card>
        {categories.isPending && <Loading />}
        {categories.isLoadingError && (
          <LoadError error={categories.error} onRetry={() => void categories.refetch()} />
        )}
        {categories.data?.length === 0 && <p className="text-ink-muted">{t('categories.empty')}</p>}
        {categories.data && categories.data.length > 0 && (
          <CategoryList
            categories={categories.data}
            onSaved={showSaved}
            onDeleted={(name) => {
              setNotice(t('categories.deleted', { name }));
            }}
          />
        )}
      </Card>
      {canSetUp && (
        <p>
          <TextLink to="/setup">{t('categories.getSuggestions')}</TextLink>
        </p>
      )}
    </>
  );
}

interface CategoryListProps {
  categories: Category[];
  onSaved: (name: string) => void;
  onDeleted: (name: string) => void;
}

function CategoryList({ categories, onSaved, onDeleted }: CategoryListProps) {
  const { t } = useTranslation();
  return (
    <DataList
      label={t('categories.title')}
      rows={categories}
      rowKey={({ id }) => id}
      columns={[
        {
          key: 'name',
          header: t('categories.name'),
          render: ({ name, description }) => (
            <>
              {name}
              {description && (
                <span className="block text-sm font-normal text-ink-muted">{description}</span>
              )}
            </>
          ),
        },
        {
          key: 'products',
          header: t('categories.products'),
          render: ({ productCount }) => productCount,
        },
      ]}
      actions={{
        header: t('common.actions'),
        render: (category) => (
          <>
            <CategoryDialog
              category={category}
              trigger={<EditButton name={category.name} />}
              onSaved={onSaved}
            />
            <DeleteCategoryDialog category={category} onDeleted={onDeleted} />
          </>
        ),
      }}
    />
  );
}

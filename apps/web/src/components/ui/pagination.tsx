import { PAGE_SIZE } from '@e-stock/contracts';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './button';

interface PaginationProps {
  page: number;
  total: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, total, onChange }: PaginationProps) {
  const { t } = useTranslation();
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = Math.min((page - 1) * PAGE_SIZE + 1, total);
  const to = Math.min(page * PAGE_SIZE, total);

  return (
    <nav
      aria-label={t('pagination.label')}
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <p role="status" className="text-sm text-ink-muted">
        {t('pagination.range', { from, to, total })}
      </p>
      {lastPage > 1 && (
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => {
              // A page after the last one can only come from an old address.
              onChange(Math.min(page - 1, lastPage));
            }}
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
            {t('pagination.previous')}
          </Button>
          <Button
            variant="secondary"
            disabled={page >= lastPage}
            onClick={() => {
              onChange(page + 1);
            }}
          >
            {t('pagination.next')}
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      )}
    </nav>
  );
}

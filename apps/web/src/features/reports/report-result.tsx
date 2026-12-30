import { PAGE_SIZE, REPORT_ROW_LIMIT } from '@e-stock/contracts';
import type { UseQueryResult } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataList, type Column } from '@/components/ui/data-list';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { Pagination } from '@/components/ui/pagination';
import { useFormat } from '@/lib/use-format';
import { useIsPrinting } from '@/lib/use-is-printing';
import { downloadCsv, toCsv, type CsvColumn } from './csv';

interface Report<Row> {
  rows: Row[];
  rowCount: number;
}

interface ReportResultProps<Row> {
  label: string;
  report: UseQueryResult<Report<Row>>;
  /** The most important number, such as the total of all sales. */
  total?: { label: string; amount: string | undefined };
  columns: readonly [Column<Row>, ...Column<Row>[]];
  csvColumns: readonly CsvColumn<Row>[];
  /** Without the ending. */
  fileName: string;
  rowKey: (row: Row) => string;
  emptyText: string;
}

export function ReportResult<Row>({
  label,
  report,
  total,
  columns,
  csvColumns,
  fileName,
  rowKey,
  emptyText,
}: ReportResultProps<Row>) {
  const { t } = useTranslation();
  const format = useFormat();
  if (report.isLoadingError) {
    return <LoadError error={report.error} onRetry={() => void report.refetch()} />;
  }
  // A period that ends before it starts asks for nothing, and its field says why.
  if (report.isPending) {
    return report.fetchStatus === 'idle' ? null : <Loading />;
  }
  const { data } = report;
  return (
    <Card
      className="space-y-5 print:border-0 print:p-0"
      aria-busy={report.isPlaceholderData || report.isFetching}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        {total && (
          <div>
            <h2 className="text-sm text-ink-muted">{total.label}</h2>
            <p className="text-3xl font-semibold tracking-tight wrap-anywhere">
              {format.price(total.amount ?? '0')}
            </p>
          </div>
        )}
        {data.rowCount > 0 && (
          <div className="flex flex-col gap-2 sm:ml-auto sm:flex-row print:hidden">
            <Button
              variant="secondary"
              disabled={report.isPlaceholderData}
              onClick={() => {
                window.print();
              }}
            >
              <Printer aria-hidden="true" className="size-4" />
              {t('reports.print')}
            </Button>
            <Button
              variant="secondary"
              disabled={report.isPlaceholderData}
              onClick={() => {
                downloadCsv(fileName, toCsv(csvColumns, data.rows));
              }}
            >
              <Download aria-hidden="true" className="size-4" />
              {t('reports.download')}
            </Button>
          </div>
        )}
      </div>
      {data.rowCount > REPORT_ROW_LIMIT && (
        <p role="status">
          {t('reports.tooLong', { limit: REPORT_ROW_LIMIT, count: data.rowCount })}
        </p>
      )}
      {data.rowCount === 0 ? (
        <p role="status" className="text-ink-muted">
          {emptyText}
        </p>
      ) : (
        <ReportRows label={label} rows={data.rows} columns={columns} rowKey={rowKey} />
      )}
    </Card>
  );
}

type ReportRowsProps<Row> = Pick<ReportResultProps<Row>, 'label' | 'columns' | 'rowKey'> & {
  rows: Row[];
};

/** Shows one page at a time on a screen, and every row on paper. */
function ReportRows<Row>({ rows, ...list }: ReportRowsProps<Row>) {
  const isPrinting = useIsPrinting();
  const [page, setPage] = useState(1);
  const [shownRows, setShownRows] = useState(rows);
  if (rows !== shownRows) {
    setShownRows(rows);
    setPage(1);
  }
  if (isPrinting) {
    return <DataList {...list} rows={rows} />;
  }
  return (
    <div className="space-y-4">
      <DataList {...list} rows={rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} />
      <Pagination page={page} total={rows.length} onChange={setPage} />
    </div>
  );
}

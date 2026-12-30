import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useIsPrinting } from '@/lib/use-is-printing';
import { useMediaQuery } from '@/lib/use-media-query';

export interface Column<Row> {
  key: string;
  header: string;
  render: (row: Row) => ReactNode;
  /** Lines up numbers on the right, so that they are easy to compare. */
  isNumeric?: boolean;
}

interface DataListProps<Row> {
  /** Names the list for screen readers. */
  label: string;
  /** The first column names the row. */
  columns: readonly [Column<Row>, ...Column<Row>[]];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  actions?: { header: string; render: (row: Row) => ReactNode };
}

/** A table on paper and from 768 pixels, and one card for each row on narrower screens. */
export function DataList<Row>(props: DataListProps<Row>) {
  const isWide = useMediaQuery('(min-width: 48rem)');
  const isPrinting = useIsPrinting();
  return isWide || isPrinting ? <Table {...props} /> : <Cards {...props} />;
}

function Table<Row>({ label, columns, rows, rowKey, actions }: DataListProps<Row>) {
  const [nameColumn, ...otherColumns] = columns;
  return (
    <table aria-label={label} className="w-full text-left">
      <thead className="border-b border-line text-sm text-ink-muted">
        <tr>
          {columns.map(({ key, header, isNumeric }) => (
            <th
              key={key}
              scope="col"
              className={cn('py-2 pr-6 font-medium last:pr-0', isNumeric && 'text-right')}
            >
              {header}
            </th>
          ))}
          {actions && (
            <th scope="col" className="py-2">
              <span className="sr-only">{actions.header}</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((row) => (
          <tr key={rowKey(row)} className="break-inside-avoid transition-colors hover:bg-canvas">
            <th scope="row" className="py-3 pr-6 font-medium wrap-anywhere">
              {nameColumn.render(row)}
            </th>
            {otherColumns.map(({ key, render, isNumeric }) => (
              <td
                key={key}
                className={cn('py-3 pr-6 last:pr-0', isNumeric && 'text-right tabular-nums')}
              >
                {render(row)}
              </td>
            ))}
            {actions && (
              <td className="py-3">
                <div className="flex justify-end gap-2 pointer-fine:*:min-h-9">
                  {actions.render(row)}
                </div>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Cards<Row>({ label, columns, rows, rowKey, actions }: DataListProps<Row>) {
  const [nameColumn, ...otherColumns] = columns;
  return (
    <ul aria-label={label} className="space-y-3">
      {rows.map((row) => (
        <li key={rowKey(row)} className="space-y-3 rounded-lg border border-line p-4">
          <div className="font-medium wrap-anywhere">{nameColumn.render(row)}</div>
          <dl className="space-y-2">
            {otherColumns.map(({ key, header, render, isNumeric }) => (
              <div key={key} className="flex items-center justify-between gap-4">
                <dt className="shrink-0 text-sm text-ink-muted">{header}</dt>
                <dd className={cn('min-w-0', isNumeric && 'text-right tabular-nums')}>
                  {render(row)}
                </dd>
              </div>
            ))}
          </dl>
          {actions && <div className="flex flex-wrap gap-2 *:grow">{actions.render(row)}</div>}
        </li>
      ))}
    </ul>
  );
}

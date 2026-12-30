/** Excel needs this mark at the start to read accents correctly. */
const BYTE_ORDER_MARK = '\uFEFF';

/** One column of a file for a spreadsheet. */
export interface CsvColumn<Row> {
  header: string;
  value: (row: Row) => string | null;
  /** A plain number from the API, which a spreadsheet can add up. */
  isNumber?: boolean;
}

/** A spreadsheet runs text that starts with one of these as a formula, so a quote goes before it. */
function withoutFormula(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function quote(text: string): string {
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv<Row>(columns: readonly CsvColumn<Row>[], rows: readonly Row[]): string {
  const lines = [
    columns.map(({ header }) => quote(header)),
    ...rows.map((row) =>
      columns.map(({ value, isNumber }) => {
        const text = value(row) ?? '';
        return isNumber ? text : quote(withoutFormula(text));
      }),
    ),
  ];
  return lines.map((cells) => `${cells.join(',')}\r\n`).join('');
}

export function downloadCsv(name: string, content: string): void {
  const url = URL.createObjectURL(
    new Blob([BYTE_ORDER_MARK, content], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

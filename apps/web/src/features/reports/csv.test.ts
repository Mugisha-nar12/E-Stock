import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';

const columns = [
  { header: 'Product', value: ({ name }: { name: string }) => name },
  { header: 'Change', value: ({ change }: { change: string | null }) => change, isNumber: true },
];

describe('CSV files', () => {
  it('keep names with commas, quotes and accents in one cell', () => {
    expect(toCsv(columns, [{ name: 'Rice, "Umucyo" é', change: '2.5' }])).toBe(
      'Product,Change\r\n"Rice, ""Umucyo"" é",2.5\r\n',
    );
  });

  it('never let a name run as a formula, and leave numbers as they are', () => {
    const rows = ['=1+1', '+1', '-1', '@SUM(A1)'].map((name) => ({ name, change: '-3' }));
    expect(toCsv(columns, rows)).toBe(
      "Product,Change\r\n'=1+1,-3\r\n'+1,-3\r\n'-1,-3\r\n'@SUM(A1),-3\r\n",
    );
  });

  it('leave a missing value empty', () => {
    expect(toCsv(columns, [{ name: 'Rice', change: null }])).toBe('Product,Change\r\nRice,\r\n');
  });
});

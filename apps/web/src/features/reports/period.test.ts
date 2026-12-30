import { describe, expect, it } from 'vitest';
import { namedPeriod } from './period';

describe('common periods', () => {
  const lateInDecember = new Date('2026-12-31T23:30:00Z');

  it('follow the calendar of the company', () => {
    expect(namedPeriod('today', 'UTC', lateInDecember)).toEqual({
      from: '2026-12-31',
      to: '2026-12-31',
    });
    expect(namedPeriod('today', 'Africa/Kigali', lateInDecember).to).toBe('2027-01-01');
    expect(namedPeriod('thisYear', 'Africa/Kigali', lateInDecember).from).toBe('2027-01-01');
  });

  it('find the last month, also over a new year and in February', () => {
    expect(namedPeriod('lastMonth', 'Africa/Kigali', lateInDecember)).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(namedPeriod('lastMonth', 'UTC', new Date('2028-03-31T12:00:00Z'))).toEqual({
      from: '2028-02-01',
      to: '2028-02-29',
    });
    expect(namedPeriod('thisMonth', 'UTC', new Date('2028-03-31T12:00:00Z'))).toEqual({
      from: '2028-03-01',
      to: '2028-03-31',
    });
  });
});

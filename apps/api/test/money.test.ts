import { addAmounts, businessDay, isStorableAmount, lineTotal } from '@e-stock/contracts';
import { describe, expect, it } from 'vitest';

describe('amounts', () => {
  it.each([
    ['3', '900', '2700.00'],
    ['0.1', '0.2', '0.02'],
    ['1', '0.005', '0.01'],
    ['1', '0.0049', '0.00'],
    ['2.675', '1', '2.68'],
    ['0.333', '100.0001', '33.30'],
    ['007', '1.10', '7.70'],
    ['999999999999.999', '1000.01', '1000009999999999.00'],
  ])('multiplies %s by %s exactly', (quantity, price, total) => {
    expect(lineTotal(quantity, price)).toBe(total);
  });

  it('adds amounts that JavaScript numbers would round', () => {
    expect(addAmounts(['0.10', '0.20'])).toBe('0.30');
    expect(addAmounts(['9007199254740993.01', '0.01'])).toBe('9007199254740993.02');
    expect(addAmounts([])).toBe('0.00');
  });

  it('knows what the database can hold', () => {
    expect(isStorableAmount('9999999999999999.99')).toBe(true);
    expect(isStorableAmount('10000000000000000.00')).toBe(false);
  });
});

describe('business days', () => {
  it('follows the clock of the company', () => {
    const lateInLondon = new Date('2026-12-31T22:30:00Z');
    expect(businessDay('Europe/London', lateInLondon)).toBe('2026-12-31');
    expect(businessDay('Africa/Kigali', lateInLondon)).toBe('2027-01-01');
  });
});

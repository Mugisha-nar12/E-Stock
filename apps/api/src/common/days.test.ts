import { describe, expect, it } from 'vitest';
import { endOfDay, startOfDay } from './days.js';

describe('days', () => {
  it('start and end on the clock of the company', () => {
    expect(startOfDay('2026-12-30', 'Africa/Kigali').toISOString()).toBe(
      '2026-12-29T22:00:00.000Z',
    );
    expect(endOfDay('2026-12-31', 'Africa/Kigali').toISOString()).toBe('2026-12-31T22:00:00.000Z');
  });

  it('follow the clock when it changes for summer', () => {
    const hours =
      endOfDay('2026-03-29', 'Europe/Brussels').getTime() -
      startOfDay('2026-03-29', 'Europe/Brussels').getTime();
    expect(hours).toBe(23 * 60 * 60 * 1000);
  });
});

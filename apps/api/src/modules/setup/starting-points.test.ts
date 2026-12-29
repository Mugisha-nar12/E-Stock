import { businessTypeSchema, setupChoicesSchema } from '@e-stock/contracts';
import { describe, expect, it } from 'vitest';
import { startingPoints } from './starting-points.js';

describe('starting points', () => {
  it('cover every kind of business', () => {
    const types = startingPoints.map(({ businessType }) => businessType);
    expect(types.sort()).toEqual([...businessTypeSchema.options].sort());
  });

  it.each(startingPoints)('can be saved for $businessType', ({ categories, locations }) => {
    expect(setupChoicesSchema.safeParse({ categories, locations }).success).toBe(true);
    const codes = locations.map(({ code }) => code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

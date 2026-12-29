import { describe, expect, it } from 'vitest';
import { detectBusinessType } from './detect-business-type.js';

describe('detectBusinessType', () => {
  it.each([
    ['Kigali Pharmacy Ltd', 'PHARMACY'],
    ['Farumasi ya Remera', 'PHARMACY'],
    ['Épicerie du Marché', 'GROCERY'],
    ['We repair phones and sell laptops and food', 'ELECTRONICS'],
    ['QUINCAILLERIE NYABUGOGO', 'HARDWARE'],
  ])('reads %s as %s', (text, businessType) => {
    expect(detectBusinessType(text)).toBe(businessType);
  });

  it('does not guess without a hint', () => {
    expect(detectBusinessType('Uwase & Sons Ltd')).toBeNull();
  });
});

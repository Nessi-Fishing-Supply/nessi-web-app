import { describe, it, expect } from 'vitest';
import { checkCartQuantity, clampCartQuantity } from '../cart-quantity';

describe('checkCartQuantity', () => {
  it('accepts a whole number from one up to the available count', () => {
    expect(checkCartQuantity(1, 4)).toEqual({ ok: true });
    expect(checkCartQuantity(4, 4)).toEqual({ ok: true });
  });

  it('rejects a quantity above what is available', () => {
    expect(checkCartQuantity(5, 4)).toEqual({
      ok: false,
      reason: 'Only 4 available',
    });
  });

  it('rejects zero, negatives, fractions and non-numbers', () => {
    for (const bad of [0, -1, 1.5, NaN, '2', null, undefined]) {
      expect(checkCartQuantity(bad, 4).ok).toBe(false);
    }
  });

  it('says "Only 1 available" for a one-of-a-kind listing', () => {
    expect(checkCartQuantity(2, 1)).toEqual({ ok: false, reason: 'Only 1 available' });
  });
});

describe('clampCartQuantity', () => {
  it('keeps a valid quantity', () => {
    expect(clampCartQuantity(3, 4)).toBe(3);
  });

  it('caps at the available count and floors at one', () => {
    expect(clampCartQuantity(9, 4)).toBe(4);
    expect(clampCartQuantity(0, 4)).toBe(1);
    expect(clampCartQuantity(undefined, 4)).toBe(1);
    expect(clampCartQuantity(2.7, 4)).toBe(2);
  });

  it('never returns less than one even when nothing is available', () => {
    expect(clampCartQuantity(3, 0)).toBe(1);
  });
});

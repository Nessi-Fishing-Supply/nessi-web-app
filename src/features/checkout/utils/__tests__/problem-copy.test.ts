import { describe, expect, it } from 'vitest';
import { describeProblem, formatHoldRemaining, isRemovable } from '../problem-copy';
import type { CheckoutProblem } from '../../types/checkout';

const p = (reason: CheckoutProblem['reason'], available?: number): CheckoutProblem => ({
  cartItemId: 'c',
  listingId: 'l',
  title: 'Rod',
  reason,
  available,
});

describe('describeProblem', () => {
  it('says how many are left for a quantity problem', () => {
    expect(describeProblem(p('insufficient_quantity', 2))).toMatch(/Only 2 left/);
    expect(describeProblem(p('insufficient_quantity', 1))).toMatch(/Only 1 left/);
  });

  it('gives every reason its own sentence', () => {
    const reasons: CheckoutProblem['reason'][] = [
      'sold',
      'unavailable',
      'own_listing',
      'reserved',
      'no_delivery',
      'shipping_unquoted',
    ];
    const copy = reasons.map((r) => describeProblem(p(r)));
    expect(new Set(copy).size).toBe(reasons.length);
  });
});

describe('isRemovable', () => {
  it('offers removal for dead items but not for ones that may come back or need editing', () => {
    expect(isRemovable(p('sold'))).toBe(true);
    expect(isRemovable(p('reserved'))).toBe(false);
    expect(isRemovable(p('insufficient_quantity', 1))).toBe(false);
  });
});

describe('formatHoldRemaining', () => {
  it('formats minutes and padded seconds and floors at zero', () => {
    expect(formatHoldRemaining(9 * 60_000 + 5_000)).toBe('9:05');
    expect(formatHoldRemaining(-10)).toBe('0:00');
    expect(formatHoldRemaining(400)).toBe('0:01');
  });
});

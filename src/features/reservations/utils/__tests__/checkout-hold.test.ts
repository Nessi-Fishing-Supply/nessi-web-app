import { describe, expect, it } from 'vitest';
import { CHECKOUT_HOLD_MESSAGE, isHoldLive } from '../checkout-hold';

const NOW = new Date('2026-12-02T12:00:00Z');

describe('checkout holds against seller actions', () => {
  it('counts a hold only until it expires', () => {
    expect(isHoldLive('2026-12-02T12:05:00Z', NOW)).toBe(true);
    expect(isHoldLive('2026-12-02T12:00:00Z', NOW)).toBe(false);
    expect(isHoldLive('2026-12-02T11:50:00Z', NOW)).toBe(false);
    expect(isHoldLive(null, NOW)).toBe(false);
  });

  it('tells the seller why, and when to try again', () => {
    expect(CHECKOUT_HOLD_MESSAGE).toBe(
      'A buyer is checking out with this right now. Try again in a few minutes.',
    );
  });
});

// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { formatPrice, formatPriceExact, calculateFee, calculateNet } from './format';

describe('formatPrice', () => {
  it('drops zero cents, matching the design-system price examples', () => {
    expect(formatPrice(14000)).toBe('$140');
    expect(formatPrice(16000)).toBe('$160');
  });

  it('keeps real cents, so a price is never misstated to the buyer', () => {
    expect(formatPrice(2999)).toBe('$29.99');
    expect(formatPrice(799)).toBe('$7.99');
    expect(formatPrice(2950)).toBe('$29.50');
  });

  it('groups thousands', () => {
    expect(formatPrice(140000)).toBe('$1,400');
  });

  it('formats zero', () => {
    expect(formatPrice(0)).toBe('$0');
  });

  it('formats negative values', () => {
    expect(formatPrice(-500)).toBe('-$5');
    expect(formatPrice(-499)).toBe('-$4.99');
  });

  it('never prints a negative zero', () => {
    expect(formatPrice(-0.4)).toBe('$0');
  });

  it('rounds fractional cents before formatting', () => {
    expect(formatPrice(1060.6, { showCents: true })).toBe('$10.61');
  });

  it('falls back to zero for non-finite input', () => {
    expect(formatPrice(Number.NaN)).toBe('$0');
    expect(formatPrice(Number.POSITIVE_INFINITY)).toBe('$0');
  });

  it('pads to two decimals when asked', () => {
    expect(formatPrice(2999, { showCents: true })).toBe('$29.99');
    expect(formatPrice(140000, { showCents: true })).toBe('$1,400.00');
  });

  it('pads a whole-dollar amount to two decimals when showing cents', () => {
    expect(formatPrice(500, { showCents: true })).toBe('$5.00');
    expect(formatPrice(1, { showCents: true })).toBe('$0.01');
  });
});

describe('formatPriceExact', () => {
  it('always shows the cents', () => {
    expect(formatPriceExact(2999)).toBe('$29.99');
    expect(formatPriceExact(500)).toBe('$5.00');
    expect(formatPriceExact(0)).toBe('$0.00');
    expect(formatPriceExact(1)).toBe('$0.01');
  });
});

describe('calculateFee', () => {
  it('returns flat $0.99 fee for prices just under the threshold', () => {
    expect(calculateFee(1499)).toBe(99);
  });

  it('returns 6% fee at the $15 threshold', () => {
    expect(calculateFee(1500)).toBe(90);
  });

  it('returns 6% fee for prices above the threshold', () => {
    expect(calculateFee(2000)).toBe(120);
  });

  it('returns 0 for zero price', () => {
    expect(calculateFee(0)).toBe(0);
  });

  it('returns 0 for negative price', () => {
    expect(calculateFee(-100)).toBe(0);
  });
});

describe('calculateNet', () => {
  it('subtracts the 6% fee for prices above the threshold', () => {
    expect(calculateNet(2000)).toBe(1880);
  });

  it('subtracts the flat fee for prices under the threshold', () => {
    expect(calculateNet(1000)).toBe(901);
  });

  it('returns 0 for zero price', () => {
    expect(calculateNet(0)).toBe(0);
  });
});

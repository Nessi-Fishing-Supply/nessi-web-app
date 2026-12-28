import { describe, it, expect } from 'vitest';
import {
  PRICE_BUCKET_COUNT,
  PRICE_STOPS,
  PRICE_TOP_INDEX,
  clampPriceRange,
  describePriceFilter,
  formatPriceStop,
  histogramHeights,
  maxCentsAtIndex,
  maxIndexForCents,
  minCentsAtIndex,
  minIndexForCents,
  priceBucketIndex,
} from '../price-scale';

describe('the price slider scale', () => {
  it('rises in steps that grow with the price, so the common range gets most of the track', () => {
    for (let i = 1; i < PRICE_STOPS.length; i += 1) {
      expect(PRICE_STOPS[i]).toBeGreaterThan(PRICE_STOPS[i - 1]);
    }
    // $300 is 12 of the 20 steps up the track; on a linear $0–$2,500 scale it would be 12% up.
    expect(PRICE_STOPS.indexOf(300) / PRICE_TOP_INDEX).toBeGreaterThan(0.5);
    expect(PRICE_BUCKET_COUNT).toBe(20);
  });

  it('puts a listing in the band that starts at or below its price', () => {
    expect(priceBucketIndex(0)).toBe(0);
    expect(priceBucketIndex(499)).toBe(0);
    expect(priceBucketIndex(500)).toBe(1);
    expect(priceBucketIndex(9_999)).toBe(PRICE_STOPS.indexOf(75));
    expect(priceBucketIndex(10_000)).toBe(PRICE_STOPS.indexOf(100));
    // Everything past the last stop is in the last band.
    expect(priceBucketIndex(1_250_000)).toBe(PRICE_BUCKET_COUNT - 1);
  });

  it('maps a price on a stop to that stop, both ways', () => {
    for (let i = 1; i < PRICE_STOPS.length; i += 1) {
      const cents = PRICE_STOPS[i] * 100;
      expect(minIndexForCents(cents)).toBe(i);
      expect(maxIndexForCents(cents)).toBe(i);
      expect(minCentsAtIndex(i)).toBe(cents);
      expect(maxCentsAtIndex(i)).toBe(cents);
    }
  });

  it('writes no parameter at either end of the track', () => {
    expect(minCentsAtIndex(0)).toBeUndefined();
    expect(maxCentsAtIndex(PRICE_TOP_INDEX)).toBeUndefined();
    expect(minIndexForCents(undefined)).toBe(0);
    expect(maxIndexForCents(undefined)).toBe(PRICE_TOP_INDEX);
  });

  it('shows a price between two stops without narrowing it: minimum down, maximum up', () => {
    // $123.45 sits between the $100 and $150 stops.
    expect(minIndexForCents(12_345)).toBe(PRICE_STOPS.indexOf(100));
    expect(maxIndexForCents(12_345)).toBe(PRICE_STOPS.indexOf(150));
    // A maximum past the last stop is shown at the top.
    expect(maxIndexForCents(900_000)).toBe(PRICE_TOP_INDEX);
  });

  it('never lets the thumbs cross or share a position', () => {
    expect(clampPriceRange(5, 5)).toEqual({ min: 5, max: 6 });
    expect(clampPriceRange(9, 3)).toEqual({ min: 9, max: 10 });
    expect(clampPriceRange(PRICE_TOP_INDEX, PRICE_TOP_INDEX)).toEqual({
      min: PRICE_TOP_INDEX - 1,
      max: PRICE_TOP_INDEX,
    });
    expect(clampPriceRange(-4, 99)).toEqual({ min: 0, max: PRICE_TOP_INDEX });
  });

  it('reads the top of the track as an open end', () => {
    expect(formatPriceStop(0)).toBe('$0');
    expect(formatPriceStop(PRICE_STOPS.indexOf(400))).toBe('$400');
    expect(formatPriceStop(PRICE_TOP_INDEX)).toBe('$2,500+');
  });

  it('describes an applied range for its chip', () => {
    expect(describePriceFilter(2_500, 40_000)).toBe('$25 – $400');
    expect(describePriceFilter(2_500, undefined)).toBe('$25+');
    expect(describePriceFilter(undefined, 40_000)).toBe('Up to $400');
  });

  it('scales bar heights to the busiest band and keeps small bands visible', () => {
    expect(histogramHeights([0, 0, 0])).toEqual([0, 0, 0]);
    const [busy, small, none] = histogramHeights([100, 1, 0]);
    expect(busy).toBe(1);
    expect(none).toBe(0);
    // One listing beside a hundred is a tenth of the height, not a hundredth.
    expect(small).toBeCloseTo(0.1);
  });
});

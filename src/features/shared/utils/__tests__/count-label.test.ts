import { describe, expect, it } from 'vitest';
import { centsToInputValue, countLabel, formatCount } from '../format';

describe('countLabel', () => {
  it('uses the singular for exactly one', () => {
    expect(countLabel(1, 'listing')).toBe('1 listing');
  });
  it('adds an s otherwise, zero included', () => {
    expect(countLabel(0, 'listing')).toBe('0 listings');
    expect(countLabel(4, 'sale')).toBe('4 sales');
  });
  it('takes an irregular plural', () => {
    expect(countLabel(2, 'watcher', 'people watching')).toBe('2 people watching');
  });
  it('separates thousands, as every other count on the site does', () => {
    expect(countLabel(1234, 'listing')).toBe('1,234 listings');
  });
});

describe('centsToInputValue', () => {
  it('writes cents as the dollars a price field holds', () => {
    expect(centsToInputValue(14000)).toBe('140.00');
    expect(centsToInputValue(2999)).toBe('29.99');
  });
  it('leaves the field empty for no price', () => {
    expect(centsToInputValue(0)).toBe('');
    expect(centsToInputValue(undefined)).toBe('');
    expect(centsToInputValue(null)).toBe('');
  });
});

describe('formatCount', () => {
  it('separates thousands the US way', () => {
    expect(formatCount(2858)).toBe('2,858');
    expect(formatCount(1234567)).toBe('1,234,567');
  });
  it('leaves small counts alone, zero included', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(210)).toBe('210');
  });
  it('writes a whole number for a missing or fractional count', () => {
    expect(formatCount(Number.NaN)).toBe('0');
    expect(formatCount(12.6)).toBe('13');
  });
});

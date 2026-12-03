import { describe, expect, it } from 'vitest';
import { countLabel } from '../format';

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
});

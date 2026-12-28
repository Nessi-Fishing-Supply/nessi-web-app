import { describe, it, expect } from 'vitest';
import { adviseTitle } from '../title-advice';

describe('adviseTitle', () => {
  it('says nothing about a title that names the item', () => {
    expect(
      adviseTitle({ title: 'Shimano Stradic FL 2500 Spinning Reel', category: 'reels' }),
    ).toBeNull();
    // Short is fine when it is specific: a model name is what a buyer searches for.
    expect(adviseTitle({ title: 'Sage X 590-4', category: 'rods' })).toBeNull();
  });

  it('says nothing until something is typed', () => {
    expect(adviseTitle({ title: '   ', category: 'rods' })).toBeNull();
  });

  it('asks for the brand and model when the title is only the kind of thing', () => {
    for (const title of ['Rod', 'fishing rod', 'Used rod for sale', 'Nice Spinning Rod']) {
      const advice = adviseTitle({ title, category: 'rods' });
      expect(advice?.message).toMatch(/brand and model/i);
      // Nothing was filled in, so there is nothing to build a title from.
      expect(advice?.suggestion).toBeNull();
    }
  });

  it('builds a title from the details the seller filled in', () => {
    const advice = adviseTitle({
      title: 'rod',
      category: 'rods',
      attributes: { rod_type: 'Casting', length_ft: 7, power: 'Medium Heavy' },
    });
    expect(advice?.suggestion).toBe('7 ft Medium Heavy Casting Rod');
  });

  it('keeps the words the seller typed and adds what is missing', () => {
    const advice = adviseTitle({
      title: 'shimano reel',
      category: 'reels',
      attributes: { reel_type: 'Spinning', size: '2500' },
    });
    expect(advice?.suggestion).toBe('Shimano 2500 Spinning Reel');
    expect(advice?.message).toMatch(/size and type/i);
  });

  it('does not repeat a detail the title already has', () => {
    const advice = adviseTitle({
      title: 'Daiwa 2500',
      category: 'reels',
      attributes: { reel_type: 'Spinning', size: '2500' },
    });
    expect(advice?.suggestion).toBe('Daiwa 2500 Spinning Reel');
  });

  it('still asks for the brand after its own suggestion is used', () => {
    const attributes = { reel_type: 'Spinning', size: '2500' };
    const first = adviseTitle({ title: 'reel', category: 'reels', attributes });
    expect(first?.suggestion).toBe('2500 Spinning Reel');
    const next = adviseTitle({ title: first?.suggestion ?? '', category: 'reels', attributes });
    expect(next?.message).toMatch(/brand and model/i);
    expect(next?.suggestion).toBeNull();
  });

  it('never suggests more than the title field holds', () => {
    const advice = adviseTitle({
      title: 'x'.repeat(70) + ' rod',
      category: 'rods',
      attributes: { rod_type: 'Casting', length_ft: 7, power: 'Medium Heavy' },
    });
    expect(advice?.suggestion?.length ?? 0).toBeLessThanOrEqual(80);
  });

  it('works for a category with no details of its own', () => {
    expect(adviseTitle({ title: 'stuff', category: 'other' })?.suggestion).toBeNull();
    expect(adviseTitle({ title: 'Frabill landing net', category: 'other' })).toBeNull();
  });
});

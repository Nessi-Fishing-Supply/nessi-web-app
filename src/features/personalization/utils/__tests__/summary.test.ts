import { describe, it, expect } from 'vitest';
import type { Preferences } from '@/features/personalization/types';
import { buildFacets, describeFeed, describePreferences } from '../summary';

const NONE: Preferences = { state: null, near: null, styles: [], categories: [], brands: [] };

describe('describePreferences', () => {
  it('reads the answers back in plain words', () => {
    expect(
      describePreferences({
        state: 'CO',
        near: null,
        styles: ['fly'],
        categories: [],
        brands: ['Orvis', 'Simms'],
      }),
    ).toBe('Fly Fishing · Colorado · Orvis, Simms');
  });

  it('leaves out what was skipped', () => {
    expect(describePreferences({ ...NONE, state: 'MN' })).toBe('Minnesota');
    // "Near" only when the visitor shared where they are, not for a state picked by hand.
    expect(
      describePreferences({
        ...NONE,
        state: 'TN',
        near: { lat: 36.2, lng: -86.8 },
        styles: ['bass'],
      }),
    ).toBe('Bass · Near Tennessee');
    expect(describePreferences({ ...NONE, categories: ['reels'] })).toBe('Reels');
  });

  it('keeps a long list to one line', () => {
    expect(
      describePreferences({
        ...NONE,
        styles: ['bass', 'fly', 'trout', 'ice'],
        brands: ['A', 'B', 'C'],
      }),
    ).toBe('Bass, Fly Fishing +2 · A, B +1');
  });
});

describe('describeFeed', () => {
  const preferences: Preferences = { ...NONE, state: 'CO', styles: ['fly'] };

  it('names the basis when every card is a real match', () => {
    expect(describeFeed(preferences, 10, 10)).toBe('Based on Fly Fishing · Colorado');
  });

  it('says so when popular listings fill the rows', () => {
    expect(describeFeed(preferences, 3, 10)).toBe(
      'Based on Fly Fishing · Colorado. 3 listings match right now, so the rest are popular picks.',
    );
    expect(describeFeed(preferences, 1, 10)).toContain('1 listing matches right now');
  });

  it('does not call it tailored when nothing matched', () => {
    expect(describeFeed(preferences, 0, 10)).toBe(
      'Nothing listed matches Fly Fishing · Colorado yet, so here is what is popular right now.',
    );
  });

  it('talks about place, not taste, when place is all the visitor gave', () => {
    const tennessee: Preferences = { ...NONE, state: 'TN', near: { lat: 36.2, lng: -86.8 } };
    expect(describeFeed(tennessee, 5, 5)).toBe('Gear near Tennessee');
    expect(describeFeed(tennessee, 2, 5)).toBe(
      'Gear near Tennessee. 2 listings match right now, so the rest are popular picks.',
    );
    expect(describeFeed(tennessee, 0, 5)).toBe(
      'Nothing is listed near Tennessee yet, so here is what is popular right now.',
    );
  });

  it('has a line for an empty marketplace', () => {
    expect(describeFeed(preferences, 0, 0)).toContain('Nothing is listed yet');
  });
});

describe('buildFacets', () => {
  const row = (brand: string | null, location_state: string | null, watcher_count = 0) => ({
    brand,
    location_state,
    watcher_count,
  });

  it('counts listings per state', () => {
    const { stateCounts } = buildFacets([
      row(null, 'CO'),
      row(null, 'co'),
      row(null, 'TX'),
      row(null, null),
    ]);
    expect(stateCounts).toEqual({ CO: 2, TX: 1 });
  });

  it('offers the brands with the most stock, most watched first on a tie, listed A to Z', () => {
    const { brands } = buildFacets(
      [
        row('Penn', 'FL', 1),
        row('Penn', 'FL', 1),
        row('Zebco', 'LA', 0),
        row('Shimano', 'TX', 45),
        row('Daiwa', 'AR', 31),
      ],
      3,
    );
    // Penn has two listings; Shimano and Daiwa out-watch Zebco for the last two places.
    expect(brands).toEqual(['Daiwa', 'Penn', 'Shimano']);
  });

  it('groups a brand across spellings and shows the commonest', () => {
    const { brands } = buildFacets([row('ORVIS', 'CO'), row('Orvis', 'CO'), row(' Orvis ', 'TN')]);
    expect(brands).toEqual(['Orvis']);
  });

  it('never offers a brand that is not a storable name', () => {
    const { brands } = buildFacets([
      row('<script>', 'CO'),
      row('a~b', 'CO'),
      row('', 'CO'),
      row(null, 'CO'),
    ]);
    expect(brands).toEqual([]);
  });
});

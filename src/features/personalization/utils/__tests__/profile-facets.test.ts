import { describe, it, expect } from 'vitest';
import { LISTING_ATTRIBUTES } from '@/features/listings/config/attributes';
import { FISHING_STYLES } from '@/features/personalization/config/fishing-styles';
import type { Preferences } from '@/features/personalization/types';
import { profileToFacets } from '../profile-facets';

const NONE: Preferences = { state: null, near: null, styles: [], categories: [], brands: [] };

/** Every select attribute in the sell flow's schema: key to its allowed values. */
const SCHEMA = new Map<string, Set<string>>();
for (const fields of Object.values(LISTING_ATTRIBUTES)) {
  for (const field of fields) {
    if (field.kind !== 'select') continue;
    const known = SCHEMA.get(field.key) ?? new Set<string>();
    field.options.forEach((option) => known.add(option));
    SCHEMA.set(field.key, known);
  }
}

describe('profileToFacets', () => {
  it('is empty, not broken, for a visitor with no profile', () => {
    expect(profileToFacets(null)).toEqual({
      state: null,
      categories: [],
      brands: [],
      attributes: {},
    });
  });

  it('passes what the visitor chose straight through', () => {
    expect(
      profileToFacets({ ...NONE, state: 'CO', categories: ['reels'], brands: ['Orvis', 'Simms'] }),
    ).toEqual({ state: 'CO', categories: ['reels'], brands: ['Orvis', 'Simms'], attributes: {} });
  });

  it('turns a fishing style into the listing attributes it means', () => {
    const facets = profileToFacets({ ...NONE, styles: ['fly'], categories: ['rods'] });
    expect(facets.attributes).toEqual({
      rod_type: ['Fly'],
      reel_type: ['Fly'],
      line_type: ['Fly line', 'Leader or tippet'],
    });
    // Fly fishing owns the flies category outright, so it joins the chosen ones.
    expect(facets.categories).toEqual(['rods', 'flies']);
  });

  it('merges styles that speak about the same attribute, without repeats', () => {
    const { attributes } = profileToFacets({ ...NONE, styles: ['bass', 'walleye'] });
    expect(attributes.lure_type).toEqual(expect.arrayContaining(['Jerkbait', 'Spoon']));
    expect(new Set(attributes.lure_type).size).toBe(attributes.lure_type.length);
    expect(attributes.reel_type).toEqual(['Baitcasting']);
  });

  it('never invents brands or keywords the visitor did not choose', () => {
    expect(profileToFacets({ ...NONE, styles: ['fly'] }).brands).toEqual([]);
  });

  it('only ever names attribute keys and values the sell flow’s schema has', () => {
    const everything = profileToFacets({
      ...NONE,
      styles: FISHING_STYLES.map((style) => style.id),
    });
    expect(Object.keys(everything.attributes).length).toBeGreaterThan(5);
    for (const [key, values] of Object.entries(everything.attributes)) {
      expect(SCHEMA.has(key), key).toBe(true);
      for (const value of values)
        expect(SCHEMA.get(key)?.has(value), `${key} = ${value}`).toBe(true);
    }
  });
});

import { describe, it, expect } from 'vitest';
import { FISHING_STYLES } from '@/features/personalization/config/fishing-styles';
import {
  MAX_BRANDS,
  MAX_BRAND_LENGTH,
  MAX_COOKIE_LENGTH,
  PICKER_CATEGORIES,
  cleanBrand,
  parsePreferencesCookie,
  prefillFromMember,
  sanitizePreferences,
  serializePreferences,
} from '../preferences';

const FLY_IN_COLORADO = {
  state: 'CO',
  near: null,
  styles: ['fly', 'trout'],
  categories: ['rods', 'reels'],
  brands: ['Orvis', 'G. Loomis'],
};

describe('sanitizePreferences', () => {
  it('keeps a well-formed answer as it is', () => {
    expect(sanitizePreferences(FLY_IN_COLORADO)).toEqual(FLY_IN_COLORADO);
  });

  it('treats every field as optional', () => {
    expect(sanitizePreferences({ styles: ['ice'] })).toEqual({
      state: null,
      near: null,
      styles: ['ice'],
      categories: [],
      brands: [],
    });
    expect(sanitizePreferences({ state: 'mn' })?.state).toBe('MN');
  });

  it('drops values that are not on an allowlist and keeps the rest', () => {
    expect(
      sanitizePreferences({
        state: 'ZZ',
        styles: ['fly', 'spearfishing', 42, null],
        categories: ['rods', 'other', 'boats'],
        brands: ['Orvis', '<script>alert(1)</script>', 'a~b', 'c*d', '', 7],
      }),
    ).toEqual({
      state: null,
      near: null,
      styles: ['fly'],
      categories: ['rods'],
      brands: ['Orvis'],
    });
  });

  it('puts styles and categories in the config order and removes duplicates', () => {
    const result = sanitizePreferences({
      styles: ['trout', 'bass', 'trout'],
      categories: ['reels', 'rods', 'reels'],
      brands: ['Orvis', 'orvis', ' Orvis '],
    });
    expect(result).toEqual({
      state: null,
      near: null,
      styles: ['bass', 'trout'],
      categories: ['rods', 'reels'],
      brands: ['Orvis'],
    });
  });

  it('caps brands at the limit', () => {
    const brands = Array.from({ length: 30 }, (_, index) => `Brand ${index}`);
    expect(sanitizePreferences({ brands })?.brands).toHaveLength(MAX_BRANDS);
  });

  it.each([
    ['null', null],
    ['a string', 'fly'],
    ['an array', ['fly']],
    ['a number', 3],
    ['a non-string state', { state: 5, styles: ['fly'] }],
    ['a list that is not a list', { styles: 'fly' }],
    ['an absurdly long list', { styles: Array.from({ length: 500 }, () => 'fly') }],
    ['nothing usable at all', { state: 'ZZ', styles: ['nope'], brands: ['~'] }],
    ['an empty answer', { state: null, styles: [], categories: [], brands: [] }],
  ])('returns null for %s', (_label, input) => {
    expect(sanitizePreferences(input)).toBeNull();
  });
});

describe('cleanBrand', () => {
  it('accepts the shapes real brand names take', () => {
    for (const brand of ['G. Loomis', "Lew's", 'Z-Man', '13 Fishing', 'St. Croix', 'H&H']) {
      expect(cleanBrand(brand)).toBe(brand);
    }
    expect(cleanBrand('  Old   Town ')).toBe('Old Town');
  });

  it('refuses anything that could break the cookie or is not a name', () => {
    expect(cleanBrand('a~b')).toBeNull();
    expect(cleanBrand('a*b')).toBeNull();
    expect(cleanBrand('a;b=c')).toBeNull();
    expect(cleanBrand('<b>')).toBeNull();
    expect(cleanBrand('.hidden')).toBeNull();
    expect(cleanBrand('x'.repeat(MAX_BRAND_LENGTH + 1))).toBeNull();
    expect(cleanBrand(null)).toBeNull();
  });
});

describe('the cookie value', () => {
  it('serializes to the documented compact form', () => {
    expect(serializePreferences(sanitizePreferences(FLY_IN_COLORADO)!)).toBe(
      '2~CO~~fly*trout~rods*reels~Orvis*G. Loomis',
    );
    expect(
      serializePreferences({ ...FLY_IN_COLORADO, near: { lat: 39.7, lng: -105 } } as never),
    ).toBe('2~CO~39.7_-105.0~fly*trout~rods*reels~Orvis*G. Loomis');
  });

  it('round-trips, including an answer with gaps', () => {
    const sparse = { state: null, near: null, styles: [], categories: ['lures'], brands: [] };
    expect(parsePreferencesCookie(serializePreferences(sparse as never))).toEqual(sparse);
    expect(
      parsePreferencesCookie(serializePreferences(sanitizePreferences(FLY_IN_COLORADO)!)),
    ).toEqual(FLY_IN_COLORADO);

    const located = sanitizePreferences({ near: { lat: 36.2, lng: -86.8 }, styles: ['bass'] })!;
    expect(parsePreferencesCookie(serializePreferences(located))).toEqual(located);
  });

  it('fits the size limit at its fullest', () => {
    const fullest = sanitizePreferences({
      state: 'AK',
      near: { lat: 61.2, lng: -149.9 },
      styles: FISHING_STYLES.map((style) => style.id),
      categories: [...PICKER_CATEGORIES],
      brands: Array.from({ length: MAX_BRANDS }, (_, index) =>
        `${index}`.padEnd(MAX_BRAND_LENGTH, 'M'),
      ),
    })!;
    const value = serializePreferences(fullest);
    expect(value.length).toBeLessThanOrEqual(MAX_COOKIE_LENGTH);
    expect(parsePreferencesCookie(value)).toEqual(fullest);
  });

  it.each([
    ['a missing cookie', undefined],
    ['an empty cookie', ''],
    ['a version-1 cookie, from before the position was added', '1~CO~fly~rods~Orvis'],
    ['a future version', '3~CO~~fly~rods~Orvis'],
    ['too few fields', '2~CO~~fly'],
    ['too many fields', '2~CO~~fly~rods~Orvis~extra'],
    ['JSON from some other cookie', '{"state":"CO"}'],
    ['an oversized value', `2~CO~~${'fly*'.repeat(400)}~~`],
    ['only unknown values', '2~ZZ~~nope~boats~'],
    ['all fields empty', '2~~~~~'],
    ['a position that is not two numbers', '2~CO~39.7~fly~~'],
    ['a position with more precision than we store', '2~CO~39.7392_-104.9903~fly~~'],
    ['a position that is not a number', '2~CO~north_west~fly~~'],
  ])('reads %s as no preferences', (_label, value) => {
    expect(parsePreferencesCookie(value)).toBeNull();
  });

  it('drops a tampered value and keeps the valid ones around it', () => {
    expect(parsePreferencesCookie('2~co~~fly*<img>~rods*DROP TABLE~Orvis*<script>')).toEqual({
      state: 'CO',
      near: null,
      styles: ['fly'],
      categories: ['rods'],
      brands: ['Orvis'],
    });
  });
});

describe('the rough position', () => {
  it('is only ever kept to one decimal place, whatever is sent', () => {
    expect(sanitizePreferences({ near: { lat: 36.16271, lng: -86.78161 } })).toEqual({
      state: 'TN',
      near: { lat: 36.2, lng: -86.8 },
      styles: [],
      categories: [],
      brands: [],
    });
  });

  it('works the state out from the position when none is given', () => {
    expect(sanitizePreferences({ near: { lat: 44.98, lng: -93.27 } })?.state).toBe('MN');
  });

  it('keeps a visitor’s own choice of state at a border', () => {
    // Jersey City rounds to a point across the Hudson; the visitor said New Jersey.
    const result = sanitizePreferences({ state: 'NJ', near: { lat: 40.72, lng: -74.04 } });
    expect(result).toMatchObject({ state: 'NJ', near: { lat: 40.7, lng: -74 } });
  });

  it('drops a position that cannot be in the chosen state, and keeps the state', () => {
    const result = sanitizePreferences({ state: 'CO', near: { lat: 36.2, lng: -86.8 } });
    expect(result).toMatchObject({ state: 'CO', near: null });
  });

  it.each([
    ['outside the country', { lat: 51.5, lng: -0.1 }],
    ['latitude out of range', { lat: 91, lng: -86.8 }],
    ['longitude out of range', { lat: 36.2, lng: -186.8 }],
    ['not numbers', { lat: '36.2', lng: '-86.8' }],
    ['not finite', { lat: Number.NaN, lng: -86.8 }],
    ['missing a half', { lat: 36.2 }],
  ])('ignores a position that is %s', (_label, near) => {
    expect(sanitizePreferences({ near, styles: ['bass'] })).toMatchObject({
      state: null,
      near: null,
      styles: ['bass'],
    });
    // On its own it is nothing to go on.
    expect(sanitizePreferences({ near })).toBeNull();
  });

  it('refuses a position that is not an object at all', () => {
    expect(sanitizePreferences({ near: '36.2,-86.8', styles: ['bass'] })).toBeNull();
  });

  it('reads a cookie whose position is out of range as having no position', () => {
    expect(parsePreferencesCookie('2~CO~95.0_-105.0~fly~~')).toMatchObject({
      state: 'CO',
      near: null,
    });
  });
});

describe('prefillFromMember', () => {
  it('maps onboarding answers onto style ids', () => {
    expect(
      prefillFromMember({
        home_state: 'TN',
        primary_species: ['bass', 'muskie', 'pike', 'carp'],
        primary_technique: ['fly', 'spinning', 'surf'],
      }),
    ).toEqual({
      state: 'TN',
      near: null,
      styles: ['bass', 'fly', 'musky', 'inshore'],
      categories: [],
      brands: [],
    });
  });

  it('is null for a member who answered nothing', () => {
    expect(
      prefillFromMember({ home_state: null, primary_species: [], primary_technique: [] }),
    ).toBeNull();
    expect(prefillFromMember({})).toBeNull();
  });
});

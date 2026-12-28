import { describe, it, expect } from 'vitest';
import { LISTING_ATTRIBUTES, getCategoryAttributes } from '../attributes';
import {
  ALL_FACET_PARAMS,
  BRAND_FACET,
  CATEGORY_FACETS,
  NOT_FACETED,
  SHARED_FACETS,
  cleanFacetText,
  facetOptionSlug,
  getCategoryFacets,
  getFacetChoices,
  type RangeFacet,
} from '../facets';
import type { ListingCategory } from '@/features/listings/types/listing';
import { FISHING_STYLES } from '@/features/personalization/config/fishing-styles';

const categories = Object.keys(LISTING_ATTRIBUTES) as ListingCategory[];
const every = categories.flatMap((category) =>
  CATEGORY_FACETS[category].map((facet) => ({ category, facet })),
);
const named = ({ category, facet }: (typeof every)[number]) => `${category}.${facet.param}`;

describe('facet definitions stay inside the attribute schema', () => {
  it('defines facets for every category, with Brand in each', () => {
    expect(Object.keys(CATEGORY_FACETS).sort()).toEqual([...categories].sort());
    for (const category of categories) {
      expect(CATEGORY_FACETS[category], category).toContain(BRAND_FACET);
    }
  });

  it('reads only attributes the category has, under their own key and label', () => {
    for (const entry of every) {
      const { category, facet } = entry;
      if (!facet.attribute) {
        expect(facet).toBe(BRAND_FACET);
        continue;
      }
      const field = getCategoryAttributes(category).find((f) => f.key === facet.attribute);
      expect(field, named(entry)).toBeDefined();
      expect(facet.param, named(entry)).toBe(facet.attribute);
      expect(facet.label, named(entry)).toBe(field!.label);
    }
  });

  it('gives each kind of facet the kind of attribute it needs', () => {
    for (const entry of every) {
      const { category, facet } = entry;
      if (!facet.attribute) continue;
      const field = getCategoryAttributes(category).find((f) => f.key === facet.attribute)!;

      if (facet.kind === 'boolean') {
        expect(field.kind === 'select' && [...field.options], named(entry)).toEqual(['Yes', 'No']);
      } else if (facet.kind === 'options' && facet.source === 'schema') {
        expect(field.kind, named(entry)).toBe('select');
      } else if (facet.kind === 'options') {
        // Free text, or a number listed by its values (a model year).
        expect(['text', 'number'], named(entry)).toContain(field.kind);
      } else {
        const numeric = facet.buckets.every((bucket) => bucket.match === undefined);
        expect(field.kind, named(entry)).toBe(numeric ? 'number' : 'text');
      }
    }
  });

  it('offers exactly the schema options for a select, each under a distinct slug', () => {
    for (const entry of every) {
      const { category, facet } = entry;
      if (facet.kind !== 'options' || facet.source !== 'schema') continue;
      const field = getCategoryAttributes(category).find((f) => f.key === facet.attribute)!;
      const choices = getFacetChoices(category, facet);
      expect(
        choices.map((choice) => choice.stored),
        named(entry),
      ).toEqual(field.kind === 'select' ? [...field.options] : []);
      expect(new Set(choices.map((choice) => choice.value)).size, named(entry)).toBe(
        choices.length,
      );
      for (const choice of choices) expect(choice.value).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('cuts a number into bands that cover its whole range with no gap and no overlap', () => {
    const ranges = every.filter(
      (entry): entry is { category: ListingCategory; facet: RangeFacet } =>
        entry.facet.kind === 'range' && entry.facet.buckets.every((b) => b.match === undefined),
    );
    expect(ranges.length).toBeGreaterThan(10);

    for (const entry of ranges) {
      const { category, facet } = entry;
      const field = getCategoryAttributes(category).find((f) => f.key === facet.attribute)!;
      if (field.kind !== 'number') throw new Error(`${named(entry)} is not a number`);

      expect(facet.buckets[0].min, named(entry)).toBeUndefined();
      expect(facet.buckets.at(-1)!.max, named(entry)).toBeUndefined();
      facet.buckets.slice(1).forEach((bucket, index) => {
        expect(bucket.min, `${named(entry)} ${bucket.id}`).toBe(facet.buckets[index].max);
      });
      for (const bucket of facet.buckets) {
        for (const edge of [bucket.min, bucket.max]) {
          if (edge === undefined) continue;
          expect(edge, `${named(entry)} ${bucket.id}`).toBeGreaterThan(field.min);
          expect(edge, `${named(entry)} ${bucket.id}`).toBeLessThanOrEqual(field.max);
        }
      }
      expect(new Set(facet.buckets.map((b) => b.id)).size, named(entry)).toBe(facet.buckets.length);
    }
  });

  it('bands gear ratio by its leading number, each ratio in exactly one band', () => {
    const gearRatio = CATEGORY_FACETS.reels.find((facet) => facet.param === 'gear_ratio');
    if (gearRatio?.kind !== 'range') throw new Error('gear ratio is not banded');
    const bandOf = (value: string) =>
      gearRatio.buckets.filter((b) => new RegExp(b.match!).test(value)).map((b) => b.id);

    expect(bandOf('3.1:1')).toEqual(['under-6']);
    expect(bandOf('5.3:1')).toEqual(['under-6']);
    expect(bandOf('6.2:1')).toEqual(['6-7']);
    expect(bandOf('6')).toEqual(['6-7']);
    expect(bandOf('7.4:1')).toEqual(['7-8']);
    expect(bandOf('8.1:1')).toEqual(['8-plus']);
    expect(bandOf('10.1:1')).toEqual(['8-plus']);
    // "71:1" is not a 7.
    expect(bandOf('71:1')).toEqual(['8-plus']);
    expect(bandOf('fast')).toEqual([]);
  });

  it('uses each param once per category', () => {
    for (const category of categories) {
      const params = CATEGORY_FACETS[category].map((facet) => facet.param);
      expect(new Set(params).size, category).toBe(params.length);
    }
  });

  it('accounts for every schema attribute: offered as a facet, or left out for a stated reason', () => {
    for (const category of categories) {
      const offered = CATEGORY_FACETS[category].map((facet) => facet.attribute);
      const skipped = Object.keys(NOT_FACETED[category] ?? {});
      for (const field of LISTING_ATTRIBUTES[category]) {
        expect(
          offered.includes(field.key) || skipped.includes(field.key),
          `${category}.${field.key} is neither a facet nor in NOT_FACETED`,
        ).toBe(true);
      }
      for (const key of skipped) expect(offered, `${category}.${key}`).not.toContain(key);
    }
  });

  it('keeps facet params clear of the params the results URL already uses', () => {
    const reserved = [
      'q',
      'exact',
      'sort',
      'page',
      'limit',
      'category',
      'condition',
      'price_min',
      'price_max',
      'location_state',
      'free_shipping',
      'species',
      'listing_type',
      'login',
      'register',
      'returnTo',
    ];
    for (const param of reserved) expect(ALL_FACET_PARAMS.has(param), param).toBe(false);
  });

  it('shows only the shared facets when no single category is in view', () => {
    expect(getCategoryFacets(null)).toBe(SHARED_FACETS);
    expect(getCategoryFacets('reels')).toBe(CATEGORY_FACETS.reels);
    expect(SHARED_FACETS).toEqual([BRAND_FACET]);
  });
});

describe('the visitor profile speaks the same vocabulary', () => {
  // The "Just for you" picker's styles name listing attributes, which the "For you" order ranks
  // by. The filters must be able to say the same thing: every one lands on a real option of a
  // real facet.
  it('finds a facet option for every attribute a fishing style names', () => {
    for (const style of FISHING_STYLES) {
      for (const [key, values] of Object.entries(style.attributes ?? {})) {
        const home = every.find(
          ({ facet }) =>
            facet.attribute === key && facet.kind === 'options' && facet.source === 'schema',
        );
        expect(home, `${style.id}: no facet reads "${key}"`).toBeDefined();
        const stored = getFacetChoices(home!.category, home!.facet).map((choice) => choice.stored);
        for (const value of values) {
          expect(stored, `${style.id}: ${key} has no option "${value}"`).toContain(value);
        }
      }
    }
  });
});

describe('facetOptionSlug', () => {
  it.each([
    ["Men's", 'mens'],
    ['Tackle box or bag', 'tackle-box-or-bag'],
    ['Medium Heavy', 'medium-heavy'],
    ['Forward-facing sonar', 'forward-facing-sonar'],
  ])('%s is %s', (option, slug) => {
    expect(facetOptionSlug(option)).toBe(slug);
  });
});

describe('cleanFacetText', () => {
  it.each(['Shimano', 'G. Loomis', "Lew's", '13 Fishing', '4/5 wt', '#16', '7.1:1', 'Z-Man'])(
    'keeps %s',
    (value) => {
      expect(cleanFacetText(value)).toBe(value);
    },
  );

  it('trims, and words a number as text', () => {
    expect(cleanFacetText('  Penn ')).toBe('Penn');
    expect(cleanFacetText(2021)).toBe('2021');
  });

  it.each([
    ['a comma, which separates values', 'Gray, black'],
    ['a LIKE wildcard', '100%'],
    ['a single-character wildcard', 'a_b'],
    ['the query syntax’s wildcard', 'Pen*'],
    ['a quote', 'Penn"'],
    ['a backslash', 'Penn\\'],
    ['parentheses', 'Penn (USA)'],
    ['nothing', '   '],
    ['41 characters', 'x'.repeat(41)],
  ])('refuses %s', (_why, value) => {
    expect(cleanFacetText(value)).toBeNull();
  });

  it('refuses anything that is not text', () => {
    expect(cleanFacetText(null)).toBeNull();
    expect(cleanFacetText({ toString: () => 'Penn' })).toBeNull();
  });
});

import { describe, it, expect } from 'vitest';
import { parseFacetParams } from '../facet-params';
import { applyFacetFilters, readRequestFacets } from '../facet-query';
import type { ListingCategory } from '@/features/listings/types/listing';

/** Records the filter calls a query receives, as PostgREST would be asked for them. */
function recorder() {
  const calls: [string, ...unknown[]][] = [];
  const query = {
    eq: (...args: unknown[]) => (calls.push(['eq', ...args]), query),
    in: (...args: unknown[]) => (calls.push(['in', ...args]), query),
    or: (...args: unknown[]) => (calls.push(['or', ...args]), query),
  };
  return { query, calls };
}

function filtersFor(category: ListingCategory | null, url: string) {
  const { query, calls } = recorder();
  applyFacetFilters(query, category, parseFacetParams(new URLSearchParams(url), category));
  return calls;
}

describe('applyFacetFilters', () => {
  it('asks for nothing when no attribute filter is on', () => {
    expect(filtersFor('reels', 'condition=good')).toEqual([]);
  });

  it('compares a select against the schema’s own strings, never the URL’s', () => {
    expect(filtersFor('reels', 'reel_type=spinning,baitcasting')).toEqual([
      ['in', 'attributes->>reel_type', ['Spinning', 'Baitcasting']],
    ]);
    expect(filtersFor('apparel', 'fit=mens')).toEqual([['in', 'attributes->>fit', ["Men's"]]]);
  });

  it('compares a number as a number, one band or several', () => {
    expect(filtersFor('rods', 'length_ft=6-7')).toEqual([
      ['or', 'and(attributes->length_ft.gte.6,attributes->length_ft.lt.7)'],
    ]);
    expect(filtersFor('rods', 'length_ft=under-6,10-plus')).toEqual([
      // The lowest band starts at the schema's minimum, so only a real number is in it.
      [
        'or',
        'and(attributes->length_ft.gte.1,attributes->length_ft.lt.6),attributes->length_ft.gte.10',
      ],
    ]);
  });

  it('bands gear ratio, which is text, by pattern', () => {
    expect(filtersFor('reels', 'gear_ratio=7-8')).toEqual([
      ['or', 'attributes->>gear_ratio.match."^7([^0-9]|$)"'],
    ]);
  });

  it('matches free text whole and without case, quoted', () => {
    expect(filtersFor('reels', 'brand=G. Loomis,penn&size=4/5 wt')).toEqual([
      ['or', 'brand.ilike."G. Loomis",brand.ilike."penn"'],
      ['or', 'attributes->>size.ilike."4/5 wt"'],
    ]);
  });

  it('reads a switch as the stored Yes', () => {
    expect(filtersFor('watercraft', 'trailer_included=yes')).toEqual([
      ['eq', 'attributes->>trailer_included', 'Yes'],
    ]);
  });

  it('ANDs facets: one filter call each', () => {
    expect(filtersFor('reels', 'reel_type=fly&brand=Orvis&hand=left-hand')).toHaveLength(3);
  });

  it('applies only Brand when no single category is in view', () => {
    expect(filtersFor(null, 'brand=Penn&reel_type=spinning')).toEqual([
      ['or', 'brand.ilike."Penn"'],
    ]);
  });
});

describe('readRequestFacets', () => {
  it('reads the facets against the one category the request names', () => {
    expect(readRequestFacets(new URLSearchParams('category=reels&reel_type=fly'))).toEqual({
      category: 'reels',
      selections: { reel_type: ['fly'] },
    });
  });

  it('reads only the shared ones for none or several categories', () => {
    expect(
      readRequestFacets(new URLSearchParams('category=reels,rods&reel_type=fly&brand=Penn')),
    ).toEqual({ category: null, selections: { brand: ['Penn'] } });
    expect(readRequestFacets(new URLSearchParams('reel_type=fly'))).toEqual({
      category: null,
      selections: undefined,
    });
  });
});

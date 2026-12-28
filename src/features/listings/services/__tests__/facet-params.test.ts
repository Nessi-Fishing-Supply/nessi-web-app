import { describe, it, expect } from 'vitest';
import {
  countFacetSelections,
  parseFacetParams,
  pruneFacetParams,
  soleCategory,
} from '../facet-params';
import {
  readSearchFilters,
  resultsQueryFilters,
  searchFiltersToParams,
  searchListingsKey,
  toUrlSearchParams,
} from '../search-params';

const parse = (query: string, category: Parameters<typeof parseFacetParams>[1]) =>
  parseFacetParams(new URLSearchParams(query), category);

describe('attribute filters in the URL', () => {
  it('reads one param per facet, values split on commas', () => {
    expect(
      parse('reel_type=spinning,baitcasting&gear_ratio=7-8&brand=Shimano,Penn', 'reels'),
    ).toEqual({
      reel_type: ['spinning', 'baitcasting'],
      brand: ['Shimano', 'Penn'],
      gear_ratio: ['7-8'],
    });
  });

  it('reads them in the category’s own order, whatever order the URL has', () => {
    const one = parse('brand=Penn&reel_type=fly', 'reels');
    const other = parse('reel_type=fly&brand=Penn', 'reels');
    expect(Object.keys(one!)).toEqual(['reel_type', 'brand']);
    expect(JSON.stringify(one)).toBe(JSON.stringify(other));
  });

  it('drops an option, a band or a switch value the facet does not have', () => {
    expect(parse('reel_type=spinning,bogus&gear_ratio=fast&hand=LEFT', 'reels')).toEqual({
      reel_type: ['spinning'],
    });
    expect(parse('trailer_included=no', 'watercraft')).toBeUndefined();
    expect(parse('trailer_included=yes', 'watercraft')).toEqual({ trailer_included: ['yes'] });
  });

  it('drops a param the category does not define', () => {
    // A rod's power on the reels page; an unknown key anywhere.
    expect(parse('power=medium&drop_table=1', 'reels')).toBeUndefined();
  });

  it('reads the same param against the category in view', () => {
    expect(parse('length_ft=6-7', 'rods')).toEqual({ length_ft: ['6-7'] });
    // Boats are cut at 10, 12 and 16 ft: there is no 6 to 7.
    expect(parse('length_ft=6-7', 'watercraft')).toBeUndefined();
    expect(parse('length_ft=10-12', 'watercraft')).toEqual({ length_ft: ['10-12'] });
  });

  it('keeps only Brand when no single category is in view', () => {
    expect(parse('brand=Penn&reel_type=spinning&length_ft=6-7', null)).toEqual({
      brand: ['Penn'],
    });
  });

  it('never passes on free text that could change the query', () => {
    expect(parse('brand=Penn,100%25,a_b,Pen*,"x",Sh(i)mano', 'reels')).toEqual({
      brand: ['Penn'],
    });
    expect(parse('size=2500,4/5 wt', 'reels')).toEqual({ size: ['2500', '4/5 wt'] });
  });

  it('treats a brand as one choice however it is capitalized, and caps the list', () => {
    expect(parse('brand=Penn,penn,PENN', 'reels')).toEqual({ brand: ['Penn'] });
    const many = Array.from({ length: 30 }, (_, i) => `Brand ${i}`).join(',');
    expect(parse(`brand=${many}`, 'reels')!.brand).toHaveLength(20);
  });

  it('counts one filter per chosen value', () => {
    expect(countFacetSelections(parse('reel_type=spinning,fly&brand=Penn', 'reels'))).toBe(3);
    expect(countFacetSelections(undefined)).toBe(0);
  });
});

describe('soleCategory', () => {
  it('is the category only when there is exactly one, and it is a real one', () => {
    expect(soleCategory(['rods'])).toBe('rods');
    expect(soleCategory(['rods', 'reels'])).toBeNull();
    expect(soleCategory(['boats'])).toBeNull();
    expect(soleCategory([])).toBeNull();
    expect(soleCategory(undefined)).toBeNull();
  });
});

describe('pruneFacetParams', () => {
  const prune = (query: string, pageCategory?: Parameters<typeof pruneFacetParams>[1]) => {
    const params = new URLSearchParams(query);
    pruneFacetParams(params, pageCategory);
    return params.toString();
  };

  it('takes a category’s filters away with the category, and keeps Brand', () => {
    expect(prune('length_ft=6-7&power=medium&brand=Penn')).toBe('brand=Penn');
    expect(prune('category=rods%2Creels&length_ft=6-7&brand=Penn')).toBe(
      'category=rods%2Creels&brand=Penn',
    );
  });

  it('leaves them alone while the one category stands', () => {
    expect(prune('category=rods&length_ft=6-7&power=medium')).toBe(
      'category=rods&length_ft=6-7&power=medium',
    );
    expect(prune('reel_type=fly', 'reels')).toBe('reel_type=fly');
  });

  it('touches nothing that is not a facet param', () => {
    expect(prune('q=reel&exact=true&sort=near&condition=good&utm_source=x')).toBe(
      'q=reel&exact=true&sort=near&condition=good&utm_source=x',
    );
  });
});

describe('the round trip the server page and the browser both make', () => {
  it('carries attribute filters from the page URL to the search request and back', () => {
    const pageUrl = toUrlSearchParams({ reel_type: 'spinning,fly', brand: 'Penn', sort: 'near' });
    const requested = resultsQueryFilters(
      readSearchFilters(pageUrl, ['category'], 'reels'),
      'reels',
    );
    expect(requested).toEqual({
      sort: 'near',
      facets: { reel_type: ['spinning', 'fly'], brand: ['Penn'] },
      category: ['reels'],
    });

    // The request names the category, so the route reads the same facets with no page to ask.
    const request = searchFiltersToParams(requested);
    expect(request.toString()).toBe('category=reels&reel_type=spinning%2Cfly&brand=Penn&sort=near');
    expect(readSearchFilters(request).facets).toEqual(requested.facets);
  });

  it('gives the server and the browser the same cache key for the same URL', () => {
    const fromServer = resultsQueryFilters(
      readSearchFilters(toUrlSearchParams({ category: 'rods', brand: 'TFO', rod_type: 'fly' })),
    );
    const fromBrowser = resultsQueryFilters(
      readSearchFilters(new URLSearchParams('category=rods&brand=TFO&rod_type=fly')),
    );
    expect(JSON.stringify(searchListingsKey(fromServer))).toBe(
      JSON.stringify(searchListingsKey(fromBrowser)),
    );
    expect(fromServer.facets).toEqual({ rod_type: ['fly'], brand: ['TFO'] });
  });

  it('gives a filtered view its own cache entry', () => {
    const plain = searchListingsKey(resultsQueryFilters(readSearchFilters(new URLSearchParams())));
    const filtered = searchListingsKey(
      resultsQueryFilters(readSearchFilters(new URLSearchParams('brand=Penn'))),
    );
    expect(filtered).not.toEqual(plain);
  });

  it('adds nothing to an unfiltered view’s filters', () => {
    expect(readSearchFilters(new URLSearchParams('q=reel'))).toEqual({ q: 'reel' });
  });
});

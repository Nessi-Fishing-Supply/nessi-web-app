import { describe, it, expect } from 'vitest';
import {
  parseSearchFilters,
  readSearchFilters,
  resultsQueryFilters,
  searchFiltersToParams,
  searchListingsKey,
  toUrlSearchParams,
} from '../search-params';

describe('the exact param ("Search Instead for …")', () => {
  it('is read from the URL only when it is exactly true', () => {
    expect(parseSearchFilters(new URLSearchParams('q=reell&exact=true')).exact).toBe(true);
    expect(parseSearchFilters(new URLSearchParams('q=reell')).exact).toBeUndefined();
    expect(parseSearchFilters(new URLSearchParams('q=reell&exact=false')).exact).toBeUndefined();
    expect(parseSearchFilters(new URLSearchParams('q=reell&exact=1')).exact).toBeUndefined();
  });

  it('reaches the search request', () => {
    const params = searchFiltersToParams({ q: 'reell', exact: true });
    expect(params.get('q')).toBe('reell');
    expect(params.get('exact')).toBe('true');
  });

  it('is left out of the request when it is not set', () => {
    expect(searchFiltersToParams({ q: 'reell' }).has('exact')).toBe(false);
  });

  it('survives the round trip the server page and the browser both make', () => {
    const fromUrl = readSearchFilters(toUrlSearchParams({ q: 'reell', exact: 'true' }));
    const requested = resultsQueryFilters(fromUrl);
    expect(requested).toEqual({ q: 'reell', exact: true, sort: 'relevance' });
    expect(searchFiltersToParams(requested).toString()).toBe('q=reell&sort=relevance&exact=true');
  });

  it('gives an exact search its own cache entry, so it never shows the corrected results', () => {
    const corrected = searchListingsKey(resultsQueryFilters({ q: 'reell' }));
    const exact = searchListingsKey(resultsQueryFilters({ q: 'reell', exact: true }));
    expect(exact).not.toEqual(corrected);
  });
});

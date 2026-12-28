import { get } from '@/libs/fetch';
import type { SearchFilters } from '../types/search';
import type { FacetCounts } from './facet-counts-server';
import { searchFiltersToParams } from './search-params';

/** Everything the counts depend on: every filter, and nothing about order or paging. */
export type FacetCountsScope = Omit<SearchFilters, 'sort' | 'page' | 'limit' | 'exact'>;

/** A results request, cut down to what its facet counts depend on. */
export function facetCountsScope(filters: SearchFilters): FacetCountsScope {
  const scope: FacetCountsScope = { ...filters };
  for (const key of ['sort', 'page', 'limit', 'exact'] as const) {
    delete (scope as SearchFilters)[key];
  }
  return scope;
}

export const getFacetCounts = async (scope: FacetCountsScope): Promise<FacetCounts> => {
  const query = searchFiltersToParams(scope).toString();
  return get<FacetCounts>(`/api/listings/facets${query ? `?${query}` : ''}`);
};

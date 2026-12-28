import { get } from '@/libs/fetch';
import type { SearchFilters } from '../types/search';
import type { PriceHistogram } from './price-histogram-server';
import { searchFiltersToParams } from './search-params';

/** The filters a price histogram depends on: everything that narrows the results except price. */
export type PriceHistogramScope = Pick<
  SearchFilters,
  'q' | 'category' | 'condition' | 'location_state' | 'free_shipping' | 'facets'
>;

/** A results request, cut down to what its price histogram depends on. */
export function priceHistogramScope(filters: SearchFilters): PriceHistogramScope {
  const scope: PriceHistogramScope = {};
  if (filters.q) scope.q = filters.q;
  if (filters.category?.length) scope.category = filters.category;
  if (filters.condition?.length) scope.condition = filters.condition;
  if (filters.location_state) scope.location_state = filters.location_state;
  if (filters.free_shipping) scope.free_shipping = true;
  if (filters.facets) scope.facets = filters.facets;
  return scope;
}

export const getPriceHistogram = async (scope: PriceHistogramScope): Promise<PriceHistogram> => {
  const query = searchFiltersToParams(scope).toString();
  return get<PriceHistogram>(`/api/listings/price-histogram${query ? `?${query}` : ''}`);
};

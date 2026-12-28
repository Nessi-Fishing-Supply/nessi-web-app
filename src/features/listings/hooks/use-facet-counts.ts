import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { facetCountsScope, getFacetCounts } from '../services/facet-counts';
import type { SearchFilters } from '../types/search';

/**
 * How many listings each filter option would show, for the results `filters` describes (each
 * group counted with its own choices ignored). Asked for only once someone is headed for the
 * filters (`enabled`), not on every results page. The last counts stay up while the next ones
 * load, so the options re-count in place instead of blinking out on every change.
 */
export function useFacetCounts(filters: SearchFilters, enabled: boolean) {
  const scope = facetCountsScope(filters);

  return useQuery({
    queryKey: ['listings', 'facets', scope] as const,
    queryFn: () => getFacetCounts(scope),
    enabled,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

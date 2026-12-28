import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { searchListings, trackSearchSuggestion } from '../services/search';
import { searchListingsKey } from '../services/search-params';
import type { SearchFilters, SearchResultsPage } from '../types/search';

export function useSearchListingsInfinite(filters: SearchFilters) {
  return useInfiniteQuery<SearchResultsPage>({
    queryKey: searchListingsKey(filters),
    queryFn: ({ pageParam }) =>
      searchListings({
        ...filters,
        page: pageParam as number,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      const fetched = lastPage.page * lastPage.limit;
      return fetched < lastPage.total ? lastPage.page + 1 : undefined;
    },
  });
}

/**
 * Marks every cached page of results stale. For the one thing a results key does not carry: the
 * viewer's location, which decides the order of a "Near me" page and changes when they share it.
 */
export function useRefreshSearchResults() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['listings', 'search'] });
}

export function useTrackSearchSuggestion() {
  return useMutation({
    mutationFn: (term: string) => trackSearchSuggestion(term),
  });
}

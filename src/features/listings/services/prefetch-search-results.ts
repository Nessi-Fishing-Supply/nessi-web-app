import 'server-only';
import type { QueryClient } from '@tanstack/react-query';
import { createClient } from '@/libs/supabase/server';
import type { ListingCategory } from '@/features/listings/types/listing';
import {
  readSearchFilters,
  resultsQueryFilters,
  searchFiltersToParams,
  searchListingsKey,
  toUrlSearchParams,
} from './search-params';
import { searchListingsServer } from './search-server';

type SearchParamsRecord = Record<string, string | string[] | undefined>;

/**
 * Puts the first page of a results grid into `queryClient`, under the key `FilteredResults`
 * computes from the same URL, so `/search` and `/category/[slug]` ship their result count and
 * cards in the HTML and the browser does not ask for them again on mount.
 *
 * Only page one: Load more still goes through `/api/listings/search`. A failure is swallowed by
 * `prefetchInfiniteQuery` and left out of the dehydrated state, so the grid falls back to fetching
 * in the browser exactly as it did before this existed.
 */
export async function prefetchSearchResults(
  queryClient: QueryClient,
  searchParams: SearchParamsRecord,
  category?: ListingCategory,
): Promise<void> {
  const filters = resultsQueryFilters(
    readSearchFilters(toUrlSearchParams(searchParams), category ? ['category'] : []),
    category,
  );
  const supabase = await createClient();

  await queryClient.prefetchInfiniteQuery({
    queryKey: searchListingsKey(filters),
    queryFn: ({ pageParam }) =>
      searchListingsServer(supabase, searchFiltersToParams({ ...filters, page: pageParam })),
    initialPageParam: 1,
  });
}

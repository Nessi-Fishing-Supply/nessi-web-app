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
import {
  getViewerLocation,
  getViewerPreferences,
} from '@/features/personalization/services/viewer-preferences';
import { isRankable } from '@/features/personalization/utils/rank-listings';

type SearchParamsRecord = Record<string, string | string[] | undefined>;

/**
 * Puts the first page of a results grid into `queryClient`, under the key `FilteredResults`
 * computes from the same URL, so `/search` and `/category/[slug]` ship their result count and
 * cards in the HTML and the browser does not ask for them again on mount.
 *
 * Only page one: Load more still goes through `/api/listings/search`. A failure is swallowed by
 * `prefetchInfiniteQuery` and left out of the dehydrated state, so the grid falls back to fetching
 * in the browser exactly as it did before this existed.
 *
 * `sort=near` is ordered from the viewer's stored location, read here from their preference
 * cookie exactly as the search route reads it. The query client is this request's own, so the
 * viewer's order is never shared; the cache key carries no location.
 *
 * "For you" is the same: the default order for a visitor with picks (and `sort=for_you`), ranked
 * from the picks in their preference cookie. The browser computes the same key because the page
 * hands `FilteredResults` a `profile` exactly when `isRankable` says there is one.
 */
export async function prefetchSearchResults(
  queryClient: QueryClient,
  searchParams: SearchParamsRecord,
  category?: ListingCategory,
): Promise<void> {
  const preferences = await getViewerPreferences();
  const filters = resultsQueryFilters(
    readSearchFilters(toUrlSearchParams(searchParams), category ? ['category'] : [], category),
    category,
    { forYou: isRankable(preferences) },
  );
  const supabase = await createClient();
  const viewer = filters.sort === 'near' ? await getViewerLocation() : null;

  await queryClient.prefetchInfiniteQuery({
    queryKey: searchListingsKey(filters),
    queryFn: ({ pageParam }) =>
      searchListingsServer(supabase, searchFiltersToParams({ ...filters, page: pageParam }), {
        viewer,
        preferences: filters.sort === 'for_you' ? preferences : null,
      }),
    initialPageParam: 1,
  });
}

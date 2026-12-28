import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import CategoryTiles from '@/features/editorial/components/category-tiles';
import { getCategoriesWithStock } from '@/features/editorial/services/editorial';
import BrowseSearch from '@/features/listings/components/browse-search';
import { ALL_FACET_PARAMS } from '@/features/listings/config/facets';
import { getBrowseViewer } from '@/features/listings/services/browse-viewer';
import { prefetchSearchResults } from '@/features/listings/services/prefetch-search-results';
import BrowseShopsLink from '@/features/shops/components/shop-directory/browse-shops-link';
import { makeServerQueryClient } from '@/libs/query-client-server';

type SearchParams = Record<string, string | string[] | undefined>;

interface SearchPageProps {
  searchParams: Promise<SearchParams>;
}

/** Filter params that turn the Browse landing into a results page even without `q`. */
const FILTER_KEYS = [
  'category',
  'condition',
  'price_min',
  'price_max',
  'location_state',
  'free_shipping',
  'species',
  'listing_type',
] as const;

function readQuery(params: SearchParams): string {
  return typeof params.q === 'string' ? params.q.trim() : '';
}

/** An attribute filter (`brand=`, `reel_type=`) makes it a filtered view too. */
function hasFilterParams(params: SearchParams): boolean {
  return (
    FILTER_KEYS.some((key) => params[key] !== undefined) ||
    [...ALL_FACET_PARAMS].some((key) => params[key] !== undefined)
  );
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const params = await searchParams;
  const q = readQuery(params);
  const hasFilters = hasFilterParams(params);

  const title = q
    ? `Search Results for "${q}"`
    : hasFilters
      ? 'Search Fishing Gear'
      : 'Browse Fishing Gear';

  return {
    title,
    description: q ? `Find ${q} fishing gear on Nessi` : 'Search for fishing gear on Nessi',
    // Only the bare Browse page is worth indexing. A query or filter view is one of endless
    // near-duplicates of it, so those are followed but kept out of the index.
    ...((q || hasFilters) && { robots: { index: false, follow: true } }),
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams;
  const q = readQuery(params);

  // A single character can never match (autocomplete and full-text search need >= 2):
  // drop it rather than run a query that cannot return anything.
  if (q.length === 1) {
    redirect('/search');
  }

  /**
   * One component for both states, and that is the whole point of this route now.
   *
   * It used to branch here — `BrowseLanding` with no query, `SearchResults` with one — so the same
   * URL rendered two entirely different pages and searching read as a navigation. The server part
   * still earns its place: `generateMetadata`, the `robots` directive on filtered views, and the
   * single-character redirect above all belong here rather than in the client. So do the category
   * tiles: they read which categories have stock, which is server work, and pass in as a slot.
   */
  // The first page of results is rendered here, not fetched by the browser after hydration: the
  // count and the cards are in the HTML, and the first card's photo is discoverable by the
  // preload scanner (audit P-1: phone LCP 6.96 s was HTML → JS → hydrate → fetch → render).
  // `FilteredResults` finds it in the query cache under the key it computes from the same URL.
  const queryClient = makeServerQueryClient();
  // Every category with active stock, not the default six photographed ones (audit F6).
  // The visitor's own picks (their preference cookie), for the "For you" order and "Near me":
  // passed as props, never cached.
  const [stocked, viewer] = await Promise.all([
    getCategoriesWithStock(),
    getBrowseViewer(),
    prefetchSearchResults(queryClient, params),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense>
        <BrowseSearch
          profile={viewer.profile}
          viewerLocation={viewer.location}
          categoryTiles={
            stocked.length > 0 ? (
              <>
                <CategoryTiles categories={stocked} compact />
                {/* The way into the shops directory (`/shops`), under the category tiles. */}
                <BrowseShopsLink />
              </>
            ) : undefined
          }
        />
      </Suspense>
    </HydrationBoundary>
  );
}

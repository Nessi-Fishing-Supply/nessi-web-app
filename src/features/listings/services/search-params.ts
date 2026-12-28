import type { SearchFilters } from '../types/search';
import type { ListingCategory, ListingCondition } from '../types/listing';
import { parseFacetParams, soleCategory, writeFacetParams } from './facet-params';

/**
 * The one translation between a results URL and the results query.
 *
 * The browser (`useSearchFilters`, `FilteredResults`) and the server (`/search` and
 * `/category/[slug]` render the first page of results into the HTML) both go through these
 * functions. They have to agree to the byte: the server puts its results into the query cache
 * under `searchListingsKey(...)`, and the client only skips its own request on mount when it
 * computes the same key from the same URL.
 */

/** Params the route accepts and ignores: no column backs them yet (see docs/launch-checklist.md). */
export const INERT_SEARCH_PARAMS = new Set(['species', 'listing_type']);

/** Everything `URLSearchParams.get` would read from a Next `searchParams` record. */
export function toUrlSearchParams(
  record: Record<string, string | string[] | undefined>,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) params.append(key, item);
  }
  return params;
}

/** The URL's filters, as the URL states them. */
export function parseSearchFilters(params: URLSearchParams): SearchFilters {
  const filters: SearchFilters = {};

  const q = params.get('q');
  if (q) filters.q = q;

  const category = params.get('category');
  if (category) filters.category = category.split(',') as ListingCategory[];

  const condition = params.get('condition');
  if (condition) filters.condition = condition.split(',') as ListingCondition[];

  const priceMin = params.get('price_min');
  if (priceMin) filters.price_min = Number(priceMin);

  const priceMax = params.get('price_max');
  if (priceMax) filters.price_max = Number(priceMax);

  const locationState = params.get('location_state');
  if (locationState) filters.location_state = locationState;

  const freeShipping = params.get('free_shipping');
  if (freeShipping === 'true') filters.free_shipping = true;

  const species = params.get('species');
  if (species) filters.species = species.split(',');

  const listingType = params.get('listing_type');
  if (listingType) filters.listing_type = listingType.split(',');

  const sort = params.get('sort');
  if (sort) filters.sort = sort as SearchFilters['sort'];

  const page = params.get('page');
  if (page) filters.page = Number(page);

  const limit = params.get('limit');
  if (limit) filters.limit = Number(limit);

  // Only ever `true`: an absent or any other value means "correct a misspelling if you must".
  if (params.get('exact') === 'true') filters.exact = true;

  return filters;
}

/**
 * The filters a page applies: the URL's, less the params the page does not treat as filters (a
 * category page excludes `category`) and the inert ones, which never reach a chip or a request.
 *
 * Attribute filters (`facets`) are read against one category's definitions: `pageCategory` on a
 * category page, otherwise the one category the URL is narrowed to, otherwise only the facets
 * every listing shares (see `facet-params.ts`).
 */
export function readSearchFilters(
  params: URLSearchParams,
  exclude: Iterable<string> = [],
  pageCategory?: ListingCategory,
): SearchFilters {
  const filters = parseSearchFilters(params);
  const facets = parseFacetParams(params, pageCategory ?? soleCategory(filters.category));
  for (const key of exclude) delete filters[key as keyof SearchFilters];
  for (const key of INERT_SEARCH_PARAMS) delete filters[key as keyof SearchFilters];
  if (facets) filters.facets = facets;
  return filters;
}

/**
 * What the results query is asked for: the page's filters, pinned to the page's category when it
 * is a category page, with the sort made explicit.
 *
 * The default order is relevance for a query. Without one it is "For you" for a visitor who has
 * picks to rank by (`forYou`), and newest for everyone else: browsing with a profile is curated
 * until the visitor chooses another order, and a search for words is answered by the words. A
 * `sort=for_you` in the URL of a visitor with no picks (a shared link) is the default order too,
 * so the server and the browser never disagree about what was asked.
 */
export function resultsQueryFilters(
  filters: SearchFilters,
  category?: ListingCategory,
  viewer: { forYou?: boolean } = {},
): SearchFilters {
  const asked = filters.sort === 'for_you' && !viewer.forYou ? undefined : filters.sort;
  const sort = asked || (filters.q ? 'relevance' : viewer.forYou ? 'for_you' : 'newest');
  return { ...filters, ...(category && { category: [category] }), sort };
}

/** The results query's cache key. */
export function searchListingsKey(filters: SearchFilters) {
  return ['listings', 'search', filters] as const;
}

/** The request the results query makes, as URL params (`/api/listings/search?…`). */
export function searchFiltersToParams(filters: SearchFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.category?.length) params.set('category', filters.category.join(','));
  if (filters.condition?.length) params.set('condition', filters.condition.join(','));
  if (filters.price_min !== undefined) params.set('price_min', String(filters.price_min));
  if (filters.price_max !== undefined) params.set('price_max', String(filters.price_max));
  if (filters.location_state) params.set('location_state', filters.location_state);
  if (filters.free_shipping !== undefined)
    params.set('free_shipping', String(filters.free_shipping));
  if (filters.species?.length) params.set('species', filters.species.join(','));
  if (filters.listing_type?.length) params.set('listing_type', filters.listing_type.join(','));
  writeFacetParams(params, filters.facets);
  if (filters.sort) params.set('sort', filters.sort);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  if (filters.exact) params.set('exact', 'true');
  return params;
}

import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { LISTING_CARD_SELECT, attachSellers } from '@/features/listings/services/listing-seller';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type { SearchForYouBasis, SearchResultsPage } from '@/features/listings/types/search';
import { suggestSearchCorrection } from '@/features/listings/services/search-correction';
import { buildPrefixTsQuery, sanitizeIlikeTerm } from '@/features/listings/services/search-query';
import { applyFacetFilters, readRequestFacets } from '@/features/listings/services/facet-query';
import { statesByDistance, type NearOrigin } from '@/features/listings/utils/state-distance-order';
import { isRankable, orderForViewer } from '@/features/personalization/utils/rank-listings';
import { describePreferences } from '@/features/personalization/utils/summary';
import type { Preferences, ScorableListing } from '@/features/personalization/types';

/**
 * How many listings "For you" scores per request: the first this many of the result set in its
 * own order (newest, or best keyword match). Past it the order simply continues unranked, so a
 * large result set is still paged correctly; it is only curated near the top.
 */
export const FOR_YOU_POOL = 400;

/** What the ranking reads (`ScorableListing`): no photos, no seller. */
const FOR_YOU_SELECT =
  'id, title, description, category, brand, model, location_state, local_pickup, attributes, watcher_count, created_at';

// The subset of the PostgREST filter builder the facet filters use, shared by table and RPC queries
type FilterableQuery = {
  is: (...args: any[]) => any;
  eq: (...args: any[]) => any;
  in: (...args: any[]) => any;
  gte: (...args: any[]) => any;
  lte: (...args: any[]) => any;
  or: (...args: any[]) => any;
};

export interface SearchListingsOptions {
  /**
   * Where the viewer has said they are, for `sort=near` (the caller reads it from their
   * preference cookie). It decides only the order of a page and is never part of a cache key.
   */
  viewer?: NearOrigin | null;
  /**
   * What the viewer told the "Just for you" picker, for `sort=for_you` (read from the same
   * cookie by the caller). Like `viewer` it decides only the order and is never in a cache key.
   */
  preferences?: Preferences | null;
}

/** A search the caller can answer with `status`: 400 for a bad query, 500 for a failed read. */
export class SearchListingsError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 500,
  ) {
    super(message);
    this.name = 'SearchListingsError';
  }
}

/**
 * One page of search results: keyword search best match first (full-text, then a substring
 * fallback for fragments), with the category, condition, price, location and shipping filters,
 * as `GET /api/listings/search` returns it.
 *
 * Misspellings: results for the query as typed always win. Only when it finds nothing is the
 * query corrected word by word to the nearest term the marketplace has for sale
 * (`search-correction.ts`) and the same search run again with the corrected words, so the
 * filters, sort and paging are the ordinary ones. The page then carries `correction`, which the
 * results page shows as "Showing results for …". `exact=true` turns correction off ("Search
 * instead for …"), and a correction that finds nothing is dropped, leaving the empty result.
 *
 * Attribute filters (`reel_type=spinning`, `length_ft=6-7`, `brand=Shimano`) are read against the
 * one category the request is narrowed to and applied in the database with every other filter
 * (`facet-query.ts`), so a corrected search respects them too.
 *
 * `sort=for_you` puts what fits the viewer's picks first and everything else after it
 * (`orderForViewer`). It ranks; it never filters, so it cannot empty a result. It needs
 * `options.preferences`; without picks to rank by the page comes back in the default order and
 * without `forYou`. A category the request is already narrowed to is left out of the ranking: it
 * is true of every listing in view and says nothing about which to show first.
 *
 * `sort=near` orders by state: the viewer's state first, then the nearest states, newest first
 * inside each (`listings_by_state_order`, fed the order `statesByDistance` works out). It needs
 * `options.viewer`; without one the page comes back in the default order and without `near`.
 *
 * Shared by that route and by the `/search` and `/category/[slug]` pages, which render the first
 * page into the HTML (see `search-params.ts` for how both sides agree on the request). Listings
 * are public, so this reads nothing about the viewer; the caller's Supabase client is still the
 * user-scoped one, so RLS applies as it does to the route.
 */
export async function searchListingsServer(
  supabase: SupabaseClient<Database>,
  searchParams: URLSearchParams,
  options: SearchListingsOptions = {},
): Promise<SearchResultsPage> {
  const q = searchParams.get('q');
  const category = searchParams.get('category');
  const condition = searchParams.get('condition');
  const priceMin = searchParams.get('price_min');
  const priceMax = searchParams.get('price_max');
  const locationState = searchParams.get('location_state');
  const freeShipping = searchParams.get('free_shipping');
  const exact = searchParams.get('exact') === 'true';
  const defaultSort = q ? 'relevance' : 'newest';
  const requestedSort = searchParams.get('sort') ?? defaultSort;
  // "Near me" with nowhere to measure from is the default order, and the page says so by
  // carrying no `near`.
  const viewer = requestedSort === 'near' ? (options.viewer ?? null) : null;
  // The same for "For you" with no picks to rank by.
  const pinned = category ? category.split(',').map((c) => c.trim()) : [];
  const picks =
    requestedSort === 'for_you' && options.preferences
      ? {
          ...options.preferences,
          categories: options.preferences.categories.filter((c) => !pinned.includes(c)),
        }
      : null;
  const ranking = isRankable(picks) ? picks : null;
  const sort =
    (requestedSort === 'near' && !viewer) || (requestedSort === 'for_you' && !ranking)
      ? defaultSort
      : requestedSort;
  const stateOrder = viewer ? statesByDistance(viewer) : null;
  const near = viewer ? { state: viewer.state, shared: viewer.shared } : undefined;
  const facets = readRequestFacets(searchParams);
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
  const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') ?? '24', 10)));

  // species and listing_type are accepted but ignored: the columns don't exist yet, so the
  // filter panel does not offer them (see docs/launch-checklist.md)

  if (q !== null && q.length < 2) {
    throw new SearchListingsError('Search query must be at least 2 characters', 400);
  }

  const offset = (page - 1) * limit;

  const applyFilters = <T extends FilterableQuery>(base: T): T => {
    let query = base.is('deleted_at', null).eq('status', 'active');

    if (category) {
      const categories = category.split(',').map((c) => c.trim());
      query = query.in('category', categories);
    }

    if (condition) {
      const conditions = condition.split(',').map((c) => c.trim());
      query = query.in('condition', conditions);
    }

    if (priceMin) {
      query = query.gte('price_cents', parseInt(priceMin, 10));
    }

    if (priceMax) {
      query = query.lte('price_cents', parseInt(priceMax, 10));
    }

    if (locationState) {
      query = query.eq('location_state', locationState);
    }

    if (freeShipping === 'true') {
      query = query.eq('shipping_paid_by', 'seller');
    }

    return applyFacetFilters(query, facets.category, facets.selections) as T;
  };

  /**
   * One page in "Near me" order. The function returns listings already ordered (nearest state
   * first, then newest); the filters narrow that and the range pages it, so the count and the
   * paging are the ordinary ones. Ids first, then the card data put back in that order, as the
   * keyword search does.
   */
  const pageByStateOrder = async (
    tsQuery: string | null,
    narrow: (query: any) => any = (query) => query,
  ): Promise<{ listings: ListingWithPhotos[]; total: number }> => {
    const idQuery = narrow(
      applyFilters(
        supabase.rpc(
          'listings_by_state_order',
          { state_order: stateOrder ?? [], ...(tsQuery && { search_query: tsQuery }) },
          { count: 'exact' },
        ) as any,
      ),
    ).select('id');
    const { data: idRows, count, error: idError } = await idQuery.range(offset, offset + limit - 1);

    if (idError) {
      console.error('Near me search error:', idError);
      throw new SearchListingsError('Couldn’t fetch listings', 500);
    }

    const ids = ((idRows ?? []) as { id: string }[]).map((row) => row.id);
    if (ids.length === 0) return { listings: [], total: count ?? 0 };

    const { data, error } = await supabase
      .from('listings')
      .select(LISTING_CARD_SELECT)
      .in('id', ids)
      .order('position', { referencedTable: 'listing_photos', ascending: true });

    if (error) {
      console.error('Near me fetch error:', error);
      throw new SearchListingsError('Couldn’t fetch listings', 500);
    }

    const byId = new Map(attachSellers(data).map((listing) => [listing.id, listing]));
    return { listings: ids.flatMap((id) => byId.get(id) ?? []), total: count ?? 0 };
  };

  /** Card data for these ids, in this order. */
  const cardsInOrder = async (ids: string[]): Promise<ListingWithPhotos[]> => {
    if (ids.length === 0) return [];
    const { data, error } = await supabase
      .from('listings')
      .select(LISTING_CARD_SELECT)
      .in('id', ids)
      .order('position', { referencedTable: 'listing_photos', ascending: true });

    if (error) {
      console.error('For you fetch error:', error);
      throw new SearchListingsError('Couldn’t fetch listings', 500);
    }

    const byId = new Map(attachSellers(data).map((listing) => [listing.id, listing]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  };

  /**
   * One page in "For you" order. `source()` builds the filtered result set in its own order
   * (newest, or best keyword match), selecting what the ranking reads. Its first `FOR_YOU_POOL`
   * rows are ranked here: fits first, the rest as they came. Rows past the pool follow in the
   * source's order, so the count and the paging stay the ordinary ones.
   */
  const pageForYou = async (
    picks: Preferences,
    source: () => any,
  ): Promise<{ listings: ListingWithPhotos[]; total: number; forYou: SearchForYouBasis }> => {
    const { data: poolRows, count, error } = await source().range(0, FOR_YOU_POOL - 1);

    if (error) {
      console.error('For you search error:', error);
      throw new SearchListingsError('Couldn’t fetch listings', 500);
    }

    const pool = (poolRows ?? []) as ScorableListing[];
    const total = count ?? pool.length;
    const { ordered, matched } = orderForViewer(pool, picks);
    const ids = ordered.slice(offset, offset + limit).map((listing) => listing.id);

    const from = Math.max(offset, pool.length);
    const to = Math.min(offset + limit, total);
    if (to > from) {
      const { data: tail, error: tailError } = await source().range(from, to - 1);

      if (tailError) {
        console.error('For you search error:', tailError);
        throw new SearchListingsError('Couldn’t fetch listings', 500);
      }

      ids.push(...((tail ?? []) as { id: string }[]).map((row) => row.id));
    }

    return {
      listings: await cardsInOrder(ids),
      total,
      forYou: { matched, basis: describePreferences(options.preferences ?? picks) },
    };
  };

  /** The filtered `listings` table, newest first, as a "For you" source. */
  const newestSource =
    (narrow: (query: any) => any = (query) => query) =>
    () =>
      narrow(applyFilters(supabase.from('listings').select(FOR_YOU_SELECT, { count: 'exact' })))
        .order('published_at', { ascending: false })
        .order('id', { ascending: true });

  const applySorting = <T extends { order: (...args: any[]) => any }>(base: T): T => {
    if (sort === 'price_asc') {
      return base.order('price_cents', { ascending: true });
    } else if (sort === 'price_desc') {
      return base.order('price_cents', { ascending: false });
    } else if (sort === 'watched') {
      return base.order('watcher_count', { ascending: false });
    } else if (sort === 'newest') {
      return base.order('published_at', { ascending: false });
    } else {
      return base.order('published_at', { ascending: false });
    }
  };

  /** One page for `keyword`: full-text best match first, then the substring fallback. */
  const searchByKeyword = async (
    keyword: string,
  ): Promise<{ listings: ListingWithPhotos[]; total: number; forYou?: SearchForYouBasis }> => {
    let listings: ListingWithPhotos[] | null = null;
    let total = 0;
    let forYou: SearchForYouBasis | undefined;

    // --- Primary FTS attempt ---
    const tsQuery = buildPrefixTsQuery(keyword);
    let ftsCount = 0;

    if (tsQuery && ranking) {
      // The keyword's matches, best first, with what fits the viewer lifted to the top.
      const ranked = await pageForYou(ranking, () =>
        applyFilters(
          supabase.rpc('search_listings', { search_query: tsQuery }, { count: 'exact' }) as any,
        ).select(FOR_YOU_SELECT),
      );
      listings = ranked.listings;
      total = ftsCount = ranked.total;
      forYou = ranked.forYou;
    } else if (tsQuery && stateOrder) {
      const nearest = await pageByStateOrder(tsQuery);
      listings = nearest.listings;
      total = ftsCount = nearest.total;
    } else if (tsQuery) {
      // Step 1: matching ids in rank order (or the chosen sort), filtered and paged.
      // `search_listings` orders by relevance; any explicit sort replaces that order.
      let idQuery: any = applyFilters(
        supabase.rpc('search_listings', { search_query: tsQuery }, { count: 'exact' }) as any,
      ).select('id, price_cents, watcher_count, published_at');
      if (sort !== 'relevance') idQuery = applySorting(idQuery);
      const {
        data: idRows,
        count,
        error: idError,
      } = await idQuery.range(offset, offset + limit - 1);

      if (idError) {
        console.error('Search error:', idError);
        throw new SearchListingsError('Couldn’t fetch listings', 500);
      }

      ftsCount = count ?? 0;
      const ids = ((idRows ?? []) as { id: string }[]).map((row) => row.id);

      if (ids.length > 0) {
        // Step 2: card data for this page, put back in step 1's order.
        const { data, error } = await supabase
          .from('listings')
          .select(LISTING_CARD_SELECT)
          .in('id', ids)
          .order('position', { referencedTable: 'listing_photos', ascending: true });

        if (error) {
          console.error('Search fetch error:', error);
          throw new SearchListingsError('Couldn’t fetch listings', 500);
        }

        const byId = new Map(attachSellers(data).map((listing) => [listing.id, listing]));
        listings = ids.flatMap((id) => byId.get(id) ?? []);
      } else {
        listings = [];
      }
      total = ftsCount;
    }

    if (ftsCount === 0) {
      // FTS returned 0 — fall back to a substring match on title and brand (typos, fragments)
      const term = sanitizeIlikeTerm(keyword);
      const fallbackFilter = `title.ilike.%${term}%,brand.ilike.%${term}%`;

      if (!term) {
        listings = [];
        total = 0;
      } else if (ranking) {
        ({ listings, total, forYou } = await pageForYou(
          ranking,
          newestSource((query) => query.or(fallbackFilter)),
        ));
      } else if (stateOrder) {
        ({ listings, total } = await pageByStateOrder(null, (query) => query.or(fallbackFilter)));
      } else {
        const fallbackCountQuery = applyFilters(
          supabase.from('listings').select('*', { count: 'exact', head: true }),
        ).or(fallbackFilter);

        const { count: fallbackCount, error: fallbackCountError } = await fallbackCountQuery;

        if (fallbackCountError) {
          console.error('Fallback count error:', fallbackCountError);
          throw new SearchListingsError('Couldn’t fetch listings', 500);
        }

        let fallbackDataQuery = applyFilters(supabase.from('listings').select(LISTING_CARD_SELECT))
          .or(fallbackFilter)
          .range(offset, offset + limit - 1);

        fallbackDataQuery = applySorting(fallbackDataQuery);
        fallbackDataQuery = fallbackDataQuery.order('position', {
          referencedTable: 'listing_photos',
          ascending: true,
        });

        const { data: fallbackData, error: fallbackError } = await fallbackDataQuery;

        if (fallbackError) {
          console.error('Fallback fetch error:', fallbackError);
          throw new SearchListingsError('Couldn’t fetch listings', 500);
        }

        listings = attachSellers(fallbackData);
        total = fallbackCount ?? 0;
      }
    }

    return { listings: listings ?? [], total, ...(forYou && { forYou }) };
  };

  if (q) {
    const typed = await searchByKeyword(q);
    if (typed.total > 0 || exact) return { ...typed, page, limit, ...(near && { near }) };

    // Nothing for the query as typed: try what the shopper most likely meant.
    const correction = await suggestSearchCorrection(supabase, q);
    if (!correction) return { ...typed, page, limit, ...(near && { near }) };

    const corrected = await searchByKeyword(correction.query);
    // A correction that finds nothing (these filters rule it out) is not worth announcing.
    if (corrected.total === 0) return { ...typed, page, limit, ...(near && { near }) };
    return { ...corrected, page, limit, correction, ...(near && { near }) };
  }

  if (stateOrder) return { ...(await pageByStateOrder(null)), page, limit, near };

  if (ranking) return { ...(await pageForYou(ranking, newestSource())), page, limit };

  // No search query — plain filtered browse
  const countQuery = applyFilters(
    supabase.from('listings').select('*', { count: 'exact', head: true }),
  );

  const { count, error: countError } = await countQuery;

  if (countError) {
    console.error('Search count error:', countError);
    throw new SearchListingsError('Couldn’t fetch listings', 500);
  }

  let dataQuery = applyFilters(supabase.from('listings').select(LISTING_CARD_SELECT)).range(
    offset,
    offset + limit - 1,
  );

  dataQuery = applySorting(dataQuery);
  dataQuery = dataQuery.order('position', {
    referencedTable: 'listing_photos',
    ascending: true,
  });

  const { data, error } = await dataQuery;

  if (error) {
    console.error('Search fetch error:', error);
    throw new SearchListingsError('Couldn’t fetch listings', 500);
  }

  return { listings: attachSellers(data), total: count ?? 0, page, limit };
}

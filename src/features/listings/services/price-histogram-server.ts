import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { buildPrefixTsQuery, sanitizeIlikeTerm } from '@/features/listings/services/search-query';
import { PRICE_BUCKET_COUNT, priceBucketIndex } from '@/features/listings/utils/price-scale';
import { applyFacetFilters, readRequestFacets } from '@/features/listings/services/facet-query';

/** How many listings sit in each of the price slider's bands (`utils/price-scale.ts`). */
export interface PriceHistogram {
  buckets: number[];
}

/** PostgREST returns at most 1,000 rows a request (`supabase/config.toml`, `max_rows`). */
const PAGE_SIZE = 1000;

/**
 * The most rows read for one histogram. It is a rough picture, so a result set larger than this
 * is drawn from its first 5,000 prices. Past that scale the counting belongs in SQL
 * (`width_bucket` in one statement) instead of here.
 */
const MAX_PAGES = 5;

/**
 * The price distribution of the listings a results page would show if price were not filtered:
 * the same keyword, category, condition, location, shipping and attribute filters as
 * `searchListingsServer`, with `price_min` and `price_max` left out, so the slider's bars show
 * what moving a thumb would reveal.
 *
 * Only `price_cents` is read, and only counts leave this function: no price reaches the browser.
 *
 * The keyword is matched the way the search matches it today: full-text prefix match, then the
 * substring fallback. When neither finds anything (a typo the search itself may still resolve),
 * the bars fall back to the distribution without the keyword rather than standing empty.
 */
export async function getPriceHistogramServer(
  supabase: SupabaseClient<Database>,
  searchParams: URLSearchParams,
): Promise<PriceHistogram> {
  const q = searchParams.get('q');
  const category = searchParams.get('category');
  const condition = searchParams.get('condition');
  const locationState = searchParams.get('location_state');
  const freeShipping = searchParams.get('free_shipping');
  const facets = readRequestFacets(searchParams);

  const applyFilters = (base: any) => {
    let query = base.is('deleted_at', null).eq('status', 'active');
    if (category) {
      query = query.in(
        'category',
        category.split(',').map((c) => c.trim()),
      );
    }
    if (condition) {
      query = query.in(
        'condition',
        condition.split(',').map((c) => c.trim()),
      );
    }
    if (locationState) query = query.eq('location_state', locationState);
    if (freeShipping === 'true') query = query.eq('shipping_paid_by', 'seller');
    return applyFacetFilters(query, facets.category, facets.selections);
  };

  /** Every matching price, a page at a time, up to the cap. `build` starts a fresh query. */
  const readPrices = async (build: () => any): Promise<number[]> => {
    const prices: number[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const from = page * PAGE_SIZE;
      const { data, error } = await build().range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as { price_cents: number | null }[];
      for (const row of rows) {
        if (typeof row.price_cents === 'number') prices.push(row.price_cents);
      }
      if (rows.length < PAGE_SIZE) break;
    }
    return prices;
  };

  const browse = () =>
    applyFilters(supabase.from('listings').select('price_cents')).order('id', { ascending: true });

  let prices: number[] = [];
  const hasKeyword = !!q && q.length >= 2;

  if (hasKeyword) {
    const tsQuery = buildPrefixTsQuery(q);
    if (tsQuery) {
      prices = await readPrices(() =>
        applyFilters(supabase.rpc('search_listings', { search_query: tsQuery })).select(
          'price_cents',
        ),
      );
    }

    const term = prices.length === 0 ? sanitizeIlikeTerm(q) : '';
    if (term) {
      prices = await readPrices(() => browse().or(`title.ilike.%${term}%,brand.ilike.%${term}%`));
    }
  }

  if (!hasKeyword || prices.length === 0) prices = await readPrices(browse);

  const buckets = Array.from({ length: PRICE_BUCKET_COUNT }, () => 0);
  for (const cents of prices) buckets[priceBucketIndex(cents)] += 1;
  return { buckets };
}

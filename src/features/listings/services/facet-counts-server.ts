import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { getCategoryFacets } from '@/features/listings/config/facets';
import { readRequestFacets } from '@/features/listings/services/facet-query';
import { buildPrefixTsQuery, sanitizeIlikeTerm } from '@/features/listings/services/search-query';
import type { ListingCategory } from '@/features/listings/types/listing';
import { facetValueOf, matchesFacet, type FacetRow } from '@/features/listings/utils/facet-match';

/** How many listings each choice of each facet would show. */
export interface FacetCounts {
  /** The category these facets belong to; null when only the shared ones (Brand) apply. */
  category: ListingCategory | null;
  /**
   * Facet param, then choice, then listings. A choice's key is its URL value (an option's slug,
   * a band's id, `yes`); for free text it is the text as most listings spell it. Choices nothing
   * matches are absent.
   */
  counts: Record<string, Record<string, number>>;
  /** True when the result set was larger than the read cap, so every count is a floor. */
  capped: boolean;
}

/** PostgREST returns at most 1,000 rows a request (`supabase/config.toml`, `max_rows`). */
const PAGE_SIZE = 1000;

/**
 * The most rows read for one set of counts (as the price histogram does). Past this the counting
 * belongs in SQL: one grouped statement per facet over the same filters.
 */
const MAX_PAGES = 5;

/**
 * The count beside every filter option, in one read.
 *
 * The usual faceted-search rule: each facet is counted with every other filter applied and its
 * own ignored, so the number beside "Baitcasting" is what the results would be with Baitcasting
 * added to the Type choices, whatever Type choices are already on.
 *
 * To get that for every facet at once, the listings are read with the page's shared filters
 * (keyword, category, condition, price, location, shipping) and none of the attribute filters,
 * `brand` and `attributes` only, and counted here with the search's own matching rule
 * (`utils/facet-match.ts`). Only counts leave this function.
 *
 * The keyword is matched as the search matches it: full-text prefix match, then the substring
 * fallback. A keyword that finds nothing gives no counts at all.
 */
export async function getFacetCountsServer(
  supabase: SupabaseClient<Database>,
  searchParams: URLSearchParams,
): Promise<FacetCounts> {
  const q = searchParams.get('q');
  const categories = searchParams.get('category');
  const condition = searchParams.get('condition');
  const priceMin = searchParams.get('price_min');
  const priceMax = searchParams.get('price_max');
  const locationState = searchParams.get('location_state');
  const freeShipping = searchParams.get('free_shipping');
  const { category, selections = {} } = readRequestFacets(searchParams);
  const facets = getCategoryFacets(category);

  const list = (value: string) => value.split(',').map((item) => item.trim());

  const applyFilters = (base: any) => {
    let query = base.is('deleted_at', null).eq('status', 'active');
    if (categories) query = query.in('category', list(categories));
    if (condition) query = query.in('condition', list(condition));
    if (priceMin) query = query.gte('price_cents', parseInt(priceMin, 10));
    if (priceMax) query = query.lte('price_cents', parseInt(priceMax, 10));
    if (locationState) query = query.eq('location_state', locationState);
    if (freeShipping === 'true') query = query.eq('shipping_paid_by', 'seller');
    return query;
  };

  let capped = false;

  /** Every matching row, a page at a time, up to the cap. `build` starts a fresh query. */
  const readRows = async (build: () => any): Promise<FacetRow[]> => {
    const rows: FacetRow[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const from = page * PAGE_SIZE;
      const { data, error } = await build().range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      const batch = (data ?? []) as FacetRow[];
      rows.push(...batch);
      if (batch.length < PAGE_SIZE) return rows;
    }
    capped = true;
    return rows;
  };

  const browse = () =>
    applyFilters(supabase.from('listings').select('brand, attributes')).order('id', {
      ascending: true,
    });

  let rows: FacetRow[] = [];

  if (q && q.length >= 2) {
    const tsQuery = buildPrefixTsQuery(q);
    if (tsQuery) {
      rows = await readRows(() =>
        applyFilters(supabase.rpc('search_listings', { search_query: tsQuery })).select(
          'brand, attributes',
        ),
      );
    }
    const term = rows.length === 0 ? sanitizeIlikeTerm(q) : '';
    if (term) {
      rows = await readRows(() => browse().or(`title.ilike.%${term}%,brand.ilike.%${term}%`));
    }
  } else if (!q) {
    rows = await readRows(browse);
  }

  const counts: FacetCounts['counts'] = {};

  for (const facet of facets) {
    // Every other facet's choices apply; this one's own do not.
    const others = facets.filter((other) => other !== facet && selections[other.param]?.length);
    const freeText = facet.kind === 'options' && facet.source === 'listings';
    const tally = new Map<string, { count: number; spellings: Map<string, number> }>();

    for (const row of rows) {
      if (!others.every((other) => matchesFacet(category, other, row, selections[other.param]))) {
        continue;
      }
      const value = facetValueOf(category, facet, row);
      if (value === null) continue;
      // Free text is one choice however it is capitalized.
      const key = freeText ? value.toLowerCase() : value;
      const entry = tally.get(key) ?? { count: 0, spellings: new Map<string, number>() };
      entry.count += 1;
      entry.spellings.set(value, (entry.spellings.get(value) ?? 0) + 1);
      tally.set(key, entry);
    }

    if (tally.size === 0) continue;
    counts[facet.param] = {};
    for (const entry of tally.values()) {
      // The spelling most listings use names the choice ("Shimano", not one seller's "SHIMANO").
      const [spelling] = [...entry.spellings].sort((a, b) => b[1] - a[1])[0];
      counts[facet.param][spelling] = entry.count;
    }
  }

  return { category, counts, capped };
}

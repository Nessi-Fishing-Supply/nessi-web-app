'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import type { SearchFilters } from '../types/search';
import type { ListingCategory, ListingCondition } from '../types/listing';

const ARRAY_PARAMS = new Set(['category', 'condition', 'species', 'listing_type']);

/** Params that are not filters: the query, the sort and paging. */
const NON_FILTER_PARAMS = new Set(['q', 'page', 'limit', 'sort']);

/**
 * Params the search route accepts and ignores (no column backs them yet). The panel does not offer
 * them, so a stale link carrying one must not light up the filter count or a chip.
 */
const INERT_PARAMS = new Set(['species', 'listing_type']);

function isCountedFilter(key: string, exclude: ReadonlySet<string>): boolean {
  return !NON_FILTER_PARAMS.has(key) && !INERT_PARAMS.has(key) && !exclude.has(key);
}

function parseFilters(params: URLSearchParams): SearchFilters {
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

  return filters;
}

function countActiveFilters(params: URLSearchParams, exclude: ReadonlySet<string>): number {
  let count = 0;

  for (const [key, value] of params.entries()) {
    if (!isCountedFilter(key, exclude)) continue;
    if (ARRAY_PARAMS.has(key)) {
      count += value.split(',').filter(Boolean).length;
    } else {
      count += 1;
    }
  }

  return count;
}

export type HistoryMode = 'push' | 'replace';

interface UseSearchFiltersOptions {
  /**
   * URL params this page does not treat as filters. A category page passes `['category']`: the
   * page is the category, so a `?category=` param is neither applied, counted nor shown as a chip.
   */
  exclude?: string[];
}

export function useSearchFilters({ exclude = [] }: UseSearchFiltersOptions = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const excluded = new Set(exclude);

  const filters = parseFilters(searchParams);
  for (const key of excluded) delete filters[key as keyof SearchFilters];
  // Inert params never reach the chips or the request; see INERT_PARAMS.
  delete filters.species;
  delete filters.listing_type;

  /**
   * Refinements replace the history entry by default; a search the shopper submits pushes one, so
   * Back returns to the previous search instead of skipping it.
   */
  const navigate = (next: URLSearchParams, history: HistoryMode) => {
    const href = `${pathname}?${next.toString()}`;
    if (history === 'push') router.push(href, { scroll: false });
    else router.replace(href, { scroll: false });
  };

  const setFilter = (
    key: string,
    value: string | string[] | number | boolean | undefined,
    history: HistoryMode = 'replace',
  ) => {
    const next = new URLSearchParams(searchParams.toString());

    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
      next.delete(key);
    } else if (Array.isArray(value)) {
      next.set(key, value.join(','));
    } else if (typeof value === 'boolean') {
      if (value) {
        next.set(key, 'true');
      } else {
        next.delete(key);
      }
    } else {
      next.set(key, String(value));
    }

    next.delete('page');
    navigate(next, history);
  };

  const removeFilter = (key: string, value?: string, history: HistoryMode = 'replace') => {
    const next = new URLSearchParams(searchParams.toString());

    if (value !== undefined && ARRAY_PARAMS.has(key)) {
      const existing = next.get(key);
      if (existing) {
        const updated = existing
          .split(',')
          .filter((v) => v !== value)
          .filter(Boolean);
        if (updated.length === 0) {
          next.delete(key);
        } else {
          next.set(key, updated.join(','));
        }
      }
    } else {
      next.delete(key);
    }

    next.delete('page');
    navigate(next, history);
  };

  const clearAllFilters = () => {
    const next = new URLSearchParams();
    const q = searchParams.get('q');
    if (q) next.set('q', q);
    const sort = searchParams.get('sort');
    if (sort) next.set('sort', sort);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const hasActiveFilters = (() => {
    for (const key of searchParams.keys()) {
      if (isCountedFilter(key, excluded)) return true;
    }
    return false;
  })();

  const activeFilterCount = countActiveFilters(searchParams, excluded);

  return {
    filters,
    setFilter,
    removeFilter,
    clearAllFilters,
    hasActiveFilters,
    activeFilterCount,
  };
}

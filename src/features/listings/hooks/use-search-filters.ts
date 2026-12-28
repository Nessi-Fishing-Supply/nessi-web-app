'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { isFacetParam } from '../config/facets';
import { countFacetSelections, pruneFacetParams } from '../services/facet-params';
import { INERT_SEARCH_PARAMS, readSearchFilters } from '../services/search-params';
import type { ListingCategory } from '../types/listing';

const ARRAY_PARAMS = new Set(['category', 'condition', 'species', 'listing_type']);

/** Params that are not filters: the query, whether to take it literally, the sort and paging. */
const NON_FILTER_PARAMS = new Set(['q', 'exact', 'page', 'limit', 'sort']);

/**
 * Params the search route accepts and ignores (no column backs them yet). The panel does not offer
 * them, so a stale link carrying one must not light up the filter count or a chip.
 */
const INERT_PARAMS = INERT_SEARCH_PARAMS;

/**
 * Attribute filter params are left out here and counted from the parsed filters instead: whether
 * `?size=` or `?length_ft=` is a filter at all depends on the category in view.
 */
function isCountedFilter(key: string, exclude: ReadonlySet<string>): boolean {
  return (
    !NON_FILTER_PARAMS.has(key) && !INERT_PARAMS.has(key) && !exclude.has(key) && !isFacetParam(key)
  );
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

/** What a filter param may be set to; `undefined`, `''`, `[]` and `false` remove it. */
export type FilterValue = string | string[] | number | boolean | undefined;

interface UseSearchFiltersOptions {
  /**
   * URL params this page does not treat as filters. A category page passes `['category']`: the
   * page is the category, so a `?category=` param is neither applied, counted nor shown as a chip.
   */
  exclude?: string[];
  /**
   * Set on a category page: the category whose attribute filters the URL is read against. Search
   * leaves it out and reads them against the one category its Category filter is narrowed to.
   */
  category?: ListingCategory;
}

export function useSearchFilters({ exclude = [], category }: UseSearchFiltersOptions = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const excluded = new Set(exclude);

  // Shared with the server pages that render the first page of results (search-params.ts).
  // Inert params never reach the chips or the request; see INERT_PARAMS.
  const filters = readSearchFilters(
    new URLSearchParams(searchParams.toString()),
    excluded,
    category,
  );

  /**
   * Refinements replace the history entry by default; a search the shopper submits pushes one, so
   * Back returns to the previous search instead of skipping it.
   */
  const navigate = (next: URLSearchParams, history: HistoryMode) => {
    // A category's own filters leave with it (and a hand-edited value the category does not
    // define is dropped), whichever control made the change.
    pruneFacetParams(next, category);
    const href = `${pathname}?${next.toString()}`;
    if (history === 'push') router.push(href, { scroll: false });
    else router.replace(href, { scroll: false });
  };

  /**
   * Several params in one navigation. Two `setFilter` calls in a row each start from the URL as
   * it was at render, so the second would undo the first: a price range (minimum and maximum)
   * has to be written, or cleared, together.
   */
  const setFilters = (patch: Record<string, FilterValue>, history: HistoryMode = 'replace') => {
    const next = new URLSearchParams(searchParams.toString());

    for (const [key, value] of Object.entries(patch)) {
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
    }

    next.delete('page');
    navigate(next, history);
  };

  const setFilter = (key: string, value: FilterValue, history: HistoryMode = 'replace') =>
    setFilters({ [key]: value }, history);

  const removeFilter = (key: string, value?: string, history: HistoryMode = 'replace') => {
    const next = new URLSearchParams(searchParams.toString());

    if (value !== undefined && (ARRAY_PARAMS.has(key) || isFacetParam(key))) {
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
    // "Search instead for …" belongs to the query, not to the filters being cleared.
    if (q && searchParams.get('exact') === 'true') next.set('exact', 'true');
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const facetCount = countFacetSelections(filters.facets);

  const hasActiveFilters = (() => {
    if (facetCount > 0) return true;
    for (const key of searchParams.keys()) {
      if (isCountedFilter(key, excluded)) return true;
    }
    return false;
  })();

  const activeFilterCount = countActiveFilters(searchParams, excluded) + facetCount;

  return {
    filters,
    setFilter,
    setFilters,
    removeFilter,
    clearAllFilters,
    hasActiveFilters,
    activeFilterCount,
  };
}

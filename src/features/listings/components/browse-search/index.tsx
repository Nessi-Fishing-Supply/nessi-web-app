'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { HiOutlineFilter, HiOutlineSearch, HiOutlineSearchCircle, HiX } from 'react-icons/hi';
import Container from '@/components/layout/container';
import EmptyState from '@/components/layout/empty-state';
import CategoryTiles from '@/features/editorial/components/category-tiles';
import FilterChips from '@/features/listings/components/filter-chips';
import FilterPanel from '@/features/listings/components/filter-panel';
import RecentSearches from '@/features/listings/components/recent-searches';
import ResultsGrid from '@/features/listings/components/results-grid';
import SortSelect from '@/features/listings/components/sort-select';
import { useRecentSearches } from '@/features/listings/hooks/use-recent-searches';
import { useSearchFilters } from '@/features/listings/hooks/use-search-filters';
import {
  useSearchListingsInfinite,
  useTrackSearchSuggestion,
} from '@/features/listings/hooks/use-search';
import { LG_MEDIA_QUERY, useMediaQuery } from '@/features/shared/hooks/use-media-query';
import styles from './browse-search.module.scss';

/**
 * What a screen reader hears when the results settle. Singular matters: the live region fires on
 * every settled query, so "1 results" would be read aloud on any search that matches once.
 */
function announceResults(count: number, query: string): string {
  const noun = count === 1 ? 'result' : 'results';
  return query ? `${count} ${noun} for ${query}` : `${count} ${noun}`;
}

/** Long enough that a normal typing rhythm makes one request, short enough to feel live. */
const DEBOUNCE_MS = 250;

/** Below this the query cannot match: autocomplete and full-text search both need two characters. */
const MIN_QUERY = 2;

/**
 * The whole of `/search`, in one component.
 *
 * It replaces a page that branched server-side between two entirely different components —
 * `BrowseLanding` when there was no `q`, `SearchResults` when there was. Same route, two pages,
 * which is exactly why searching read as a navigation:
 *
 *   "When I click the search bar why is an entire new modal opening? ... And why do the search
 *    results show up on a different page? They should just populate on the search page."
 *
 * So: a real field, not a button that opens an overlay; results that take over from the recents
 * and category tiles in place; and the URL still carrying `?q=` so a search stays linkable.
 *
 * The overlay is untouched and still right for the TopBar on every OTHER route, where the page has
 * no field of its own.
 */
export default function BrowseSearch() {
  const { filters, setFilter, removeFilter, clearAllFilters, hasActiveFilters, activeFilterCount } =
    useSearchFilters();
  const { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches } =
    useRecentSearches();
  const trackSuggestion = useTrackSearchSuggestion();
  // Was `window.innerWidth >= 1000` read inside the click handler: a raw 1000 where the system's
  // lg is 1024, and imperative, so it never answered again after a resize.
  const isDesktop = useMediaQuery(LG_MEDIA_QUERY);
  const inputId = useId();

  /**
   * The field is local state and the URL is the query.
   *
   * Typing updates the field immediately and the URL on a debounce, so the input never waits on a
   * round trip and the address bar never collects a history entry per keystroke.
   */
  const [draft, setDraft] = useState(filters.q ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const hasTracked = useRef(false);

  // Back/forward and a tile click both change the URL from outside this field; follow them.
  useEffect(() => {
    setDraft(filters.q ?? '');
  }, [filters.q]);

  useEffect(() => {
    const next = draft.trim();
    if (next === (filters.q ?? '')) return;

    const timer = setTimeout(() => {
      if (next.length === 0) removeFilter('q');
      else if (next.length >= MIN_QUERY) setFilter('q', next);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const query = filters.q ?? '';
  const sort = filters.sort || (query ? 'relevance' : 'newest');
  const showResults = query.length >= MIN_QUERY || hasActiveFilters;

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useSearchListingsInfinite({ ...filters, sort });

  const listings = showResults ? (data?.pages.flatMap((page) => page.listings) ?? []) : [];
  const total = data?.pages[0]?.total;

  useEffect(() => {
    hasTracked.current = false;
  }, [query]);

  useEffect(() => {
    if (query.length >= MIN_QUERY && !hasTracked.current) {
      trackSuggestion.mutate(query);
      addRecentSearch(query);
      hasTracked.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    /* A Container, not a hand-rolled gutter. This surface ran the full viewport width with a 20px
       inset of its own, so at 1440 the results sat in 1400px while the footer directly beneath
       them sat in 1200 — the break-out the owner spotted first on Home. */
    <Container className={styles.root}>
      <h1 className={styles.title}>{query ? `Results for “${query}”` : 'Browse gear'}</h1>

      <div className={styles.field}>
        <HiOutlineSearch className={styles.fieldIcon} aria-hidden="true" />
        <label className="sr-only" htmlFor={inputId}>
          Search gear, brands and sellers
        </label>
        <input
          id={inputId}
          type="search"
          className={styles.input}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search gear, brands, sellers…"
          autoComplete="off"
          enterKeyHint="search"
        />
        {draft ? (
          <button
            type="button"
            className={styles.clear}
            onClick={() => setDraft('')}
            aria-label="Clear search"
          >
            <HiX aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Results changing under a live filter is silent otherwise. Announced on the settled query,
          not on every keystroke, so a screen reader is not read a running commentary. */}
      <p className="sr-only" role="status">
        {showResults && !isLoading ? announceResults(total ?? listings.length, query) : ''}
      </p>

      {showResults ? (
        <>
          <div className={styles.controls}>
            <button
              type="button"
              className={`${styles.filterToggle}${filtersOpen || mobileFiltersOpen ? ` ${styles.filterToggleActive}` : ''}`}
              onClick={() => (isDesktop ? setFiltersOpen((v) => !v) : setMobileFiltersOpen(true))}
              aria-expanded={filtersOpen}
              aria-controls="filter-sidebar"
              aria-label={filtersOpen ? 'Hide filters' : 'Show filters'}
            >
              <HiOutlineFilter aria-hidden="true" />
              <span className={styles.filterToggleLabel}>
                {filtersOpen ? 'Hide filters' : 'Filters'}
              </span>
              {activeFilterCount > 0 ? (
                <span className={styles.filterBadge}>{activeFilterCount}</span>
              ) : null}
            </button>

            {hasActiveFilters ? (
              <FilterChips
                filters={filters}
                onRemoveFilter={removeFilter}
                onClearAll={clearAllFilters}
              />
            ) : null}

            <div className={styles.sortWrapper}>
              <SortSelect
                value={sort}
                onChange={(value) => setFilter('sort', value)}
                showRelevance={!!query}
              />
            </div>
          </div>

          <div className={`${styles.layout}${filtersOpen ? ` ${styles.sidebarOpen}` : ''}`}>
            <FilterPanel
              filters={filters}
              onFilterChange={(key, value) =>
                setFilter(key, value as string | string[] | number | boolean | undefined)
              }
              onClearAll={clearAllFilters}
              activeFilterCount={activeFilterCount}
              resultCount={total}
              isOpen={filtersOpen}
              isMobileOpen={mobileFiltersOpen}
              onMobileClose={() => setMobileFiltersOpen(false)}
            />
            <div className={styles.results}>
              <ResultsGrid
                listings={listings}
                isLoading={isLoading}
                hasMore={!!hasNextPage}
                isLoadingMore={isFetchingNextPage}
                onLoadMore={fetchNextPage}
                total={total}
                empty={
                  hasActiveFilters ? (
                    <EmptyState
                      icon={<HiOutlineFilter />}
                      message="Nothing matches those filters"
                      description="Loosen a filter or two and the gear will come back."
                      ctaLabel="Clear all filters"
                      onCtaClick={clearAllFilters}
                    />
                  ) : (
                    <EmptyState
                      icon={<HiOutlineSearchCircle />}
                      message={`Nothing turned up for “${query}”`}
                      description='Try a broader term — "reel" finds more than a model number.'
                    />
                  )
                }
              />
            </div>
          </div>
        </>
      ) : (
        /* The empty-query state. Not a different page — the same surface, showing the ways in. */
        <div className={styles.landing}>
          {recentSearches.length > 0 ? (
            <RecentSearches
              searches={recentSearches}
              onSelect={(term) => setDraft(term)}
              onRemove={removeRecentSearch}
              onClearAll={clearRecentSearches}
            />
          ) : null}
          <div>
            <h2 className={styles.railTitle}>Shop by category</h2>
            <CategoryTiles />
          </div>
        </div>
      )}
    </Container>
  );
}

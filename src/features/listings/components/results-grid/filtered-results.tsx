'use client';

import { useState, type ReactNode } from 'react';
import { HiOutlineAdjustments, HiOutlineFilter } from 'react-icons/hi';
import EmptyState from '@/components/layout/empty-state';
import FilterChips from '@/features/listings/components/filter-chips';
import FilterPanel from '@/features/listings/components/filter-panel';
import SortSelect from '@/features/listings/components/sort-select';
import { useSearchListingsInfinite } from '@/features/listings/hooks/use-search';
import { useSearchFilters } from '@/features/listings/hooks/use-search-filters';
import { resultsQueryFilters } from '@/features/listings/services/search-params';
import type { ListingCategory } from '@/features/listings/types/listing';
import { LG_MEDIA_QUERY, useMediaQuery } from '@/features/shared/hooks/use-media-query';
import { useSuppressSellBand } from '@/features/shell/hooks/use-suppress-sell-band';
import ResultsGrid from '.';
import styles from './filtered-results.module.scss';

interface FilteredResultsProps {
  /**
   * Set on a category page: the category every request is pinned to. The Category filter group is
   * not offered and a `?category=` param in the URL is ignored, since the page already is one.
   */
  category?: ListingCategory;
  /** The line above the grid, given the size of the whole result set. */
  describeCount: (total: number, query: string) => string;
  /** Rendered when nothing matches and no filter is set (a filter set gets its own empty state). */
  empty: (query: string) => ReactNode;
}

/**
 * A grid of listings with everything that narrows it: the labeled Filters trigger, the sort menu,
 * the active-filter chips and the filter panel, all driven by the URL.
 *
 * `/search` and every category page render this, so a category page filters exactly the way
 * search does (audit M1) instead of carrying a sort menu and nothing else.
 *
 * Nothing that narrows a result is shown above a result that has nothing in it: an empty category
 * gets no sort menu and no Filters button (audit P4). When a filter is what emptied it, the
 * trigger and the chips stay so the filter can be taken off.
 */
export default function FilteredResults({ category, describeCount, empty }: FilteredResultsProps) {
  const { filters, setFilter, removeFilter, clearAllFilters, hasActiveFilters, activeFilterCount } =
    useSearchFilters({ exclude: category ? ['category'] : [] });
  const isDesktop = useMediaQuery(LG_MEDIA_QUERY);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const query = filters.q ?? '';
  // The same request the server page made for the first page of results (search-params.ts), so
  // the results it put in the cache are found under this key and nothing is fetched on mount.
  const requested = resultsQueryFilters(filters, category);
  const sort = requested.sort ?? 'newest';

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useSearchListingsInfinite(requested);

  const listings = data?.pages.flatMap((page) => page.listings) ?? [];
  // Every page carries the size of the whole result set; the first one is enough for the counter.
  const total = data?.pages[0]?.total;
  const settled = !isLoading && total !== undefined;
  const hasResults = settled && listings.length > 0;
  const showToolbar = !settled || hasResults || hasActiveFilters;

  // A result with nothing in it is a dead end; the footer's pitch to sell would be a non-sequitur.
  useSuppressSellBand(settled && listings.length === 0);

  const filtersLabel = activeFilterCount > 0 ? `Filters, ${activeFilterCount} active` : 'Filters';

  return (
    <div className={styles.root}>
      {showToolbar ? (
        <div className={styles.toolbar}>
          <button
            type="button"
            className={styles.filterToggle}
            data-active={sidebarOpen || activeFilterCount > 0 ? 'true' : undefined}
            onClick={() => (isDesktop ? setSidebarOpen((open) => !open) : setSheetOpen(true))}
            aria-expanded={isDesktop ? sidebarOpen : sheetOpen}
            aria-label={filtersLabel}
          >
            <HiOutlineAdjustments aria-hidden="true" />
            <span>Filters</span>
            {activeFilterCount > 0 ? (
              <span className={styles.filterBadge} aria-hidden="true">
                {activeFilterCount}
              </span>
            ) : null}
          </button>

          {hasResults ? (
            <SortSelect
              value={sort}
              onChange={(value) => setFilter('sort', value)}
              showRelevance={!!query}
            />
          ) : null}
        </div>
      ) : null}

      {hasActiveFilters ? (
        <FilterChips filters={filters} onRemoveFilter={removeFilter} onClearAll={clearAllFilters} />
      ) : null}

      {/* Reserves its line so the grid does not jump when the count arrives. Announced, because a
          filter changing the results is silent otherwise. */}
      <p className={styles.count} role="status">
        {hasResults ? describeCount(total ?? listings.length, query) : ''}
      </p>

      <div className={styles.layout} data-sidebar={sidebarOpen ? 'open' : undefined}>
        <FilterPanel
          filters={filters}
          onFilterChange={(key, value) =>
            setFilter(key, value as string | string[] | number | boolean | undefined)
          }
          onClearAll={clearAllFilters}
          activeFilterCount={activeFilterCount}
          resultCount={total}
          isOpen={sidebarOpen}
          isMobileOpen={sheetOpen}
          onMobileClose={() => setSheetOpen(false)}
          hideCategory={!!category}
        />
        <div className={styles.results}>
          {/* Cards title themselves with <h3>; this keeps the outline from skipping from the
              page's <h1> straight to them (audit A-M3). */}
          <h2 className="sr-only">Results</h2>
          <ResultsGrid
            // Search's LCP is the first card; a category page's is its hero (the one preload).
            preloadFirst={!category}
            listings={listings}
            isLoading={isLoading}
            hasMore={!!hasNextPage}
            isLoadingMore={isFetchingNextPage}
            onLoadMore={fetchNextPage}
            total={total}
            empty={
              hasActiveFilters ? (
                <EmptyState
                  headingLevel={3}
                  icon={<HiOutlineFilter />}
                  message="Nothing matches those filters"
                  description="Loosen a filter or two and the gear will come back."
                  ctaLabel="Clear all filters"
                  onCtaClick={clearAllFilters}
                />
              ) : (
                empty(query)
              )
            }
          />
        </div>
      </div>
    </div>
  );
}

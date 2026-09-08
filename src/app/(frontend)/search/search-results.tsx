'use client';

import { useEffect, useRef, useState } from 'react';
import { HiAdjustments, HiOutlineSearchCircle, HiOutlineFilter } from 'react-icons/hi';
import Pagination from '@/components/controls/pagination';
import EmptyState from '@/components/layout/empty-state';
import { useSearchFilters } from '@/features/listings/hooks/use-search-filters';
import {
  useSearchListingsInfinite,
  useTrackSearchSuggestion,
} from '@/features/listings/hooks/use-search';
import FilterPanel from '@/features/listings/components/filter-panel';
import FilterChips from '@/features/listings/components/filter-chips';
import ListingCard from '@/features/listings/components/listing-card';
import ListingGrid from '@/features/listings/components/listing-grid';
import ListingSkeleton from '@/features/listings/components/listing-skeleton';
import SortSelect from '@/features/listings/components/sort-select';
import styles from './search-results.module.scss';

export default function SearchResults() {
  const { filters, setFilter, removeFilter, clearAllFilters, hasActiveFilters, activeFilterCount } =
    useSearchFilters();
  const trackSuggestion = useTrackSearchSuggestion();
  const hasTracked = useRef(false);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const sort = filters.sort || (filters.q ? 'relevance' : 'newest');

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useSearchListingsInfinite({
      ...filters,
      sort,
    });

  const listings = data?.pages.flatMap((page) => page.listings) ?? [];
  const total = data?.pages[0]?.total;

  useEffect(() => {
    hasTracked.current = false;
  }, [filters.q]);

  useEffect(() => {
    if (filters.q && filters.q.length >= 2 && !hasTracked.current) {
      trackSuggestion.mutate(filters.q);
      hasTracked.current = true;
    }
  }, [filters.q]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSortChange = (value: string) => {
    setFilter('sort', value);
  };

  const handleFilterToggle = () => {
    // Desktop: toggle sidebar. Mobile: open full-screen panel.
    if (window.innerWidth >= 1000) {
      setFiltersOpen((prev) => !prev);
    } else {
      setMobileFiltersOpen(true);
    }
  };

  return (
    <div className={styles.container}>
      {/* Top filter bar */}
      <div className={styles.filterBar}>
        {/* aria-label is required, not redundant: .filterToggleLabel is display:none below md,
            so without it this button has no accessible name on mobile (axe button-name, WCAG 4.1.2). */}
        <button
          type="button"
          className={`${styles.filterToggle}${filtersOpen || mobileFiltersOpen ? ` ${styles.filterToggleActive}` : ''}`}
          onClick={handleFilterToggle}
          aria-expanded={filtersOpen}
          aria-controls="filter-sidebar"
          aria-label={filtersOpen ? 'Hide filters' : 'Show filters'}
        >
          <HiAdjustments aria-hidden="true" />
          <span className={styles.filterToggleLabel}>
            {filtersOpen ? 'Hide filters' : 'Show filters'}
          </span>
          {activeFilterCount > 0 && <span className={styles.filterBadge}>{activeFilterCount}</span>}
        </button>

        {hasActiveFilters && (
          <FilterChips
            filters={filters}
            onRemoveFilter={removeFilter}
            onClearAll={clearAllFilters}
          />
        )}

        <div className={styles.sortWrapper}>
          <SortSelect value={sort} onChange={handleSortChange} showRelevance={!!filters.q} />
        </div>
      </div>

      {/* Main layout with optional sidebar */}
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
        <div className={styles.content}>
          <div className={styles.header}>
            {/* The heading names the query; the count moved to Pagination's results counter, which
                is where the DS puts it and where it tracks what is actually on screen. */}
            <h1 className={styles.title}>
              {filters.q ? `Results for "${filters.q}"` : 'Search Results'}
            </h1>
          </div>

          {isLoading ? (
            <ListingGrid>
              <ListingSkeleton count={8} />
            </ListingGrid>
          ) : listings.length === 0 && hasActiveFilters ? (
            <EmptyState
              icon={<HiOutlineFilter />}
              message="Nothing matches those filters"
              description="Loosen a filter or two and the gear will come back."
              ctaLabel="Clear all filters"
              onCtaClick={clearAllFilters}
            />
          ) : listings.length === 0 ? (
            <EmptyState
              icon={<HiOutlineSearchCircle />}
              message={filters.q ? `Nothing turned up for "${filters.q}"` : 'Nothing to show yet'}
              description={
                filters.q
                  ? 'Try a broader term — "reel" finds more than a model number.'
                  : 'Search for a make, a model or a species, or browse a category.'
              }
              ctaLabel="Browse all listings"
              ctaHref="/"
            />
          ) : (
            <Pagination
              onLoadMore={fetchNextPage}
              hasMore={!!hasNextPage}
              isLoading={isFetchingNextPage}
              total={total}
              loaded={listings.length}
              endMessage="You've seen everything"
              renderLoading={() => (
                <ListingGrid>
                  <ListingSkeleton count={4} />
                </ListingGrid>
              )}
            >
              <ListingGrid>
                {listings.map((listing, index) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    priority={index === 0}
                    density="compact"
                  />
                ))}
              </ListingGrid>
            </Pagination>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { HiOutlineAdjustments, HiOutlineLocationMarker, HiOutlineSparkles } from 'react-icons/hi';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import EmptyState from '@/components/layout/empty-state';
import { FiltersDoodle } from '@/components/media/doodle/filters';
import FilterChips from '@/features/listings/components/filter-chips';
import SortSelect from '@/features/listings/components/sort-select';
import { US_STATES } from '@/features/listings/config/us-states';
import { useFacetCounts } from '@/features/listings/hooks/use-facet-counts';
import { useNearMe } from '@/features/listings/hooks/use-near-me';
import { usePriceHistogram } from '@/features/listings/hooks/use-price-histogram';
import {
  useRefreshSearchResults,
  useSearchListingsInfinite,
} from '@/features/listings/hooks/use-search';
import { useSearchFilters } from '@/features/listings/hooks/use-search-filters';
import { soleCategory } from '@/features/listings/services/facet-params';
import { resultsQueryFilters } from '@/features/listings/services/search-params';
import type { ListingCategory } from '@/features/listings/types/listing';
import type { SearchFilters, SearchNearBasis } from '@/features/listings/types/search';
import { buildFacetGroups } from '@/features/listings/utils/facet-groups';
import type { ProfileFacets } from '@/features/personalization/utils/profile-facets';
import { LG_MEDIA_QUERY, useMediaQuery } from '@/features/shared/hooks/use-media-query';
import { useSuppressSellBand } from '@/features/shell/hooks/use-suppress-sell-band';
import ResultsGrid from '.';
import styles from './filtered-results.module.scss';

// Closed on every first paint, so its code (every filter control and the price slider) is kept out
// of the page's first load and fetched when the Filters button is reached or pressed.
const loadFilterPanel = () => import('@/features/listings/components/filter-panel');
const FilterPanel = dynamic(loadFilterPanel, { ssr: false });
// Shown only inside the panel.
const NearMe = dynamic(() => import('@/features/listings/components/near-me'), { ssr: false });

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
  /**
   * What the visitor told the "Just for you" picker (`getBrowseViewer`), read from their cookie
   * by the server page. Non-null means there are picks to rank by: "For you" is then the default
   * order when browsing without a query. Null or absent: choosing "For you" leads to the picker.
   */
  profile?: ProfileFacets | null;
  /**
   * Where the visitor has said they are (`getViewerLocation`, less the coordinates): the state
   * "Near me" measures from. Null or absent: choosing "Near me" asks first.
   */
  viewerLocation?: SearchNearBasis | null;
}

/** The order in force, in the sentence "Showing … first". */
const SORT_PHRASES: Record<string, string> = {
  relevance: 'best matches',
  newest: 'most recent',
  price_asc: 'lowest price',
  price_desc: 'highest price',
  watched: 'most watched',
};

/** The "Just for you" questions on Home: where picks are made and changed. */
const PICKER_HREF = '/#home-for-you';

const stateName = (code: string) => US_STATES.find((state) => state.value === code)?.label ?? code;

const sameBuckets = (a: readonly number[] | undefined, b: readonly number[] | undefined) =>
  a === b || (!!a && !!b && a.length === b.length && a.every((count, i) => count === b[i]));

/**
 * Asks for the price slider's chart data and hands it up. Mounted only while the filters are in
 * view (the rail on a desktop, the open sheet on a phone), so a phone that never opens the sheet
 * never asks for the price distribution. It renders nothing: the panel beside it is the same
 * element before and after this mounts, so the rail the server sent is kept, not rebuilt, when a
 * desktop hydrates. The same picture handed up twice changes nothing.
 */
function PriceHistogramLoader({
  results,
  onBuckets,
}: {
  results: SearchFilters;
  onBuckets: Dispatch<SetStateAction<readonly number[] | undefined>>;
}) {
  const { data } = usePriceHistogram(results);
  const buckets = data?.buckets;
  useEffect(() => {
    onBuckets((shown) => (sameBuckets(shown, buckets) ? shown : buckets));
  }, [buckets, onBuckets]);
  return null;
}

/**
 * A grid of listings with everything that narrows it: the labeled Filters trigger, the
 * active-filter chips, the result count, the sort menu and the filter panel, all driven by the
 * URL.
 *
 * `/search` and every category page render this, so a category page filters exactly the way
 * search does (audit M1) instead of carrying a sort menu and nothing else.
 *
 * Nothing that narrows a result is shown above a result that has nothing in it: an empty category
 * gets no sort menu and no Filters button (audit P4). When a filter is what emptied it, the
 * trigger and the chips stay so the filter can be taken off.
 *
 * One "Clear all" is in view at a time: beside the chips, or, when the filters matched nothing,
 * the empty state's button (the chips then keep only their own remove controls). The rail never
 * repeats it.
 *
 * From lg the panel is a rail beside the grid, and it starts closed (the owner's call,
 * 2026-12-28): the page opens on five cards across the full column, and the Filters button brings
 * the rail in beside them. The chips in the toolbar say what is filtering either way. Nothing asks
 * for the rail's option counts or the price chart until someone opens it or heads for the button.
 *
 * Attribute filters (reel type, rod length, brand) belong to one category: the page's on a
 * category page, or the one the Category filter is narrowed to on search. Their option counts
 * are asked for once someone heads for the filters, and a corrected search is counted for the
 * words its results are for.
 *
 * A visitor's "Just for you" picks never filter this grid. They order it ("For you": what fits
 * first, then everything else, the default when browsing without a query), so a fuller profile
 * can only sharpen the top of the list and can never empty it.
 */
export default function FilteredResults({
  category,
  describeCount,
  empty,
  profile,
  viewerLocation,
}: FilteredResultsProps) {
  const {
    filters,
    setFilter,
    setFilters,
    removeFilter,
    clearAllFilters,
    hasActiveFilters,
    activeFilterCount,
  } = useSearchFilters({ exclude: category ? ['category'] : [], category });
  const isDesktop = useMediaQuery(LG_MEDIA_QUERY);
  const [railOpen, setRailOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [priceHistogram, setPriceHistogram] = useState<readonly number[]>();
  const toggleRef = useRef<HTMLButtonElement>(null);
  /** Set when the pointer or focus reaches the Filters button, so the counts are there on open. */
  const [filtersWanted, setFiltersWanted] = useState(false);
  const wantFilters = () => {
    setFiltersWanted(true);
    // A failed warm-up is not an error: opening the panel asks again.
    loadFilterPanel().catch(() => {});
  };
  const nearMe = useNearMe();
  const refreshResults = useRefreshSearchResults();
  const router = useRouter();

  const query = filters.q ?? '';
  // The same request the server page made for the first page of results (search-params.ts), so
  // the results it put in the cache are found under this key and nothing is fetched on mount.
  const requested = resultsQueryFilters(filters, category, { forYou: !!profile });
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

  // The rail belongs to the toolbar: an empty category shows neither.
  const railShown = railOpen && showToolbar;
  /** Someone can see the filters: the rail on a desktop, the open sheet below it. */
  const panelInView = isDesktop ? railShown : sheetOpen;

  const facetCategory = category ?? soleCategory(filters.category);
  const firstPage = data?.pages[0];
  const { data: counted } = useFacetCounts(
    firstPage?.correction ? { ...requested, q: firstPage.correction.query } : requested,
    panelInView || filtersWanted,
  );
  // The last counts stay up while the next load; ones for another category are not these groups'.
  const facetCounts = counted?.category === facetCategory ? counted : undefined;
  const facetGroups = buildFacetGroups(facetCategory, filters.facets, facetCounts?.counts);

  /* "Near me". `near` is on the page only when the server measured from somewhere, so the line
     below never claims an order the results are not in. */
  const near = sort === 'near' ? firstPage?.near : undefined;
  const knownState = nearMe.state ?? viewerLocation?.state ?? null;
  /* "For you". Like `near`, `forYou` is on the page only when the server ranked by the visitor's
     picks. It reorders and never removes: what fits comes first, everything else follows. */
  const forYou = sort === 'for_you' ? firstPage?.forYou : undefined;
  const personal = sort === 'near' || sort === 'for_you';
  const orderInForce = SORT_PHRASES[personal ? (query ? 'relevance' : 'newest') : sort];

  // The location was just found and saved: whatever is cached was ordered without it, and
  // nearest first is what the press asked for.
  useEffect(() => {
    if (nearMe.status !== 'found') return;
    refreshResults();
    setFilter('sort', 'near');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nearMe.status]);

  /** "Near me" from the sort menu: sort if there is somewhere to measure from, else ask. */
  const changeSort = (value: string) => {
    // "For you" with no picks yet: the three questions on Home are how to make some.
    if (value === 'for_you' && !profile) {
      router.push(PICKER_HREF);
      return;
    }
    if (value === 'near' && !knownState) {
      void nearMe.locate();
      return;
    }
    nearMe.dismiss();
    setFilter('sort', value);
  };

  /** "Use my location": sort from the stored place, or ask (again, once already sorted). */
  const sortNearMe = () => {
    if (knownState && sort !== 'near') setFilter('sort', 'near');
    else void nearMe.locate();
  };

  const needsLocation = sort === 'near' && settled && !near && !nearMe.isLocating;
  const forYouNote = !forYou
    ? ''
    : forYou.matched === 0
      ? `Nothing here fits your picks yet (${forYou.basis}), so this is ${orderInForce} first.`
      : forYou.matched >= (total ?? 0)
        ? `Sorted for you: everything here fits your picks (${forYou.basis}), closest fits first.`
        : `Sorted for you: ${forYou.matched} ${forYou.matched === 1 ? 'listing fits' : 'listings fit'} your picks (${forYou.basis}) and ${forYou.matched === 1 ? 'comes' : 'come'} first. Everything else follows.`;
  /** Where "Everything else" begins in the grid: only when the picks split the results in two. */
  const pickedCount =
    forYou && forYou.matched > 0 && forYou.matched < (total ?? 0) ? forYou.matched : undefined;
  const sortNote = forYouNote
    ? forYouNote
    : nearMe.isLocating
      ? 'Finding where you are…'
      : nearMe.status === 'failed'
        ? `${nearMe.message} Showing ${orderInForce} first.`
        : near
          ? `Sorted by distance from ${near.shared ? 'your location in ' : ''}${stateName(near.state)}. Listings give a state, not an address, so gear in ${stateName(near.state)} comes first, then the nearest states.`
          : needsLocation
            ? `Near Me needs to know where you are. Showing ${orderInForce} first until then.`
            : '';
  const locationNote =
    nearMe.status === 'failed'
      ? nearMe.message
      : near
        ? `Sorted by distance from ${stateName(near.state)}.`
        : knownState
          ? `Puts gear nearest ${stateName(knownState)} first.`
          : 'Puts the gear nearest you first.';

  // The number on the Filters button is the number of chips beside it: a price range is one
  // filter, though it is two params.
  const filterCount =
    activeFilterCount -
    (filters.price_min !== undefined && filters.price_max !== undefined ? 1 : 0);
  const filtersLabel = filterCount > 0 ? `Filters, ${filterCount} active` : 'Filters';
  const emptiedByFilters = settled && listings.length === 0 && hasActiveFilters;

  // A chip, or "Clear all", leaves the page the moment it is pressed. Focus goes to the Filters
  // button beside it instead of falling back to the top of the document.
  const refocusToggle = () => toggleRef.current?.focus({ preventScroll: true });

  const removeChip = (key: string, value?: string) => {
    // The price chip stands for two params; they go in one navigation or the second undoes the first.
    if (key === 'price') setFilters({ price_min: undefined, price_max: undefined });
    else removeFilter(key, value);
    refocusToggle();
  };

  const clearAll = () => {
    clearAllFilters();
    refocusToggle();
  };

  const panel = {
    filters,
    onFilterChange: setFilters,
    // Not `clearAll`: the sheet is a dialog and keeps focus inside itself.
    onClearAll: clearAllFilters,
    activeFilterCount,
    resultCount: total,
    isOpen: railShown,
    isMobileOpen: sheetOpen,
    onMobileClose: () => setSheetOpen(false),
    hideCategory: !!category,
    facetGroups,
    locationAction: (
      <NearMe
        active={!!near}
        isLocating={nearMe.isLocating}
        onPress={sortNearMe}
        note={locationNote}
        // The sheet covers the page's own line below; the rail sits beside it.
        live={sheetOpen}
      />
    ),
  };

  return (
    <div className={styles.root}>
      {/* One toolbar: Filters, the chips for what is on, the count and the sort. A single row
          from md; on a phone the chips and the count each take a line under the two controls.
          Beside an open rail it takes the rail's two columns, so the chips start on the grid's
          own left edge. */}
      <div className={styles.toolbar} data-rail={railShown ? 'open' : undefined}>
        {showToolbar ? (
          <button
            ref={toggleRef}
            type="button"
            className={styles.filterToggle}
            data-active={filterCount > 0 ? 'true' : undefined}
            onClick={() => (isDesktop ? setRailOpen((open) => !open) : setSheetOpen(true))}
            onPointerEnter={wantFilters}
            onFocus={wantFilters}
            aria-expanded={isDesktop ? railOpen : sheetOpen}
            aria-label={filtersLabel}
          >
            <HiOutlineAdjustments aria-hidden="true" />
            <span>Filters</span>
            {filterCount > 0 ? (
              <span className={styles.filterBadge} aria-hidden="true">
                {filterCount}
              </span>
            ) : null}
          </button>
        ) : null}

        <div className={styles.toolbarMain}>
          {hasActiveFilters ? (
            <div className={styles.chips}>
              <FilterChips
                filters={filters}
                onRemoveFilter={removeChip}
                onClearAll={clearAll}
                showClearAll={!emptiedByFilters}
                facetCategory={facetCategory}
              />
            </div>
          ) : null}

          {/* Reserves its line so the grid does not jump when the count arrives. Announced,
              because a filter changing the results is silent otherwise. */}
          <p className={styles.count} role="status">
            {hasResults ? describeCount(total ?? listings.length, query) : ''}
          </p>

          {hasResults ? (
            <div className={styles.sort}>
              <SortSelect
                value={sort}
                onChange={changeSort}
                showRelevance={!!query}
                showNearMe
                showForYou
              />
            </div>
          ) : null}
        </div>
      </div>

      <div className={styles.layout} data-rail={railShown ? 'open' : undefined}>
        {railShown || sheetOpen ? (
          <>
            {panelInView ? (
              <PriceHistogramLoader results={requested} onBuckets={setPriceHistogram} />
            ) : null}
            <FilterPanel {...panel} priceHistogram={priceHistogram} />
          </>
        ) : null}
        <div className={styles.results}>
          {/* What order this is and where it is measured from, or why it is not the one asked
              for. Announced, because a sort that silently did something else is a lie. */}
          <div className={styles.sortNote} data-shown={sortNote ? 'true' : undefined}>
            {forYouNote ? (
              <HiOutlineSparkles aria-hidden="true" />
            ) : sortNote ? (
              <HiOutlineLocationMarker aria-hidden="true" />
            ) : null}
            <p role="status">{sortNote}</p>
            {forYouNote ? (
              <Link href={PICKER_HREF} className={styles.textAction}>
                Change Your Picks
              </Link>
            ) : needsLocation ? (
              <button type="button" className={styles.textAction} onClick={sortNearMe}>
                Use My Location
              </button>
            ) : null}
          </div>
          {/* Cards title themselves with <h3>; this keeps the outline from skipping from the
              page's <h1> straight to them (audit A-M3). */}
          <h2 className="sr-only">Results</h2>
          <ResultsGrid
            // The first card's photo is the largest thing on a results page, search and category
            // alike (the category header's photo is a small frame): it is the route's one preload.
            preloadFirst
            listings={listings}
            picked={pickedCount}
            isLoading={isLoading}
            hasMore={!!hasNextPage}
            isLoadingMore={isFetchingNextPage}
            onLoadMore={fetchNextPage}
            total={total}
            empty={
              hasActiveFilters ? (
                <EmptyState
                  headingLevel={3}
                  icon={<FiltersDoodle />}
                  message="Nothing Matches Those Filters"
                  description="Loosen a filter or two and the gear will come back."
                  ctaLabel="Clear All Filters"
                  onCtaClick={clearAll}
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

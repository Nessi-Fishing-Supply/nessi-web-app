'use client';

import { useMemo, useState } from 'react';

import Button from '@/components/controls/button';
import FilterOptionList from '@/components/controls/filter-option-list';
import FacetFilter from '@/features/listings/components/facet-filter';
import FilterChip from '@/features/listings/components/filter-chip';
import FilterChips from '@/features/listings/components/filter-chips';
import FilterPanel, { type FilterPatch } from '@/features/listings/components/filter-panel';
import ListingCard from '@/features/listings/components/listing-card';
import NearMe from '@/features/listings/components/near-me';
import PriceRangeFilter from '@/features/listings/components/price-range-filter';
import SearchCorrectionNotice from '@/features/listings/components/search-correction-notice';
import type { SearchFilters } from '@/features/listings/types/search';
import { buildFacetGroups } from '@/features/listings/utils/facet-groups';

import { shelf } from './listing-card-showcase';
import { Card, Specimen } from './specimen';
import styles from './components.module.scss';

/**
 * Browse: the filter rail and everything that sits around a page of results. Every piece is the
 * component search and the category pages render; the counts, the price chart and the "found
 * near" line are made up, and nothing here runs a search.
 */

const START: SearchFilters = {
  category: ['reels'],
  condition: ['like_new'],
  price_min: 5000,
  price_max: 40000,
  free_shipping: true,
  facets: { reel_type: ['spinning'], brand: ['Shimano'] },
};

/** Listings per facet choice, as the facet counts endpoint returns them for Reels. */
const FACET_COUNTS: Record<string, Record<string, number>> = {
  reel_type: { spinning: 41, baitcasting: 27, fly: 12, conventional: 9, spincast: 4, trolling: 3 },
  brand: { Shimano: 23, Daiwa: 18, Penn: 14, 'Abu Garcia': 11, Okuma: 7, "Lew's": 5, Pflueger: 4 },
  size: { '1000': 6, '2500': 19, '3000': 12, '4000': 8 },
  hand: { left: 14, right: 22, switchable: 51 },
  gear_ratio: { 'under-6': 21, '6-7': 38, '7-8': 24, '8-plus': 9 },
};

/** Listings per price band, one bar per stop of the price scale. */
const PRICE_HISTOGRAM = [2, 5, 9, 14, 18, 22, 26, 31, 27, 22, 17, 13, 10, 8, 6, 4, 3, 2, 1, 1];

const RAIL_KEYS = [
  'category',
  'condition',
  'price_min',
  'price_max',
  'location_state',
  'free_shipping',
] as const;
type RailKey = (typeof RAIL_KEYS)[number];

const isRailKey = (key: string): key is RailKey => (RAIL_KEYS as readonly string[]).includes(key);

/** What the results page does with a patch from the rail, kept in memory instead of the URL. */
function applyPatch(filters: SearchFilters, patch: FilterPatch): SearchFilters {
  const next: Record<string, unknown> = { ...filters };
  const facets: Record<string, string[]> = { ...(filters.facets ?? {}) };

  for (const [key, value] of Object.entries(patch)) {
    if (isRailKey(key)) {
      const empty =
        value === undefined || value === false || (Array.isArray(value) && !value.length);
      if (empty) delete next[key];
      else next[key] = value;
    } else if (Array.isArray(value) && value.length > 0) {
      facets[key] = value;
    } else if (value === true || (typeof value === 'string' && value)) {
      facets[key] = [value === true ? 'yes' : value];
    } else {
      delete facets[key];
    }
  }
  return { ...(next as SearchFilters), facets };
}

function removeFilter(filters: SearchFilters, key: string, value?: string): SearchFilters {
  if (key === 'price') return applyPatch(filters, { price_min: undefined, price_max: undefined });
  const current = isRailKey(key) ? filters[key] : filters.facets?.[key];
  if (Array.isArray(current) && value !== undefined) {
    return applyPatch(filters, { [key]: (current as string[]).filter((v) => v !== value) });
  }
  return applyPatch(filters, { [key]: undefined });
}

function countActive(filters: SearchFilters): number {
  const facetValues = Object.values(filters.facets ?? {}).reduce((n, v) => n + v.length, 0);
  return (
    (filters.category?.length ?? 0) +
    (filters.condition?.length ?? 0) +
    (filters.price_min !== undefined || filters.price_max !== undefined ? 1 : 0) +
    (filters.location_state ? 1 : 0) +
    (filters.free_shipping ? 1 : 0) +
    facetValues
  );
}

export default function BrowseShowcase() {
  const [filters, setFilters] = useState<SearchFilters>(START);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [near, setNear] = useState<'idle' | 'locating' | 'active'>('idle');
  const [conditions, setConditions] = useState<string[]>(['like_new']);
  const [price, setPrice] = useState<{ min?: number; max?: number }>({ min: 5000, max: 40000 });

  const facetGroups = useMemo(
    () => buildFacetGroups('reels', filters.facets, FACET_COUNTS),
    [filters.facets],
  );
  const typeGroup = facetGroups.find((group) => group.kind === 'options');
  const [typeChoice, setTypeChoice] = useState<string[]>(['spinning']);

  const pressNear = () => {
    if (near !== 'idle') return setNear('idle');
    setNear('locating');
    window.setTimeout(() => setNear('active'), 900);
  };

  return (
    <>
      <Card label="FilterPanel · The Whole Rail, as on the Reels Category">
        <Specimen
          label="The Category's Own Groups, the Price Chart, Near Me, and the Switches"
          note="Fed as the Reels page feeds it: the category's attribute groups with their counts (Type and Brand lead, the rest follow Price), a price chart, and the Near Me action in Location. It is live: tick, slide and switch, and the chips beside it follow. From 1024px it is this rail; below that the same component is the full-screen filter sheet, opened by the button."
        >
          <div className={styles.railStage}>
            <div className={styles.railColumn}>
              <div className={styles.railOpener}>
                <Button variant="secondary" outline onClick={() => setSheetOpen(true)}>
                  Open the Filter Sheet
                </Button>
              </div>
              <FilterPanel
                filters={filters}
                onFilterChange={(patch) => setFilters((current) => applyPatch(current, patch))}
                onClearAll={() => setFilters({})}
                activeFilterCount={countActive(filters)}
                resultCount={97}
                isOpen
                isMobileOpen={sheetOpen}
                onMobileClose={() => setSheetOpen(false)}
                hideCategory
                priceHistogram={PRICE_HISTOGRAM}
                facetGroups={facetGroups}
                locationAction={
                  <NearMe
                    active={near === 'active'}
                    isLocating={near === 'locating'}
                    onPress={pressNear}
                    note={
                      near === 'active'
                        ? 'Nearest first, measured from Minnesota.'
                        : 'Sorts the results nearest first. We ask your browser once.'
                    }
                  />
                }
              />
            </div>

            <div className={styles.railResults}>
              <SearchCorrectionNotice
                correction={{ query: 'reels', original: 'reell', category: 'reels' }}
                insteadHref="/search?q=reell&exact=true"
              />
              <FilterChips
                filters={filters}
                onRemoveFilter={(key, value) =>
                  setFilters((current) => removeFilter(current, key, value))
                }
                onClearAll={() => setFilters({})}
                facetCategory="reels"
              />
              <div className={styles.railCards}>
                {shelf('rail', 4).map((listing) => (
                  <ListingCard key={listing.id} listing={listing} layout="results" />
                ))}
              </div>
              <p className={styles.specimenNote}>
                Top to bottom: SearchCorrectionNotice, FilterChips, then results in the card&apos;s
                `results` layout. The chips name their group (&quot;Type: Spinning&quot;) and carry
                the page&apos;s one Clear All; the rail does not repeat it. The cards here are
                fixed: they do not react to the rail.
              </p>
            </div>
          </div>
        </Specimen>
      </Card>

      <Card label="The Rail's Pieces, One at a Time">
        <div className={styles.specimenGrid}>
          <Specimen
            label="FilterOptionList · With Counts"
            note="The checkbox list every group uses. A count sits at the end of its row; a long list keeps six and puts the rest behind Show More."
          >
            <div className={styles.railWidth}>
              <FilterOptionList
                legend="Filter by Condition"
                options={[
                  { value: 'new_with_tags', label: 'New with Tags' },
                  { value: 'new_without_tags', label: 'New Without Tags' },
                  { value: 'like_new', label: 'Like New' },
                  { value: 'good', label: 'Good' },
                  { value: 'fair', label: 'Fair' },
                  { value: 'poor', label: 'Poor / For Parts' },
                ]}
                selected={conditions}
                onChange={setConditions}
                counts={{ new_with_tags: 8, new_without_tags: 5, like_new: 31, good: 38, fair: 12 }}
              />
            </div>
          </Specimen>

          <Specimen
            label="FacetFilter · One Attribute Group"
            note="A category's own filter (reel type, rod length, brand): the same list, fed the facet's choices and how many listings carry each."
          >
            <div className={styles.railWidth}>
              {typeGroup ? (
                <FacetFilter
                  group={{ ...typeGroup, selected: typeChoice }}
                  onChange={setTypeChoice}
                />
              ) : null}
            </div>
          </Specimen>

          <Specimen
            label="PriceRangeFilter · Two Thumbs Under a Chart"
            note="The bars are how many listings sit in each price band. The range reads out while a thumb moves and is only applied when it is let go. Each thumb is a real slider: arrows, Page Up and Down, Home and End."
          >
            <div className={styles.railWidth}>
              <PriceRangeFilter
                min={price.min}
                max={price.max}
                histogram={PRICE_HISTOGRAM}
                onChange={(patch) =>
                  setPrice((current) => ({
                    min: 'price_min' in patch ? patch.price_min : current.min,
                    max: 'price_max' in patch ? patch.price_max : current.max,
                  }))
                }
              />
            </div>
          </Specimen>

          <Specimen
            label="NearMe · Resting, Asking, and On"
            note="The only control that asks the browser where the visitor is. The line under it says what it does, then where distance is measured from."
          >
            <div className={`${styles.railWidth} ${styles.stack}`}>
              <NearMe
                active={false}
                isLocating={false}
                onPress={() => {}}
                note="Sorts the results nearest first. We ask your browser once."
              />
              <NearMe active={false} isLocating onPress={() => {}} note="Finding where you are…" />
              <NearMe
                active
                isLocating={false}
                onPress={() => {}}
                note="Nearest first, measured from Minnesota."
              />
            </div>
          </Specimen>
        </div>

        <Specimen
          label="FilterChip · One Applied Filter"
          note="Even padding either side of the label, and a remove control that is a 44px target on a phone."
        >
          <div className={styles.pillRow}>
            <FilterChip label="Reels" onRemove={() => {}} />
            <FilterChip label="Like New" onRemove={() => {}} />
            <FilterChip label="$50 to $400" onRemove={() => {}} />
            <FilterChip label="Type: Spinning" onRemove={() => {}} />
            <FilterChip label="Free Shipping" onRemove={() => {}} />
          </div>
        </Specimen>
      </Card>
    </>
  );
}

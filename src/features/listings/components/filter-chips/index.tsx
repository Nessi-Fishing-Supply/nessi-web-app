'use client';

import type { SearchFilters } from '../../types/search';
import type { ListingCategory } from '../../types/listing';
import { getCategoryLabel } from '../../constants/category';
import { CONDITION_TIERS } from '../../constants/condition';
import { US_STATES } from '../../config/us-states';
import { describePriceFilter } from '../../utils/price-scale';
import { facetChips } from '../../utils/facet-groups';
import FilterChip from '../filter-chip';
import styles from './filter-chips.module.scss';

interface FilterChipsProps {
  filters: SearchFilters;
  /** `key` is the URL param, or `'price'` for the price range (its two params go together). */
  onRemoveFilter: (key: string, value?: string) => void;
  onClearAll: () => void;
  /**
   * The page's one "Clear all". Left out when something else in view already offers it: the
   * empty state of a filter that matched nothing carries it as its button.
   */
  showClearAll?: boolean;
  /**
   * The category the attribute filters belong to (the category page's, or the one search is
   * narrowed to), so a chip can name its group: "Type: Spinning", "Length: 6 to 7 ft".
   */
  facetCategory?: ListingCategory | null;
}

const LISTING_TYPE_LABELS: Record<string, string> = {
  used: 'Used',
  custom: 'Custom / Handmade',
  new: 'New',
};

function getConditionLabel(value: string): string {
  return CONDITION_TIERS.find((t) => t.value === value)?.label ?? value;
}

function getStateLabel(code: string): string {
  return US_STATES.find((s) => s.value === code)?.label ?? code;
}

/**
 * The filters that are on, each a chip that takes itself off, followed by the one "Clear all".
 * It sits here, beside the things it clears, and nowhere else on the page: the filter rail does
 * not repeat it.
 *
 * On a phone the chips are one row that scrolls sideways with "Clear all" held at its end; from
 * md they wrap, and "Clear all" follows the last chip.
 */
export default function FilterChips({
  filters,
  onRemoveFilter,
  onClearAll,
  showClearAll = true,
  facetCategory = null,
}: FilterChipsProps) {
  const chips: { key: string; value?: string; label: string }[] = [];

  filters.category?.forEach((cat) => {
    chips.push({ key: 'category', value: cat, label: getCategoryLabel(cat as ListingCategory) });
  });

  chips.push(...facetChips(facetCategory, filters.facets));

  filters.condition?.forEach((cond) => {
    chips.push({ key: 'condition', value: cond, label: getConditionLabel(cond) });
  });

  if (filters.price_min !== undefined || filters.price_max !== undefined) {
    chips.push({ key: 'price', label: describePriceFilter(filters.price_min, filters.price_max) });
  }

  if (filters.location_state) {
    chips.push({ key: 'location_state', label: getStateLabel(filters.location_state) });
  }

  if (filters.free_shipping) {
    chips.push({ key: 'free_shipping', label: 'Free Shipping' });
  }

  filters.species?.forEach((sp) => {
    chips.push({ key: 'species', value: sp, label: sp.charAt(0).toUpperCase() + sp.slice(1) });
  });

  filters.listing_type?.forEach((lt) => {
    chips.push({ key: 'listing_type', value: lt, label: LISTING_TYPE_LABELS[lt] ?? lt });
  });

  if (chips.length === 0) return null;

  return (
    <div className={styles.container} role="group" aria-label="Active Filters">
      <div className={styles.chips}>
        {chips.map((chip, i) => (
          <FilterChip
            key={`${chip.key}-${chip.value ?? i}`}
            label={chip.label}
            onRemove={() => onRemoveFilter(chip.key, chip.value)}
          />
        ))}
      </div>
      {showClearAll ? (
        <button className={styles.clearAll} onClick={onClearAll} type="button">
          Clear All<span className="sr-only"> Filters</span>
        </button>
      ) : null}
    </div>
  );
}

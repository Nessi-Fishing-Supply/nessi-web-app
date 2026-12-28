'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import ReactDOM from 'react-dom';
import { HiChevronDown, HiOutlineX } from 'react-icons/hi';
import type { SearchFilters } from '../../types/search';
import type { ListingCategory, ListingCondition } from '../../types/listing';
import CategoryFilter from '../category-filter';
import ConditionFilter from '../condition-filter';
import PriceRangeFilter from '../price-range-filter';
import StateFilter from '../state-filter';
import BooleanFilter from '../boolean-filter';
import FacetFilter from '../facet-filter';
import type { FacetGroupView } from '../../utils/facet-groups';
import styles from './filter-panel.module.scss';
import Button from '@/components/controls/button';
import { useOverlay } from '@/features/shared/hooks/use-overlay';
import { countLabel } from '@/features/shared/utils/format';

/**
 * The params the panel writes. A key that is present and `undefined` removes its param. An
 * attribute filter writes its own param (`reel_type`, `brand`); an empty list removes it.
 */
export type FilterPatch = Partial<
  Pick<
    SearchFilters,
    'category' | 'condition' | 'price_min' | 'price_max' | 'location_state' | 'free_shipping'
  >
> & { [facetParam: string]: string | string[] | number | boolean | undefined };

interface FilterPanelProps {
  filters: SearchFilters;
  /** One navigation per call, however many params it carries (a price range is two). */
  onFilterChange: (patch: FilterPatch) => void;
  onClearAll: () => void;
  activeFilterCount: number;
  resultCount: number | undefined;
  /** The desktop rail (shown from lg). */
  isOpen: boolean;
  /** The sheet (phones and tablets). */
  isMobileOpen: boolean;
  onMobileClose: () => void;
  /** A category page is already one category: the Category group would only lead off it. */
  hideCategory?: boolean;
  /** Listings per price band for the price slider's chart; the bars are flat until it arrives. */
  priceHistogram?: readonly number[];
  /**
   * The attribute groups of the category in view (`buildFacetGroups`): reel type, rod length,
   * brand. The leading ones sit above Condition, the rest after Price, a yes/no among the
   * switches.
   */
  facetGroups?: readonly FacetGroupView[];
  /** Rendered in the Location group above the state list: the "Use my location" action. */
  locationAction?: ReactNode;
}

/** The sheet's apply button. "Show 1 results" is what it used to say. */
function showResultsLabel(count: number | undefined): string {
  if (count === undefined) return 'Show Results';
  return `Show ${countLabel(count, 'Result')}`;
}

/** Categories shown before "Show more"; the six conditions always fit. */
const CATEGORY_CAP = 6;

interface GroupProps {
  title: string;
  /** How many options are chosen inside, shown on the header so a closed group still says so. */
  selected?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * One filter: a header that opens and closes it, and its control. Whether it starts open is
 * decided once, when it first shows: a group must not snap shut under the shopper when they
 * clear it.
 */
function Group({ title, selected = 0, defaultOpen = true, children }: GroupProps) {
  const [open] = useState(defaultOpen);
  return (
    <details className={styles.group} open={open}>
      <summary className={styles.groupTitle}>
        {title}
        {selected > 0 ? (
          <span className={styles.groupCount}>
            <span aria-hidden="true">{selected}</span>
            <span className="sr-only">, {selected} selected</span>
          </span>
        ) : null}
        <HiChevronDown className={styles.chevron} aria-hidden="true" />
      </summary>
      <div className={styles.groupBody}>{children}</div>
    </details>
  );
}

/**
 * Everything that narrows a results grid, in two presentations of the same groups: a rail beside
 * the grid from lg, and a sheet below it (the design system's "Mobile: bottom sheet. Desktop:
 * sidebar drawer", docs/design/v1/components/extraction.md, Filter Panel).
 *
 * The rail has no heading and no "Clear all" of its own. The Filters button that opens it sits
 * directly above and names it, and the one "Clear all" is beside the active-filter chips. The
 * sheet covers those chips, so it carries its own in its footer, next to "Show N results".
 *
 * Filters apply as they are changed (each one is a URL change), so the sheet's button only closes
 * it; its label is the live result count.
 */
export default function FilterPanel({
  filters,
  onFilterChange,
  onClearAll,
  activeFilterCount,
  resultCount,
  isOpen,
  isMobileOpen,
  onMobileClose,
  hideCategory = false,
  priceHistogram,
  facetGroups = [],
  locationAction,
}: FilterPanelProps) {
  const titleId = useId();
  const applyRef = useRef<HTMLButtonElement>(null);

  // Focus capture and restoration, the Tab trap, Escape, the outside-press dismiss, the scroll
  // lock and the portal target, shared with every other dialog surface.
  const { containerRef, portalTarget } = useOverlay<HTMLDivElement>({
    isOpen: isMobileOpen,
    onClose: onMobileClose,
  });

  // Location starts closed unless a state is already chosen. Decided once: a group must not snap
  // shut under the shopper when they clear it.
  const [locationOpen] = useState(() => !!filters.location_state);

  const optionGroups = facetGroups.filter((group) => group.kind === 'options');
  const switches = facetGroups.filter((group) => group.kind === 'boolean');

  /** A category's first groups open; the rest wait closed unless something in them is chosen. */
  const facetGroup = (group: FacetGroupView) => (
    <Group
      key={group.param}
      title={group.label}
      selected={group.selected.length}
      defaultOpen={group.lead || group.selected.length > 0}
    >
      <FacetFilter
        group={group}
        onChange={(selected) => onFilterChange({ [group.param]: selected })}
      />
    </Group>
  );

  const groups = (
    <>
      {hideCategory ? null : (
        <Group title="Category" selected={filters.category?.length}>
          <CategoryFilter
            selected={(filters.category ?? []) as ListingCategory[]}
            onChange={(category) => onFilterChange({ category })}
            collapseAfter={CATEGORY_CAP}
          />
        </Group>
      )}

      {optionGroups.filter((group) => group.lead).map(facetGroup)}

      <Group title="Condition" selected={filters.condition?.length}>
        <ConditionFilter
          selected={(filters.condition ?? []) as ListingCondition[]}
          onChange={(condition) => onFilterChange({ condition })}
        />
      </Group>

      <Group title="Price">
        <PriceRangeFilter
          min={filters.price_min}
          max={filters.price_max}
          onChange={(range) => onFilterChange({ ...range })}
          histogram={priceHistogram}
        />
      </Group>

      {optionGroups.filter((group) => !group.lead).map(facetGroup)}

      <Group title="Location" defaultOpen={locationOpen}>
        {locationAction}
        <StateFilter
          value={filters.location_state}
          onChange={(location_state) => onFilterChange({ location_state })}
        />
      </Group>

      {/* Every filter that is one on/off choice is a switch row, and they sit together as a set.
          Free shipping is the only one the search applies today. */}
      <div className={styles.toggles} role="group" aria-label="More Filters">
        <BooleanFilter
          label="Free Shipping"
          checked={filters.free_shipping ?? false}
          onChange={(free_shipping) => onFilterChange({ free_shipping })}
        />
        {switches.map((group) => (
          <BooleanFilter
            key={group.param}
            label={group.label}
            checked={group.selected.length > 0}
            onChange={(on) => onFilterChange({ [group.param]: on ? ['yes'] : [] })}
          />
        ))}
      </div>

      {/* Species and Listing Type are not offered: the search route accepts both params and
          ignores them, because no column backs either yet (docs/launch-checklist.md). Their
          components stay in place for the day one does. */}
    </>
  );

  const clearFromSheet = () => {
    onClearAll();
    // The button disables itself once nothing is left to clear; keep focus on a live control.
    applyRef.current?.focus();
  };

  return (
    <>
      {isOpen && (
        <aside className={styles.rail} role="region" aria-label="Filters">
          {/* Named for the outline and for heading navigation; the Filters button above the rail
              is its visible label, so a second "Filters" is not drawn here. */}
          <h2 className="sr-only">Filters</h2>
          {groups}
        </aside>
      )}

      {isMobileOpen &&
        portalTarget &&
        ReactDOM.createPortal(
          <div className={styles.scrim}>
            <div
              className={styles.sheet}
              ref={containerRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
            >
              <div className={styles.grabber} aria-hidden="true" />
              <div className={styles.sheetHeader}>
                <h2 id={titleId} className={styles.sheetTitle}>
                  Filters
                </h2>
                <Button
                  variant="quiet"
                  iconOnly
                  className={styles.close}
                  onClick={onMobileClose}
                  ariaLabel="Close Filters"
                >
                  <HiOutlineX aria-hidden="true" />
                </Button>
              </div>
              <div className={styles.sheetBody}>{groups}</div>
              <div className={styles.sheetFooter}>
                {/* The page's own count is behind this dialog; a change made in here is announced
                    in here. */}
                <p role="status" className="sr-only">
                  {resultCount === undefined ? '' : countLabel(resultCount, 'result')}
                </p>
                <Button variant="ghost" onClick={clearFromSheet} disabled={activeFilterCount === 0}>
                  Clear All
                </Button>
                <Button ref={applyRef} onClick={onMobileClose}>
                  {showResultsLabel(resultCount)}
                </Button>
              </div>
            </div>
          </div>,
          portalTarget,
        )}
    </>
  );
}

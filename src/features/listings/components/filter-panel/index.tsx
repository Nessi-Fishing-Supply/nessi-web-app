'use client';

import { useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import type { SearchFilters } from '../../types/search';
import type { ListingCategory, ListingCondition } from '../../types/listing';
import CategoryFilter from '../category-filter';
import ConditionFilter from '../condition-filter';
import PriceRangeFilter from '../price-range-filter';
import StateFilter from '../state-filter';
import BooleanFilter from '../boolean-filter';
import styles from './filter-panel.module.scss';
import Button from '@/components/controls/button';
import { countLabel } from '@/features/shared/utils/format';

interface FilterPanelProps {
  filters: SearchFilters;
  onFilterChange: (key: string, value: unknown) => void;
  onClearAll: () => void;
  activeFilterCount: number;
  resultCount: number | undefined;
  isOpen: boolean;
  isMobileOpen: boolean;
  onMobileClose: () => void;
  /** A category page is already one category: the Category group would only lead off it. */
  hideCategory?: boolean;
}

/** The mobile sheet's apply button. "Show 1 results" is what it used to say. */
function showResultsLabel(count: number | undefined): string {
  if (count === undefined) return 'Show results';
  return `Show ${countLabel(count, 'result')}`;
}

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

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
}: FilterPanelProps) {
  const mobileRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  // Store trigger element and lock scroll on mobile open
  useEffect(() => {
    if (isMobileOpen) {
      triggerRef.current = document.activeElement as HTMLElement;
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => mobileRef.current?.focus());
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileOpen]);

  // Restore focus when mobile closes
  useEffect(() => {
    if (!isMobileOpen && triggerRef.current) {
      triggerRef.current.focus();
      triggerRef.current = null;
    }
  }, [isMobileOpen]);

  // Escape key + focus trap for mobile
  useEffect(() => {
    if (!isMobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onMobileClose();
        return;
      }

      if (event.key === 'Tab' && mobileRef.current) {
        const focusable = mobileRef.current.querySelectorAll(FOCUSABLE_SELECTOR);
        if (focusable.length === 0) return;

        const first = focusable[0] as HTMLElement;
        const last = focusable[focusable.length - 1] as HTMLElement;

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onMobileClose]);

  const filterContent = (
    <>
      {activeFilterCount > 0 && (
        <button className={styles.clearAll} onClick={onClearAll} type="button">
          Clear all filters
        </button>
      )}

      {hideCategory ? null : (
        <details className={styles.group} open>
          <summary className={styles.groupTitle}>Category</summary>
          <CategoryFilter
            selected={(filters.category ?? []) as ListingCategory[]}
            onChange={(val) => onFilterChange('category', val)}
          />
        </details>
      )}

      <details className={styles.group} open>
        <summary className={styles.groupTitle}>Condition</summary>
        <ConditionFilter
          selected={(filters.condition ?? []) as ListingCondition[]}
          onChange={(val) => onFilterChange('condition', val)}
        />
      </details>

      <details className={styles.group} open>
        <summary className={styles.groupTitle}>Price</summary>
        <PriceRangeFilter
          min={filters.price_min}
          max={filters.price_max}
          onChangeMin={(val) => onFilterChange('price_min', val)}
          onChangeMax={(val) => onFilterChange('price_max', val)}
        />
      </details>

      <details className={styles.group}>
        <summary className={styles.groupTitle}>Location</summary>
        <StateFilter
          value={filters.location_state}
          onChange={(val) => onFilterChange('location_state', val)}
        />
      </details>

      <div className={styles.toggleGroup}>
        <BooleanFilter
          label="Free shipping"
          checked={filters.free_shipping ?? false}
          onChange={(val) => onFilterChange('free_shipping', val)}
        />
      </div>

      {/* Species and Listing Type are not offered: the search route accepts both params and
          ignores them, because no column backs either yet (docs/launch-checklist.md). Their
          components stay in place for the day one does. */}
    </>
  );

  return (
    <>
      {/* Desktop sidebar — visibility controlled by parent via isOpen */}
      {isOpen && (
        <aside className={styles.sidebar} role="region" aria-label="Filters">
          <h2 className={styles.sidebarTitle}>Filters</h2>
          {filterContent}
        </aside>
      )}

      {/* Mobile full-screen filter panel */}
      {isMobileOpen &&
        ReactDOM.createPortal(
          <div
            className={styles.mobileOverlay}
            ref={mobileRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Filters"
          >
            <div className={styles.mobileHeader}>
              <h2 className={styles.mobileTitle}>Filters</h2>
              <Button variant="ghost" size="sm" onClick={onClearAll}>
                Reset
              </Button>
            </div>
            <div className={styles.mobileBody}>{filterContent}</div>
            <div className={styles.mobileFooter}>
              <Button fullWidth onClick={onMobileClose}>
                {showResultsLabel(resultCount)}
              </Button>
            </div>
          </div>,
          document.getElementById('modal-root') as HTMLElement,
        )}
    </>
  );
}

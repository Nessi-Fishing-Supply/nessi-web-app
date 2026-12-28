'use client';

import { HiChevronDown, HiOutlineSwitchVertical } from 'react-icons/hi';
import styles from './sort-select.module.scss';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Most Recent' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'watched', label: 'Most Watched' },
] as const;

interface SortSelectProps {
  value: string;
  onChange: (value: string) => void;
  showRelevance?: boolean;
  /** Offer "Near me" (nearest state first). Only the results grid can honor it. */
  showNearMe?: boolean;
  /** Offer "For you" (what fits the visitor's picks first). Only the results grid can honor it. */
  showForYou?: boolean;
}

/**
 * The sort menu: one pill, the Filters button's twin, holding its own label and a native select
 * (the phone's own picker, and a real listbox to a keyboard and a screen reader). On a phone the
 * words "Sort by" give way to a sort glyph so the pill fits beside Filters; either way they are
 * the select's name.
 */
export default function SortSelect({
  value,
  onChange,
  showRelevance = false,
  showNearMe = false,
  showForYou = false,
}: SortSelectProps) {
  return (
    <div className={styles.pill}>
      <HiOutlineSwitchVertical className={styles.glyph} aria-hidden="true" />
      <span className={styles.label} aria-hidden="true">
        Sort By
      </span>
      <select
        id="sort-select"
        aria-label="Sort By"
        className={styles.select}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {showForYou && <option value="for_you">For You</option>}
        {showRelevance && <option value="relevance">Relevance</option>}
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {showNearMe && <option value="near">Near Me</option>}
      </select>
      <HiChevronDown className={styles.chevron} aria-hidden="true" />
    </div>
  );
}

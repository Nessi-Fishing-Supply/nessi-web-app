'use client';

import FilterOptionList from '@/components/controls/filter-option-list';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import type { ListingCategory } from '@/features/listings/types/listing';

interface CategoryFilterProps {
  selected: ListingCategory[];
  onChange: (selected: ListingCategory[]) => void;
  counts?: Partial<Record<ListingCategory, number>>;
  /** Show this many categories and put the rest behind "Show more". */
  collapseAfter?: number;
}

export default function CategoryFilter({
  selected,
  onChange,
  counts,
  collapseAfter,
}: CategoryFilterProps) {
  return (
    <FilterOptionList
      legend="Filter by Category"
      options={LISTING_CATEGORIES}
      selected={selected}
      onChange={onChange}
      counts={counts}
      collapseAfter={collapseAfter}
    />
  );
}

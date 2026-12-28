'use client';

import FilterOptionList from '@/components/controls/filter-option-list';

const LISTING_TYPES = [
  { value: 'used', label: 'Used' },
  { value: 'custom', label: 'Custom / Handmade' },
  { value: 'new', label: 'New' },
];

interface ListingTypeFilterProps {
  selected: string[];
  onChange: (selected: string[]) => void;
}

export default function ListingTypeFilter({ selected, onChange }: ListingTypeFilterProps) {
  return (
    <FilterOptionList
      legend="Filter by Listing Type"
      options={LISTING_TYPES}
      selected={selected}
      onChange={onChange}
    />
  );
}

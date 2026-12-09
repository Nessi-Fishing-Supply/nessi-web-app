'use client';

import FilterOptionList from '@/components/controls/filter-option-list';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import type { ListingCondition } from '@/features/listings/types/listing';

interface ConditionFilterProps {
  selected: ListingCondition[];
  onChange: (selected: ListingCondition[]) => void;
  counts?: Partial<Record<ListingCondition, number>>;
}

export default function ConditionFilter({ selected, onChange, counts }: ConditionFilterProps) {
  return (
    <FilterOptionList
      legend="Filter by condition"
      options={CONDITION_TIERS}
      selected={selected}
      onChange={onChange}
      counts={counts}
    />
  );
}

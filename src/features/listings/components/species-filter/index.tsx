'use client';

import FilterOptionList from '@/components/controls/filter-option-list';
import { SPECIES_LIST } from '@/features/listings/config/species';

interface SpeciesFilterProps {
  selected: string[];
  onChange: (selected: string[]) => void;
  counts?: Partial<Record<string, number>>;
}

export default function SpeciesFilter({ selected, onChange, counts }: SpeciesFilterProps) {
  // A species with no listings still shows "(0)" once counts are known.
  const shownCounts =
    counts && Object.fromEntries(SPECIES_LIST.map((s) => [s.value, counts[s.value] ?? 0]));

  return (
    <FilterOptionList
      legend="Filter by species"
      options={SPECIES_LIST}
      selected={selected}
      onChange={onChange}
      counts={shownCounts}
    />
  );
}

'use client';

import FilterOptionList from '@/components/controls/filter-option-list';
import type { FacetGroupView } from '@/features/listings/utils/facet-groups';

/** Options shown before "Show N more". */
const OPTION_CAP = 6;

interface FacetFilterProps {
  group: FacetGroupView;
  onChange: (selected: string[]) => void;
}

/**
 * One attribute filter group (reel type, rod length, brand): the same checkbox list Condition
 * and Category use, fed a facet's options and counts. Like them it is a thin wrapper over the
 * shared `FilterOptionList` and owns no stylesheet.
 *
 * The list builds each checkbox's id from its option's value, and a brand or a size is free text
 * ("G. Loomis", "4/5 wt"). So the list is handed id-safe tokens, one per option, and this
 * translates them back.
 */
export default function FacetFilter({ group, onChange }: FacetFilterProps) {
  const used = new Set<string>();
  const tokens = group.options.map(({ value }, index) => {
    const base = value.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'option';
    const token = used.has(base) ? `${base}-${index}` : base;
    used.add(token);
    return token;
  });
  const tokenOf = new Map(group.options.map(({ value }, index) => [value, tokens[index]]));
  const valueOf = new Map(tokens.map((token, index) => [token, group.options[index].value]));

  return (
    <FilterOptionList
      legend={`Filter by ${group.label}`}
      options={group.options.map(({ label }, index) => ({ value: tokens[index], label }))}
      selected={group.selected.flatMap((value) => tokenOf.get(value) ?? [])}
      onChange={(selected) => onChange(selected.flatMap((token) => valueOf.get(token) ?? []))}
      counts={
        group.counts &&
        Object.fromEntries(
          group.options.map(({ value }, index) => [tokens[index], group.counts?.[value] ?? 0]),
        )
      }
      collapseAfter={OPTION_CAP}
    />
  );
}

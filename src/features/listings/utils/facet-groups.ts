import { formatAttributeValue } from '@/features/listings/config/attribute-display';
import {
  LEAD_FACETS,
  MAX_LISTED_VALUES,
  getCategoryFacets,
  getFacetChoices,
  getFacetField,
  type FacetDefinition,
} from '@/features/listings/config/facets';
import type { FacetCounts } from '@/features/listings/services/facet-counts-server';
import type { FacetSelections } from '@/features/listings/services/facet-params';
import type { ListingCategory } from '@/features/listings/types/listing';

export interface FacetOptionView {
  /** The URL value. */
  value: string;
  label: string;
}

/** One filter group as the rail draws it. */
export interface FacetGroupView {
  param: string;
  label: string;
  /** `options`: a checkbox list under its own header. `boolean`: one switch in "More filters". */
  kind: 'options' | 'boolean';
  /** Sits above Condition and Price (the category's first two groups). */
  lead: boolean;
  options: FacetOptionView[];
  selected: string[];
  /** Listings per option; absent until the counts have been read. */
  counts?: Record<string, number>;
}

/** Free text as the listing page words it: a bare "16" hook size is "#16". */
function wordValue(category: ListingCategory | null, facet: FacetDefinition, value: string) {
  const field = getFacetField(category, facet);
  return (field?.kind === 'text' ? formatAttributeValue(field, value) : null) ?? value;
}

const naturally = new Intl.Collator('en-US', { numeric: true, sensitivity: 'base' });

/**
 * The filter groups a results view shows, in rail order.
 *
 * - `category`: the one category in view (a category page, or search narrowed to exactly one);
 *   null shows only the groups every listing shares (Brand).
 * - `counts`: listings per option for the filters in force (`getFacetCountsServer`). Until they
 *   arrive, a group with fixed choices lists all of them and a free-text group lists only what
 *   is already chosen.
 *
 * Once the counts are known, an option nothing in the current results matches is left out (it
 * would be a dead end), unless it is chosen, so it can always be taken off again. A group left
 * with nothing to offer is not returned.
 */
export function buildFacetGroups(
  category: ListingCategory | null,
  selections: FacetSelections | undefined,
  counts?: FacetCounts['counts'],
): FacetGroupView[] {
  const groups: FacetGroupView[] = [];

  getCategoryFacets(category).forEach((facet, index) => {
    const chosen = selections?.[facet.param] ?? [];
    const known = counts ? (counts[facet.param] ?? {}) : undefined;
    let options: FacetOptionView[];
    let selected = chosen;

    if (facet.kind === 'options' && facet.source === 'listings') {
      const listed = Object.entries(known ?? {})
        .sort((a, b) =>
          facet.sort === 'natural'
            ? naturally.compare(a[0], b[0])
            : b[1] - a[1] || naturally.compare(a[0], b[0]),
        )
        .slice(0, MAX_LISTED_VALUES)
        .map(([value]) => value);
      // A chosen value is ticked under the spelling the list uses, and listed even when nothing
      // matches it any more.
      const bySpelling = new Map(listed.map((value) => [value.toLowerCase(), value]));
      selected = chosen.map((value) => bySpelling.get(value.toLowerCase()) ?? value);
      const all = [...listed, ...selected.filter((value) => !listed.includes(value))];
      options = all.map((value) => ({ value, label: wordValue(category, facet, value) }));
    } else {
      options = getFacetChoices(category, facet)
        .filter((choice) => !known || known[choice.value] > 0 || chosen.includes(choice.value))
        .map(({ value, label }) => ({ value, label }));
    }

    if (options.length === 0) return;
    groups.push({
      param: facet.param,
      label: facet.label,
      kind: facet.kind === 'boolean' ? 'boolean' : 'options',
      lead: index < LEAD_FACETS,
      options,
      selected,
      ...(known && {
        counts: Object.fromEntries(options.map(({ value }) => [value, known[value] ?? 0])),
      }),
    });
  });

  return groups;
}

export interface FacetChip {
  /** The URL param the chip takes a value off. */
  key: string;
  value: string;
  label: string;
}

/** A chip per attribute filter that is on: "Type: Spinning", "Length: 6 to 7 ft", "Brand: Penn". */
export function facetChips(
  category: ListingCategory | null,
  selections: FacetSelections | undefined,
): FacetChip[] {
  const chips: FacetChip[] = [];
  for (const facet of getCategoryFacets(category)) {
    const choices = getFacetChoices(category, facet);
    for (const value of selections?.[facet.param] ?? []) {
      const choice =
        choices.find((option) => option.value === value)?.label ??
        wordValue(category, facet, value);
      chips.push({
        key: facet.param,
        value,
        // A switch is its own name; "Trailer included: Trailer included" says nothing twice.
        label: facet.kind === 'boolean' ? facet.label : `${facet.label}: ${choice}`,
      });
    }
  }
  return chips;
}

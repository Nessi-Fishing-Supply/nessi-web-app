import {
  cleanFacetText,
  facetOptionSlug,
  getFacetField,
  type FacetDefinition,
} from '@/features/listings/config/facets';
import type { ListingCategory } from '@/features/listings/types/listing';

/** The listing fields a facet reads. */
export interface FacetRow {
  brand?: string | null;
  attributes?: unknown;
}

function rawValue(facet: FacetDefinition, row: FacetRow): unknown {
  if (!facet.attribute) return row.brand;
  const attributes = row.attributes;
  if (typeof attributes !== 'object' || attributes === null) return undefined;
  return (attributes as Record<string, unknown>)[facet.attribute];
}

/**
 * Which of a facet's choices a listing falls under: an option's slug, a band's id, `yes`, or for
 * free text the text itself. Null when the listing has no usable value for it.
 *
 * This is the search's own rule (`services/facet-query.ts`) restated for rows already read, so
 * the count beside an option is the number of results choosing it gives.
 */
export function facetValueOf(
  category: ListingCategory | null,
  facet: FacetDefinition,
  row: FacetRow,
): string | null {
  const raw = rawValue(facet, row);

  if (facet.kind === 'boolean') return raw === 'Yes' ? 'yes' : null;

  if (facet.kind === 'range') {
    for (const bucket of facet.buckets) {
      if (bucket.match !== undefined) {
        if (typeof raw === 'string' && new RegExp(bucket.match).test(raw)) return bucket.id;
      } else if (
        typeof raw === 'number' &&
        (bucket.min === undefined || raw >= bucket.min) &&
        (bucket.max === undefined || raw < bucket.max)
      ) {
        return bucket.id;
      }
    }
    return null;
  }

  if (facet.source === 'listings') return cleanFacetText(raw);

  const field = getFacetField(category, facet);
  if (field?.kind !== 'select' || typeof raw !== 'string') return null;
  return field.options.includes(raw) ? facetOptionSlug(raw) : null;
}

/** Whether a listing passes a facet with `selected` chosen (any one of them is enough). */
export function matchesFacet(
  category: ListingCategory | null,
  facet: FacetDefinition,
  row: FacetRow,
  selected: readonly string[],
): boolean {
  const value = facetValueOf(category, facet, row);
  if (value === null) return false;
  if (facet.kind === 'options' && facet.source === 'listings') {
    const key = value.toLowerCase();
    return selected.some((choice) => choice.toLowerCase() === key);
  }
  return selected.includes(value);
}

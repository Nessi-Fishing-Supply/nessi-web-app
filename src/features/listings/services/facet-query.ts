import {
  getCategoryFacets,
  getFacetChoices,
  getFacetField,
  type FacetDefinition,
} from '@/features/listings/config/facets';
import type { ListingCategory } from '@/features/listings/types/listing';
import { parseFacetParams, soleCategory, type FacetSelections } from './facet-params';

/** The part of the PostgREST filter builder the attribute filters use. */
type FacetFilterable = {
  eq: (...args: any[]) => any;
  in: (...args: any[]) => any;
  or: (...args: any[]) => any;
};

/** A value inside an `or=(…)` expression: quoted, so its dots, colons and spaces are literal. */
const quoted = (value: string) => `"${value.replace(/[\\"]/g, '')}"`;

/** One facet's choices as an `or=(…)` body, or null when it is better said as a plain filter. */
function anyOf(category: ListingCategory | null, facet: FacetDefinition, values: string[]) {
  const key = facet.attribute;

  if (facet.kind === 'range' && key) {
    const field = getFacetField(category, facet);
    // A number is compared as a number (`->`), text as text (`->>`).
    return facet.buckets
      .filter((bucket) => values.includes(bucket.id))
      .map((bucket) => {
        if (bucket.match !== undefined) return `attributes->>${key}.match.${quoted(bucket.match)}`;
        // The lowest band starts at the schema's own minimum, so only a real number is in it
        // (in JSON ordering, a stray string sorts below every number).
        const min = bucket.min ?? (field?.kind === 'number' ? field.min : undefined);
        const bounds = [
          ...(min !== undefined ? [`attributes->${key}.gte.${min}`] : []),
          ...(bucket.max !== undefined ? [`attributes->${key}.lt.${bucket.max}`] : []),
        ];
        return bounds.length === 1 ? bounds[0] : `and(${bounds.join(',')})`;
      })
      .join(',');
  }

  // Free text is matched whole and without case: "shimano" finds "Shimano". `cleanFacetText`
  // has already refused every wildcard, so `ilike` here is equality, not a pattern.
  const column = key ? `attributes->>${key}` : facet.param;
  return values.map((value) => `${column}.ilike.${quoted(value)}`).join(',');
}

/**
 * Narrows a listings query to the attribute filters in `selections`, in the database. Facets are
 * ANDed; the choices inside one are ORed. Everything compared is either a string from the schema
 * (an option), a number from the facet definitions (a band's edge) or text `cleanFacetText`
 * passed; `selections` must come from `parseFacetParams`.
 */
export function applyFacetFilters<T extends FacetFilterable>(
  base: T,
  category: ListingCategory | null,
  selections: FacetSelections | undefined,
): T {
  let query: any = base;
  if (!selections) return query;

  for (const facet of getCategoryFacets(category)) {
    const values = selections[facet.param];
    if (!values?.length) continue;

    if (facet.kind === 'boolean') {
      query = query.eq(`attributes->>${facet.attribute}`, 'Yes');
    } else if (facet.kind === 'options' && facet.source === 'schema') {
      const stored = getFacetChoices(category, facet)
        .filter((choice) => values.includes(choice.value))
        .flatMap((choice) => choice.stored ?? []);
      query = query.in(`attributes->>${facet.attribute}`, stored);
    } else {
      query = query.or(anyOf(category, facet, values));
    }
  }

  return query;
}

/**
 * The attribute filters a search request carries, read the way the pages read them: against the
 * one category the request is narrowed to (`category=reels`), or the shared facets otherwise.
 */
export function readRequestFacets(searchParams: URLSearchParams): {
  category: ListingCategory | null;
  selections: FacetSelections | undefined;
} {
  const category = soleCategory(
    searchParams
      .get('category')
      ?.split(',')
      .map((value) => value.trim()),
  );
  return { category, selections: parseFacetParams(searchParams, category) };
}

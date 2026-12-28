import {
  ALL_FACET_PARAMS,
  CATEGORY_FACETS,
  MAX_FACET_VALUES,
  cleanFacetText,
  getCategoryFacets,
  getFacetChoices,
  type FacetDefinition,
} from '@/features/listings/config/facets';
import type { ListingCategory } from '@/features/listings/types/listing';

/**
 * Attribute filters in the URL: one param per facet, named after its attribute, values joined
 * with commas.
 *
 *     /category/reels?reel_type=spinning,baitcasting&gear_ratio=7-8&brand=Shimano,Penn
 *     /search?category=rods&rod_type=fly&length_ft=8-10
 *
 * Which params mean anything depends on the category: `length_ft` is a rod's length on
 * `/category/rods`, a boat's on `/category/watercraft`, and nothing at all on a search across
 * every category. So a URL is always read against one category's facet definitions
 * (`config/facets.ts`), and whatever those do not name is dropped: an unknown param, an unknown
 * option, a band that does not exist. Nothing from the URL reaches the query except a value the
 * definitions allow, or free text that passed `cleanFacetText`.
 */

/** Facet param to its chosen URL values, in the order the category defines its facets. */
export type FacetSelections = Record<string, string[]>;

/** The one category a results view is narrowed to; null for none, several, or an unknown one. */
export function soleCategory(
  categories: readonly string[] | null | undefined,
): ListingCategory | null {
  if (!categories || categories.length !== 1) return null;
  const [category] = categories;
  return Object.hasOwn(CATEGORY_FACETS, category) ? (category as ListingCategory) : null;
}

/** The values a facet accepts out of `values`, deduplicated, in the order given. */
export function validFacetValues(
  category: ListingCategory | null,
  facet: FacetDefinition,
  values: readonly string[],
): string[] {
  const kept: string[] = [];

  if (facet.kind === 'options' && facet.source === 'listings') {
    const seen = new Set<string>();
    for (const value of values) {
      const cleaned = cleanFacetText(value);
      const key = cleaned?.toLowerCase();
      if (!cleaned || !key || seen.has(key)) continue;
      seen.add(key);
      kept.push(cleaned);
      if (kept.length === MAX_FACET_VALUES) break;
    }
    return kept;
  }

  const allowed = new Set(getFacetChoices(category, facet).map((choice) => choice.value));
  for (const value of values) {
    if (allowed.has(value) && !kept.includes(value)) kept.push(value);
  }
  return kept;
}

/**
 * The attribute filters a URL states, for a view of `category` (null: the shared facets only).
 * Undefined when there are none, so an unfiltered view's filters carry no empty object.
 */
export function parseFacetParams(
  params: URLSearchParams,
  category: ListingCategory | null,
): FacetSelections | undefined {
  const selections: FacetSelections = {};
  for (const facet of getCategoryFacets(category)) {
    const raw = params.get(facet.param);
    if (!raw) continue;
    const values = validFacetValues(category, facet, raw.split(','));
    if (values.length > 0) selections[facet.param] = values;
  }
  return Object.keys(selections).length > 0 ? selections : undefined;
}

/** Writes attribute filters onto request params, one param per facet. */
export function writeFacetParams(
  params: URLSearchParams,
  selections: FacetSelections | undefined,
): void {
  for (const [param, values] of Object.entries(selections ?? {})) {
    if (values.length > 0) params.set(param, values.join(','));
  }
}

/**
 * Takes off every facet param the view's category does not define, and every value it does not
 * allow. Called on each filter change, so a category's own filters leave with it: unticking Rods
 * removes `length_ft`, and ticking a second category removes everything but Brand.
 */
export function pruneFacetParams(params: URLSearchParams, pageCategory?: ListingCategory): void {
  const category = pageCategory ?? soleCategory(params.get('category')?.split(','));
  const kept = parseFacetParams(params, category) ?? {};
  for (const param of ALL_FACET_PARAMS) {
    if (!params.has(param)) continue;
    if (kept[param]) params.set(param, kept[param].join(','));
    else params.delete(param);
  }
}

/** How many attribute filters are on: one per chosen value. */
export function countFacetSelections(selections: FacetSelections | undefined): number {
  return Object.values(selections ?? {}).reduce((total, values) => total + values.length, 0);
}

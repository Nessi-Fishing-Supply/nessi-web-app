import type { ListingCategory } from '@/features/listings/types/listing';
import { formatAttributeValue } from './attribute-display';
import { getCategoryAttributes, type ListingAttributeField } from './attributes';

/**
 * The browse filters each category gets, beside the schema they are derived from
 * (`./attributes.ts`) and never changing it: the schema says what a seller can enter, this says
 * which of it a buyer can filter by, in what order and in what shape.
 *
 * A facet is one filter group. It reads one listing attribute (or the `brand` column), and it is
 * one URL param named after that attribute: `/category/reels?reel_type=spinning,baitcasting`.
 *
 * - `options`, source `schema`: a select attribute. The choices are the schema's own options, so
 *   nothing here can name a value a seller cannot pick. The URL carries each option's slug.
 * - `options`, source `listings`: free text (brand, size, color). The choices are whatever the
 *   listings in view carry, read with their counts; the URL carries the text itself.
 * - `range`: a number, offered as a few named bands ("6 to 7 ft") instead of every value. A band
 *   is `min` (inclusive) to `max` (exclusive). A free-text attribute that starts with a number
 *   (gear ratio, "7.1:1") is banded by `match`, a pattern on its leading digits.
 * - `boolean`: a Yes/No attribute, offered as one switch ("Trailer included").
 *
 * Labels and units come from the schema. A unit test holds every facet to it: the attribute
 * exists in that category, has the kind the facet needs, and every schema attribute is either
 * offered here or named in `NOT_FACETED` with the reason.
 */

export interface FacetBucket {
  /** The URL value. Stable: links carry it. */
  id: string;
  label: string;
  /** Number attributes: the band is `min` (inclusive) to `max` (exclusive); open when absent. */
  min?: number;
  max?: number;
  /**
   * Text attributes: a pattern the stored text matches. Kept to what Postgres and JavaScript
   * regular expressions read the same way, because the search runs it in the database and the
   * counts run it here.
   */
  match?: string;
}

interface FacetBase {
  /** The URL param, and the attribute key when the facet reads an attribute. */
  param: string;
  label: string;
  /** Absent for the one facet that reads a column instead (`brand`). */
  attribute?: string;
}

export interface OptionsFacet extends FacetBase {
  kind: 'options';
  source: 'schema' | 'listings';
  /** `listings` only: most listings first, or in reading order (sizes: 2500, 3000, 4000). */
  sort?: 'count' | 'natural';
}

export interface RangeFacet extends FacetBase {
  kind: 'range';
  attribute: string;
  buckets: readonly FacetBucket[];
}

export interface BooleanFacet extends FacetBase {
  kind: 'boolean';
  attribute: string;
}

export type FacetDefinition = OptionsFacet | RangeFacet | BooleanFacet;

/** Brand is a column on every listing, so it is a group in every category and on search. */
export const BRAND_FACET: OptionsFacet = {
  kind: 'options',
  source: 'listings',
  param: 'brand',
  label: 'Brand',
  sort: 'count',
};

/** The most values one free-text param may carry, and the longest each may be. */
export const MAX_FACET_VALUES = 20;
export const MAX_FACET_TEXT_LENGTH = 40;

/** How many choices a free-text group lists (the most common ones, plus whatever is selected). */
export const MAX_LISTED_VALUES = 40;

/** The URL value of a schema option: "Men's" is `mens`, "Tackle box or bag" `tackle-box-or-bag`. */
export function facetOptionSlug(option: string): string {
  return option
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function field(category: ListingCategory, key: string): ListingAttributeField {
  const found = getCategoryAttributes(category).find((attribute) => attribute.key === key);
  if (!found) throw new Error(`facets: ${category} has no attribute "${key}"`);
  return found;
}

const select = (category: ListingCategory, key: string): OptionsFacet => ({
  kind: 'options',
  source: 'schema',
  param: key,
  attribute: key,
  label: field(category, key).label,
});

const text = (
  category: ListingCategory,
  key: string,
  sort: OptionsFacet['sort'] = 'count',
): OptionsFacet => ({
  kind: 'options',
  source: 'listings',
  param: key,
  attribute: key,
  label: field(category, key).label,
  sort,
});

const yesNo = (category: ListingCategory, key: string): BooleanFacet => ({
  kind: 'boolean',
  param: key,
  attribute: key,
  label: field(category, key).label,
});

const banded = (
  category: ListingCategory,
  key: string,
  buckets: readonly FacetBucket[],
): RangeFacet => ({
  kind: 'range',
  param: key,
  attribute: key,
  label: field(category, key).label,
  buckets,
});

/**
 * Bands cut at `edges`, in the attribute's unit: `[6, 7]` on a length in feet is "Under 6 ft",
 * "6 to 7 ft", "7 ft and up". `spoken` words an edge the way an angler does ("1/4" for 0.25).
 */
function measured(
  category: ListingCategory,
  key: string,
  edges: readonly number[],
  spoken: Readonly<Record<number, string>> = {},
): RangeFacet {
  const attribute = field(category, key);
  const unit = attribute.kind === 'number' && attribute.unit ? ` ${attribute.unit}` : '';
  const say = (edge: number) => spoken[edge] ?? String(edge);

  const buckets: FacetBucket[] = [
    { id: `under-${edges[0]}`, label: `Under ${say(edges[0])}${unit}`, max: edges[0] },
  ];
  for (let i = 0; i < edges.length - 1; i += 1) {
    buckets.push({
      id: `${edges[i]}-${edges[i + 1]}`,
      label: `${say(edges[i])} to ${say(edges[i + 1])}${unit}`,
      min: edges[i],
      max: edges[i + 1],
    });
  }
  const last = edges[edges.length - 1];
  buckets.push({ id: `${last}-plus`, label: `${say(last)}${unit} and Up`, min: last });

  return banded(category, key, buckets);
}

/** A band whose text starts with one of these whole numbers: "7.1:1", "7:1" and "7" are all 7. */
const leading = (digits: string) => `^${digits}([^0-9]|$)`;

/**
 * Each category's groups, in the order the rail shows them. The first two lead the rail (above
 * Condition and Price); the rest follow, closed until opened.
 */
export const CATEGORY_FACETS: Record<ListingCategory, readonly FacetDefinition[]> = {
  rods: [
    select('rods', 'rod_type'),
    BRAND_FACET,
    measured('rods', 'length_ft', [6, 7, 8, 10]),
    select('rods', 'power'),
    select('rods', 'action'),
    banded('rods', 'pieces', [
      { id: '1', label: 'One Piece', max: 2 },
      { id: '2', label: 'Two Piece', min: 2, max: 3 },
      { id: '3', label: 'Three Piece', min: 3, max: 4 },
      { id: '4-plus', label: 'Four or More (Travel)', min: 4 },
    ]),
  ],
  reels: [
    select('reels', 'reel_type'),
    BRAND_FACET,
    text('reels', 'size', 'natural'),
    select('reels', 'hand'),
    banded('reels', 'gear_ratio', [
      { id: 'under-6', label: 'Under 6:1 (More Power)', match: leading('[1-5]') },
      { id: '6-7', label: '6:1 to 6.9:1', match: leading('6') },
      { id: '7-8', label: '7:1 to 7.9:1', match: leading('7') },
      { id: '8-plus', label: '8:1 and Up (Fastest)', match: leading('([89]|[1-9][0-9])') },
    ]),
    measured('reels', 'max_drag_lb', [10, 20, 40]),
  ],
  lures: [
    select('lures', 'lure_type'),
    BRAND_FACET,
    text('lures', 'color'),
    measured('lures', 'weight_oz', [0.25, 0.5, 1], { 0.25: '1/4', 0.5: '1/2' }),
    measured('lures', 'length_in', [3, 5]),
    banded('lures', 'count', [
      { id: '1', label: 'Single Lure', max: 2 },
      { id: '2-5', label: '2 to 5', min: 2, max: 6 },
      { id: '6-plus', label: '6 or More', min: 6 },
    ]),
  ],
  flies: [
    select('flies', 'fly_type'),
    text('flies', 'hook_size', 'natural'),
    text('flies', 'pattern'),
    banded('flies', 'count', [
      { id: '1-6', label: 'Up to 6', max: 7 },
      { id: '7-12', label: '7 to 12', min: 7, max: 13 },
      { id: '13-plus', label: '13 or More', min: 13 },
    ]),
    BRAND_FACET,
  ],
  tackle: [select('tackle', 'tackle_type'), BRAND_FACET, text('tackle', 'size', 'natural')],
  line: [
    select('line', 'line_type'),
    BRAND_FACET,
    measured('line', 'test_lb', [10, 20, 50]),
    measured('line', 'length_yd', [150, 300]),
    text('line', 'color'),
  ],
  apparel: [
    select('apparel', 'apparel_type'),
    text('apparel', 'size', 'natural'),
    select('apparel', 'fit'),
    BRAND_FACET,
    text('apparel', 'color'),
  ],
  electronics: [
    select('electronics', 'device_type'),
    BRAND_FACET,
    measured('electronics', 'screen_in', [7, 10]),
    text('electronics', 'model_year', 'natural'),
    yesNo('electronics', 'transducer_included'),
  ],
  watercraft: [
    select('watercraft', 'watercraft_type'),
    BRAND_FACET,
    measured('watercraft', 'length_ft', [10, 12, 16]),
    select('watercraft', 'propulsion'),
    measured('watercraft', 'capacity_lb', [300, 500, 1000]),
    yesNo('watercraft', 'trailer_included'),
  ],
  other: [BRAND_FACET],
};

/**
 * Schema attributes deliberately left out of the rail, each with why. A new attribute in the
 * schema fails the unit test until it is offered above or named here.
 */
export const NOT_FACETED: Partial<Record<ListingCategory, Readonly<Record<string, string>>>> = {
  tackle: { count: 'A piece count means a different thing for hooks, weights and boxes.' },
};

/** What search shows while it is not narrowed to one category: the groups every listing has. */
export const SHARED_FACETS: readonly FacetDefinition[] = [BRAND_FACET];

/** How many of a category's groups sit above Condition and Price. */
export const LEAD_FACETS = 2;

/** The groups for a category; the shared ones when there is no single category. */
export function getCategoryFacets(
  category: ListingCategory | null | undefined,
): readonly FacetDefinition[] {
  if (!category) return SHARED_FACETS;
  return (CATEGORY_FACETS as Record<string, readonly FacetDefinition[]>)[category] ?? SHARED_FACETS;
}

/** Every URL param a facet can use, in any category. */
export const ALL_FACET_PARAMS: ReadonlySet<string> = new Set(
  Object.values(CATEGORY_FACETS).flatMap((facets) => facets.map((facet) => facet.param)),
);

export function isFacetParam(key: string): boolean {
  return ALL_FACET_PARAMS.has(key);
}

/** The schema field a facet reads; undefined for the brand column. */
export function getFacetField(
  category: ListingCategory | null | undefined,
  facet: FacetDefinition,
): ListingAttributeField | undefined {
  if (!facet.attribute) return undefined;
  return getCategoryAttributes(category).find((attribute) => attribute.key === facet.attribute);
}

export interface FacetChoice {
  /** The URL value. */
  value: string;
  label: string;
  /** Schema options only: the string stored on the listing, which is what the query compares. */
  stored?: string;
}

/**
 * The fixed choices of a facet: a select's options, a range's bands, a switch's one "yes".
 * Empty for a free-text facet, whose choices are whatever the listings in view carry.
 */
export function getFacetChoices(
  category: ListingCategory | null | undefined,
  facet: FacetDefinition,
): FacetChoice[] {
  if (facet.kind === 'range') {
    return facet.buckets.map((bucket) => ({ value: bucket.id, label: bucket.label }));
  }
  if (facet.kind === 'boolean') return [{ value: 'yes', label: facet.label, stored: 'Yes' }];
  if (facet.source === 'listings') return [];

  const attribute = getFacetField(category, facet);
  if (!attribute || attribute.kind !== 'select') return [];
  return attribute.options.map((option) => ({
    value: facetOptionSlug(option),
    label: formatAttributeValue(attribute, option) ?? option,
    stored: option,
  }));
}

/**
 * Free text a URL may carry as a facet value: a brand, a size, a color. It starts with a letter,
 * a digit or `#` and holds only letters, digits, spaces and `. & ' + - / # :`. That keeps out
 * the comma that separates values, and every character that means something to a `LIKE` pattern
 * or to the query syntax, so a value can be compared in the database exactly as written.
 * Returns the text trimmed (and otherwise untouched, so it still equals what is stored), or null
 * when it is not usable.
 */
export function cleanFacetText(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const cleaned = String(value).trim();
  if (cleaned.length === 0 || cleaned.length > MAX_FACET_TEXT_LENGTH) return null;
  return /^[\p{L}\p{N}#][\p{L}\p{N} .&'+\-/#:]*$/u.test(cleaned) ? cleaned : null;
}

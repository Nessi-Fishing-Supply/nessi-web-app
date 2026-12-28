import type { ListingCategory } from '@/features/listings/types/listing';
import type { ListingAttributeField } from './attributes';

/**
 * How a category's attributes are shown to a buyer. It sits beside the schema
 * (`./attributes.ts`) and never changes it: the schema says what is stored, this says what is
 * said. Two things live here.
 *
 * - `SPEC_HIGHLIGHTS`: per category, the attributes a buyer decides on, most telling first. The
 *   listing page's "at a glance" tiles are the first of these the listing has filled in.
 * - `formatAttributeValue`: one stored value as words. Every surface that prints an attribute
 *   (the listing page, the sell flow's review step) goes through it.
 */

/** The tiles never run past two rows of three. */
export const MAX_SPEC_HIGHLIGHTS = 6;

/** One or two tiles are not a summary; below this the tile layer is left out. */
export const MIN_SPEC_HIGHLIGHTS = 3;

/**
 * Attribute keys in the order a buyer asks about them. A key must exist in the category's schema
 * (a unit test holds that); a schema attribute that is not named here still appears in the full
 * list, it is just never a tile.
 */
export const SPEC_HIGHLIGHTS: Record<ListingCategory, readonly string[]> = {
  rods: ['rod_type', 'length_ft', 'power', 'action', 'pieces'],
  reels: ['reel_type', 'size', 'gear_ratio', 'hand', 'max_drag_lb'],
  lures: ['lure_type', 'weight_oz', 'length_in', 'color', 'count'],
  flies: ['fly_type', 'hook_size', 'pattern', 'count'],
  tackle: ['tackle_type', 'size', 'count'],
  line: ['line_type', 'test_lb', 'length_yd', 'color'],
  apparel: ['apparel_type', 'size', 'fit', 'color'],
  electronics: ['device_type', 'screen_in', 'transducer_included', 'model_year'],
  watercraft: ['watercraft_type', 'length_ft', 'propulsion', 'capacity_lb', 'trailer_included'],
  other: [],
};

/**
 * The rows that become tiles: the category's highlights the listing has, in priority order, at
 * most `MAX_SPEC_HIGHLIGHTS`. Empty when there are fewer than `MIN_SPEC_HIGHLIGHTS`, so a sparse
 * listing shows no tile layer at all rather than a lonely tile.
 */
export function pickSpecHighlights<T extends { key: string }>(
  category: string | null | undefined,
  rows: readonly T[],
): T[] {
  const priority = (SPEC_HIGHLIGHTS as Record<string, readonly string[]>)[category ?? ''] ?? [];
  const picked: T[] = [];
  for (const key of priority) {
    const row = rows.find((r) => r.key === key);
    if (row) picked.push(row);
    if (picked.length === MAX_SPEC_HIGHLIGHTS) break;
  }
  return picked.length >= MIN_SPEC_HIGHLIGHTS ? picked : [];
}

/** Whole numbers that are names, not amounts: a year is "2021", never "2,021". */
const UNGROUPED_NUMBERS = new Set(['model_year']);

const AMOUNT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** Free text a seller commonly types without its notation: "6.2" is a 6.2:1 ratio, "16" a #16. */
const TEXT_NOTATION: Record<string, (value: string) => string> = {
  gear_ratio: (value) => (/^\d+(\.\d+)?$/.test(value) ? `${value}:1` : value),
  hook_size: (value) => (/^\d+$/.test(value) ? `#${value}` : value),
};

/** The words an option keeps small between its first word and its last. */
const SMALL_WORDS = new Set(['and', 'or']);

/**
 * A select option in Title Case, the case every label on the site is written in. The schema's
 * options are stored verbatim and some were written in title case ("Medium Heavy", "Extra Fast")
 * beside others in sentence case ("Right hand", "Soft plastic"); renaming an option would fail
 * every stored value, so the case is evened out here. Each word takes a capital, both halves of
 * a hyphenated one too ("Forward-Facing Sonar"); "and" and "or" stay small inside the name
 * ("Tackle Box or Bag").
 */
function titleCase(option: string): string {
  const words = option.split(' ');
  return words
    .map((word, index) =>
      index > 0 && index < words.length - 1 && SMALL_WORDS.has(word)
        ? word
        : word
            .split('-')
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join('-'),
    )
    .join(' ');
}

/**
 * One stored attribute value as a person would say it: a number with its unit and thousands
 * separators ("7 ft", "1,200 lb"), an option in Title Case ("Medium Heavy"), a yes/no for a
 * boolean, trimmed text with its usual notation ("6.2:1"). `null` when the value is empty, of the
 * wrong type, or an option the schema no longer has, so a stale value never renders.
 */
export function formatAttributeValue(field: ListingAttributeField, raw: unknown): string | null {
  if (field.kind === 'number') {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
    const amount = UNGROUPED_NUMBERS.has(field.key) ? String(raw) : AMOUNT.format(raw);
    return field.unit ? `${amount} ${field.unit}` : amount;
  }

  if (field.kind === 'select') {
    if (typeof raw === 'boolean') {
      const answer = raw ? 'Yes' : 'No';
      return field.options.includes(answer) ? answer : null;
    }
    if (typeof raw !== 'string' || !field.options.includes(raw)) return null;
    return titleCase(raw);
  }

  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (text === '') return null;
  return TEXT_NOTATION[field.key]?.(text) ?? text;
}

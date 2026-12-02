import type { ListingCategory } from '@/features/listings/types/listing';

/**
 * Structured gear attributes, per category (audit finding M3).
 *
 * The one place an attribute is defined. The sell wizard renders these fields, the listing create
 * and update routes validate against them (`validations/attributes.ts`), and the listing page
 * formats them (`utils/listing-attributes.ts`). Every attribute is optional for the seller.
 *
 * Values are stored in `listings.attributes` (JSONB) keyed by `key`:
 * - `select` stores one of `options` verbatim;
 * - `number` stores a finite number in `unit`, within `min`..`max` (whole when `integer`);
 * - `text` stores a trimmed string of at most `maxLength` characters.
 *
 * Keys are stable storage names: renaming one orphans every listing that used it. Add options
 * freely; removing one makes existing values fail validation on the seller's next edit.
 */

interface AttributeBase {
  key: string;
  label: string;
}

export interface SelectAttribute extends AttributeBase {
  kind: 'select';
  options: readonly string[];
}

export interface NumberAttribute extends AttributeBase {
  kind: 'number';
  unit?: string;
  min: number;
  max: number;
  integer?: boolean;
}

export interface TextAttribute extends AttributeBase {
  kind: 'text';
  maxLength: number;
  placeholder?: string;
}

export type ListingAttributeField = SelectAttribute | NumberAttribute | TextAttribute;

export type ListingAttributeValue = string | number;
export type ListingAttributes = Record<string, ListingAttributeValue>;

const YES_NO = ['Yes', 'No'] as const;

export const LISTING_ATTRIBUTES: Record<ListingCategory, readonly ListingAttributeField[]> = {
  rods: [
    {
      key: 'rod_type',
      label: 'Type',
      kind: 'select',
      options: ['Spinning', 'Casting', 'Fly', 'Ice', 'Surf', 'Trolling'],
    },
    { key: 'length_ft', label: 'Length', kind: 'number', unit: 'ft', min: 1, max: 20 },
    {
      key: 'power',
      label: 'Power',
      kind: 'select',
      options: [
        'Ultralight',
        'Light',
        'Medium Light',
        'Medium',
        'Medium Heavy',
        'Heavy',
        'Extra Heavy',
      ],
    },
    {
      key: 'action',
      label: 'Action',
      kind: 'select',
      options: ['Slow', 'Moderate', 'Moderate Fast', 'Fast', 'Extra Fast'],
    },
    { key: 'pieces', label: 'Pieces', kind: 'number', min: 1, max: 12, integer: true },
  ],
  reels: [
    {
      key: 'reel_type',
      label: 'Type',
      kind: 'select',
      options: ['Spinning', 'Baitcasting', 'Fly', 'Conventional', 'Spincast', 'Trolling'],
    },
    { key: 'size', label: 'Size', kind: 'text', maxLength: 24, placeholder: 'e.g. 2500 or 5/6 wt' },
    {
      key: 'hand',
      label: 'Retrieve',
      kind: 'select',
      options: ['Right hand', 'Left hand', 'Switchable'],
    },
    {
      key: 'gear_ratio',
      label: 'Gear ratio',
      kind: 'text',
      maxLength: 12,
      placeholder: 'e.g. 7.1:1',
    },
    { key: 'max_drag_lb', label: 'Max drag', kind: 'number', unit: 'lb', min: 1, max: 100 },
  ],
  lures: [
    {
      key: 'lure_type',
      label: 'Type',
      kind: 'select',
      options: [
        'Crankbait',
        'Jerkbait',
        'Topwater',
        'Soft plastic',
        'Jig',
        'Spinnerbait',
        'Swimbait',
        'Spoon',
        'Inline spinner',
        'Bladed jig',
      ],
    },
    { key: 'length_in', label: 'Length', kind: 'number', unit: 'in', min: 0.25, max: 24 },
    { key: 'weight_oz', label: 'Weight', kind: 'number', unit: 'oz', min: 0.01, max: 32 },
    { key: 'color', label: 'Color', kind: 'text', maxLength: 32, placeholder: 'e.g. Sexy Shad' },
    { key: 'count', label: 'Lures in lot', kind: 'number', min: 1, max: 500, integer: true },
  ],
  flies: [
    {
      key: 'fly_type',
      label: 'Type',
      kind: 'select',
      options: ['Dry', 'Nymph', 'Streamer', 'Wet', 'Emerger', 'Saltwater', 'Popper'],
    },
    {
      key: 'pattern',
      label: 'Pattern',
      kind: 'text',
      maxLength: 40,
      placeholder: 'e.g. Parachute Adams',
    },
    { key: 'hook_size', label: 'Hook size', kind: 'text', maxLength: 12, placeholder: 'e.g. #16' },
    { key: 'count', label: 'Flies in lot', kind: 'number', min: 1, max: 1000, integer: true },
  ],
  tackle: [
    {
      key: 'tackle_type',
      label: 'Type',
      kind: 'select',
      options: [
        'Tackle box or bag',
        'Hooks',
        'Weights',
        'Terminal tackle',
        'Pliers and tools',
        'Landing net',
        'Rod holder',
      ],
    },
    { key: 'size', label: 'Size', kind: 'text', maxLength: 24, placeholder: 'e.g. 3700 or 2/0' },
    { key: 'count', label: 'Pieces', kind: 'number', min: 1, max: 1000, integer: true },
  ],
  line: [
    {
      key: 'line_type',
      label: 'Type',
      kind: 'select',
      options: ['Monofilament', 'Fluorocarbon', 'Braid', 'Fly line', 'Leader or tippet', 'Wire'],
    },
    { key: 'test_lb', label: 'Line test', kind: 'number', unit: 'lb', min: 1, max: 300 },
    {
      key: 'length_yd',
      label: 'Length',
      kind: 'number',
      unit: 'yd',
      min: 1,
      max: 5000,
      integer: true,
    },
    { key: 'color', label: 'Color', kind: 'text', maxLength: 24, placeholder: 'e.g. Moss green' },
  ],
  apparel: [
    {
      key: 'apparel_type',
      label: 'Type',
      kind: 'select',
      options: [
        'Waders',
        'Wading boots',
        'Jacket',
        'Shirt',
        'Hat',
        'Gloves',
        'Sunglasses',
        'Vest or pack',
      ],
    },
    { key: 'size', label: 'Size', kind: 'text', maxLength: 16, placeholder: 'e.g. L or 10' },
    { key: 'fit', label: 'Fit', kind: 'select', options: ["Men's", "Women's", 'Unisex', 'Youth'] },
    { key: 'color', label: 'Color', kind: 'text', maxLength: 24 },
  ],
  electronics: [
    {
      key: 'device_type',
      label: 'Type',
      kind: 'select',
      options: [
        'Fish finder',
        'Chartplotter combo',
        'Forward-facing sonar',
        'Transducer',
        'Trolling motor',
        'Battery or charger',
        'Marine radio',
      ],
    },
    { key: 'screen_in', label: 'Screen size', kind: 'number', unit: 'in', min: 2, max: 24 },
    { key: 'transducer_included', label: 'Transducer included', kind: 'select', options: YES_NO },
    { key: 'model_year', label: 'Model year', kind: 'number', min: 1980, max: 2100, integer: true },
  ],
  watercraft: [
    {
      key: 'watercraft_type',
      label: 'Type',
      kind: 'select',
      options: [
        'Kayak',
        'Canoe',
        'Jon boat',
        'Float tube',
        'Inflatable',
        'Drift boat',
        'Bass boat',
        'Pontoon',
      ],
    },
    { key: 'length_ft', label: 'Length', kind: 'number', unit: 'ft', min: 3, max: 40 },
    {
      key: 'propulsion',
      label: 'Propulsion',
      kind: 'select',
      options: ['Paddle', 'Pedal drive', 'Oars', 'Electric motor', 'Gas outboard'],
    },
    {
      key: 'capacity_lb',
      label: 'Weight capacity',
      kind: 'number',
      unit: 'lb',
      min: 50,
      max: 5000,
      integer: true,
    },
    { key: 'trailer_included', label: 'Trailer included', kind: 'select', options: YES_NO },
  ],
  other: [],
};

/** The attribute fields for a category; empty for "other" and for anything unrecognized. */
export function getCategoryAttributes(
  category: string | null | undefined,
): readonly ListingAttributeField[] {
  if (!category) return [];
  return (LISTING_ATTRIBUTES as Record<string, readonly ListingAttributeField[]>)[category] ?? [];
}

import { describe, it, expect } from 'vitest';
import {
  LISTING_ATTRIBUTES,
  getCategoryAttributes,
  type ListingAttributeField,
} from '../attributes';
import {
  MAX_SPEC_HIGHLIGHTS,
  MIN_SPEC_HIGHLIGHTS,
  SPEC_HIGHLIGHTS,
  formatAttributeValue,
  pickSpecHighlights,
} from '../attribute-display';

function field(category: string, key: string): ListingAttributeField {
  const found = getCategoryAttributes(category).find((f) => f.key === key);
  if (!found) throw new Error(`no ${category}.${key} in the schema`);
  return found;
}

describe('SPEC_HIGHLIGHTS', () => {
  const categories = Object.keys(LISTING_ATTRIBUTES);

  it('has a priority list for every category in the schema, and for no other', () => {
    expect(Object.keys(SPEC_HIGHLIGHTS).sort()).toEqual([...categories].sort());
  });

  it.each(categories)('%s names only attributes its schema defines, each once', (category) => {
    const schemaKeys = getCategoryAttributes(category).map((f) => f.key);
    const priority = (SPEC_HIGHLIGHTS as Record<string, readonly string[]>)[category];
    for (const key of priority) expect(schemaKeys).toContain(key);
    expect(new Set(priority).size).toBe(priority.length);
  });

  it('leads every category that has attributes with its type', () => {
    for (const category of categories) {
      const priority = (SPEC_HIGHLIGHTS as Record<string, readonly string[]>)[category];
      if (priority.length > 0) expect(priority[0]).toMatch(/_type$/);
    }
  });
});

describe('pickSpecHighlights', () => {
  const row = (key: string) => ({ key, label: key, value: 'x' });

  it('returns the listing’s highlights in priority order, not the order given', () => {
    const rows = ['max_drag_lb', 'hand', 'gear_ratio', 'size', 'reel_type'].map(row);
    expect(pickSpecHighlights('reels', rows).map((r) => r.key)).toEqual([
      'reel_type',
      'size',
      'gear_ratio',
      'hand',
      'max_drag_lb',
    ]);
  });

  it('skips what the listing lacks and keeps the rest in order', () => {
    const rows = ['pieces', 'power', 'rod_type'].map(row);
    expect(pickSpecHighlights('rods', rows).map((r) => r.key)).toEqual([
      'rod_type',
      'power',
      'pieces',
    ]);
  });

  it('returns nothing when the listing has two or fewer', () => {
    expect(MIN_SPEC_HIGHLIGHTS).toBe(3);
    expect(pickSpecHighlights('rods', ['rod_type', 'power'].map(row))).toEqual([]);
    expect(pickSpecHighlights('rods', [])).toEqual([]);
  });

  it('ignores rows the priority list does not name, and unknown categories', () => {
    expect(pickSpecHighlights('tackle', ['bogus', 'size', 'count'].map(row))).toEqual([]);
    expect(pickSpecHighlights('boats', ['a', 'b', 'c'].map(row))).toEqual([]);
    expect(pickSpecHighlights(null, ['a', 'b', 'c'].map(row))).toEqual([]);
  });

  it('never returns more than the cap', () => {
    for (const priority of Object.values(SPEC_HIGHLIGHTS)) {
      expect(priority.length).toBeLessThanOrEqual(MAX_SPEC_HIGHLIGHTS);
    }
  });
});

describe('formatAttributeValue', () => {
  it('gives a number its unit', () => {
    expect(formatAttributeValue(field('rods', 'length_ft'), 7)).toBe('7 ft');
    expect(formatAttributeValue(field('rods', 'length_ft'), 6.5)).toBe('6.5 ft');
    expect(formatAttributeValue(field('reels', 'max_drag_lb'), 12)).toBe('12 lb');
    expect(formatAttributeValue(field('lures', 'weight_oz'), 0.375)).toBe('0.38 oz');
  });

  it('groups thousands in an amount but never in a year', () => {
    expect(formatAttributeValue(field('watercraft', 'capacity_lb'), 1200)).toBe('1,200 lb');
    expect(formatAttributeValue(field('line', 'length_yd'), 1500)).toBe('1,500 yd');
    expect(formatAttributeValue(field('electronics', 'model_year'), 2021)).toBe('2021');
  });

  it('prints a count with no unit as the bare number', () => {
    expect(formatAttributeValue(field('rods', 'pieces'), 2)).toBe('2');
  });

  it('puts an option in Title Case and leaves a Title Case option alone', () => {
    expect(formatAttributeValue(field('rods', 'power'), 'Medium Heavy')).toBe('Medium Heavy');
    expect(formatAttributeValue(field('rods', 'action'), 'Extra Fast')).toBe('Extra Fast');
    expect(formatAttributeValue(field('reels', 'hand'), 'Right hand')).toBe('Right Hand');
    expect(formatAttributeValue(field('apparel', 'fit'), "Men's")).toBe("Men's");
    expect(formatAttributeValue(field('watercraft', 'watercraft_type'), 'Jon boat')).toBe(
      'Jon Boat',
    );
  });

  it('keeps "and" and "or" small inside an option and capitalizes both halves of a hyphen', () => {
    expect(formatAttributeValue(field('tackle', 'tackle_type'), 'Tackle box or bag')).toBe(
      'Tackle Box or Bag',
    );
    expect(formatAttributeValue(field('tackle', 'tackle_type'), 'Pliers and tools')).toBe(
      'Pliers and Tools',
    );
    expect(formatAttributeValue(field('electronics', 'device_type'), 'Forward-facing sonar')).toBe(
      'Forward-Facing Sonar',
    );
  });

  it('answers a yes/no attribute with Yes or No, stored as words or as a boolean', () => {
    const transducer = field('electronics', 'transducer_included');
    expect(formatAttributeValue(transducer, 'Yes')).toBe('Yes');
    expect(formatAttributeValue(transducer, 'No')).toBe('No');
    expect(formatAttributeValue(transducer, true)).toBe('Yes');
    expect(formatAttributeValue(transducer, false)).toBe('No');
    // A boolean means nothing to an option list that is not yes/no.
    expect(formatAttributeValue(field('rods', 'power'), true)).toBeNull();
  });

  it('trims text and keeps what the seller wrote', () => {
    expect(formatAttributeValue(field('lures', 'color'), '  Sexy Shad ')).toBe('Sexy Shad');
    expect(formatAttributeValue(field('reels', 'size'), '5/6 wt')).toBe('5/6 wt');
  });

  it('adds the usual notation to a bare gear ratio or hook size', () => {
    expect(formatAttributeValue(field('reels', 'gear_ratio'), '6.2')).toBe('6.2:1');
    expect(formatAttributeValue(field('reels', 'gear_ratio'), '7.1:1')).toBe('7.1:1');
    expect(formatAttributeValue(field('flies', 'hook_size'), '16')).toBe('#16');
    expect(formatAttributeValue(field('flies', 'hook_size'), '#16')).toBe('#16');
    expect(formatAttributeValue(field('flies', 'hook_size'), '2/0')).toBe('2/0');
  });

  it('returns null for an empty, mistyped or retired value', () => {
    expect(formatAttributeValue(field('rods', 'length_ft'), '7')).toBeNull();
    expect(formatAttributeValue(field('rods', 'length_ft'), Number.NaN)).toBeNull();
    expect(formatAttributeValue(field('rods', 'power'), 'Mega')).toBeNull();
    expect(formatAttributeValue(field('rods', 'power'), '')).toBeNull();
    expect(formatAttributeValue(field('lures', 'color'), '   ')).toBeNull();
    expect(formatAttributeValue(field('lures', 'color'), 12)).toBeNull();
    expect(formatAttributeValue(field('lures', 'color'), undefined)).toBeNull();
  });

  it('can word every option in the schema', () => {
    for (const fields of Object.values(LISTING_ATTRIBUTES)) {
      for (const f of fields) {
        if (f.kind !== 'select') continue;
        for (const option of f.options) {
          const worded = formatAttributeValue(f, option);
          expect(worded?.toLowerCase()).toBe(option.toLowerCase());
        }
      }
    }
  });
});

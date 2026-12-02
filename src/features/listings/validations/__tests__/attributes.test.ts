import { describe, expect, it } from 'vitest';
import { Constants } from '@/types/database';
import { LISTING_ATTRIBUTES, getCategoryAttributes } from '@/features/listings/config/attributes';
import { validateListingAttributes } from '@/features/listings/validations/attributes';
import { formatListingAttributes } from '@/features/listings/utils/listing-attributes';

describe('LISTING_ATTRIBUTES config', () => {
  it('covers every listing category, with three to six attributes except "other"', () => {
    for (const category of Constants.public.Enums.listing_category) {
      const fields = getCategoryAttributes(category);
      if (category === 'other') {
        expect(fields).toEqual([]);
      } else {
        expect(fields.length).toBeGreaterThanOrEqual(3);
        expect(fields.length).toBeLessThanOrEqual(6);
      }
    }
  });

  it('uses unique keys within a category and gives every select options', () => {
    for (const fields of Object.values(LISTING_ATTRIBUTES)) {
      const keys = fields.map((f) => f.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const field of fields) {
        if (field.kind === 'select') expect(field.options.length).toBeGreaterThan(1);
      }
    }
  });
});

describe('validateListingAttributes', () => {
  it('accepts known keys with values of the right type', () => {
    const result = validateListingAttributes('rods', {
      rod_type: 'Casting',
      length_ft: 7.25,
      power: 'Medium Heavy',
      action: 'Fast',
      pieces: 1,
    });
    expect(result).toEqual({
      ok: true,
      value: {
        rod_type: 'Casting',
        length_ft: 7.25,
        power: 'Medium Heavy',
        action: 'Fast',
        pieces: 1,
      },
    });
  });

  it('treats null, undefined and an empty object as no attributes', () => {
    expect(validateListingAttributes('rods', null)).toEqual({ ok: true, value: {} });
    expect(validateListingAttributes('rods', undefined)).toEqual({ ok: true, value: {} });
    expect(validateListingAttributes('reels', {})).toEqual({ ok: true, value: {} });
  });

  it('drops attributes the seller left empty', () => {
    expect(
      validateListingAttributes('reels', { reel_type: 'Spinning', size: '  ', hand: null }),
    ).toEqual({
      ok: true,
      value: { reel_type: 'Spinning' },
    });
  });

  it('trims short text', () => {
    expect(validateListingAttributes('reels', { gear_ratio: ' 7.1:1 ' })).toEqual({
      ok: true,
      value: { gear_ratio: '7.1:1' },
    });
  });

  it('rejects a key the category does not define', () => {
    const result = validateListingAttributes('rods', { gear_ratio: '7.1:1' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/gear_ratio/);
  });

  it('rejects any attribute for "other"', () => {
    expect(validateListingAttributes('other', { color: 'red' }).ok).toBe(false);
  });

  it('rejects a select value that is not one of its options', () => {
    expect(validateListingAttributes('rods', { power: 'Super Heavy' }).ok).toBe(false);
  });

  it('rejects a number field given a string, a non-finite number, or one out of range', () => {
    expect(validateListingAttributes('rods', { length_ft: '7' }).ok).toBe(false);
    expect(validateListingAttributes('rods', { length_ft: Number.NaN }).ok).toBe(false);
    expect(validateListingAttributes('rods', { length_ft: 0 }).ok).toBe(false);
    expect(validateListingAttributes('rods', { length_ft: 400 }).ok).toBe(false);
  });

  it('rejects a fraction where the number must be whole', () => {
    expect(validateListingAttributes('rods', { pieces: 2.5 }).ok).toBe(false);
  });

  it('rejects text that is too long or not a string', () => {
    expect(validateListingAttributes('reels', { size: 'x'.repeat(200) }).ok).toBe(false);
    expect(validateListingAttributes('reels', { size: 2500 }).ok).toBe(false);
  });

  it('rejects a body that is not a plain object', () => {
    expect(validateListingAttributes('rods', ['Fast']).ok).toBe(false);
    expect(validateListingAttributes('rods', 'Fast').ok).toBe(false);
  });

  it('rejects attributes for an unknown category', () => {
    expect(validateListingAttributes('boats' as never, { length_ft: 12 }).ok).toBe(false);
  });
});

describe('formatListingAttributes', () => {
  it('returns filled attributes in config order with labels and units', () => {
    expect(
      formatListingAttributes('rods', { action: 'Fast', length_ft: 7, power: 'Medium', pieces: 2 }),
    ).toEqual([
      { key: 'length_ft', label: 'Length', value: '7 ft' },
      { key: 'power', label: 'Power', value: 'Medium' },
      { key: 'action', label: 'Action', value: 'Fast' },
      { key: 'pieces', label: 'Pieces', value: '2' },
    ]);
  });

  it('omits empty, unknown and mistyped values', () => {
    expect(
      formatListingAttributes('reels', { reel_type: '', bogus: 'x', max_drag_lb: 'lots' }),
    ).toEqual([]);
  });

  it('handles a missing or non-object attributes value', () => {
    expect(formatListingAttributes('rods', null)).toEqual([]);
    expect(formatListingAttributes('other', { color: 'red' })).toEqual([]);
  });
});

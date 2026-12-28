import { describe, expect, it } from 'vitest';
import { checkListingWriteFields } from '@/features/listings/validations/listing-write';

describe('checkListingWriteFields', () => {
  it('validates attributes against the category in the same write', () => {
    expect(
      checkListingWriteFields({ category: 'reels', attributes: { reel_type: 'Fly' } }, null),
    ).toEqual({ ok: true, fields: { category: 'reels', attributes: { reel_type: 'Fly' } } });
  });

  it('validates attributes against the stored category when the write does not change it', () => {
    expect(checkListingWriteFields({ attributes: { power: 'Medium' } }, 'rods')).toEqual({
      ok: true,
      fields: { attributes: { power: 'Medium' } },
    });
    expect(checkListingWriteFields({ attributes: { power: 'Medium' } }, 'reels').ok).toBe(false);
  });

  it('rejects unknown keys and mistyped values', () => {
    expect(checkListingWriteFields({ attributes: { colour: 'red' } }, 'rods').ok).toBe(false);
    expect(checkListingWriteFields({ attributes: { pieces: 'two' } }, 'rods').ok).toBe(false);
  });

  it('rejects attributes when there is no category to check them against', () => {
    expect(checkListingWriteFields({ attributes: { power: 'Medium' } }, null).ok).toBe(false);
  });

  it('clears attributes when the category changes and none are sent', () => {
    expect(checkListingWriteFields({ category: 'reels' }, 'rods')).toEqual({
      ok: true,
      fields: { category: 'reels', attributes: {} },
    });
  });

  it('leaves attributes alone when the category is resent unchanged', () => {
    expect(checkListingWriteFields({ category: 'rods', title: 'x' }, 'rods')).toEqual({
      ok: true,
      fields: { category: 'rods', title: 'x' },
    });
  });

  it('requires local_pickup to be a boolean', () => {
    expect(checkListingWriteFields({ local_pickup: true }, 'watercraft')).toEqual({
      ok: true,
      fields: { local_pickup: true },
    });
    expect(checkListingWriteFields({ local_pickup: 'yes' }, 'watercraft').ok).toBe(false);
  });
});

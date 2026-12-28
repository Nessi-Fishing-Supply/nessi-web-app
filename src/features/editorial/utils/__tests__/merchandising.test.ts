import { describe, it, expect } from 'vitest';

import {
  MERCH_MIN_LISTINGS,
  hasEnoughStock,
  selectPriceDrops,
  withoutRepeats,
} from '@/features/editorial/utils/merchandising';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

const NOW = new Date('2026-12-01T12:00:00Z');

function listing(id: string, price_cents: number): ListingWithPhotos {
  return { id, price_cents } as unknown as ListingWithPhotos;
}

function drop(listing_id: string, old_price_cents: number, new_price_cents: number, days = 1) {
  return {
    listing_id,
    old_price_cents,
    new_price_cents,
    created_at: new Date(NOW.getTime() - days * 86_400_000).toISOString(),
  };
}

describe('hasEnoughStock', () => {
  it('requires the minimum number of listings before a row may render', () => {
    expect(hasEnoughStock(Array(MERCH_MIN_LISTINGS - 1).fill(0))).toBe(false);
    expect(hasEnoughStock(Array(MERCH_MIN_LISTINGS).fill(0))).toBe(true);
  });
});

describe('selectPriceDrops', () => {
  it('pairs a listing with the price it dropped from, biggest drop first', () => {
    const result = selectPriceDrops(
      [drop('a', 10000, 9000), drop('b', 10000, 5000)],
      [listing('a', 9000), listing('b', 5000)],
      NOW,
    );
    expect(result.map((r) => [r.listing.id, r.previousPriceCents])).toEqual([
      ['b', 10000],
      ['a', 10000],
    ]);
  });

  it('uses only the latest drop for a listing', () => {
    const result = selectPriceDrops(
      [drop('a', 10000, 9000, 5), drop('a', 9000, 8000, 1)],
      [listing('a', 8000)],
      NOW,
    );
    expect(result).toHaveLength(1);
    expect(result[0].previousPriceCents).toBe(9000);
  });

  it('ignores drops older than thirty days', () => {
    expect(selectPriceDrops([drop('a', 10000, 9000, 40)], [listing('a', 9000)], NOW)).toEqual([]);
  });

  it('ignores a drop the seller has since raised back', () => {
    expect(selectPriceDrops([drop('a', 10000, 9000)], [listing('a', 10000)], NOW)).toEqual([]);
  });

  it('ignores drops for listings that are not in the active set', () => {
    expect(selectPriceDrops([drop('gone', 10000, 9000)], [listing('a', 9000)], NOW)).toEqual([]);
  });
});

describe('withoutRepeats', () => {
  const row = (id: string, ids: string[]) => ({
    id,
    items: ids.map((i) => ({ listing: { id: i } })),
  });
  const ids = (r: { items: { listing: { id: string } }[] }) => r.items.map((i) => i.listing.id);

  it('moves what the page has already shown to the back of each row', () => {
    const [first] = withoutRepeats([row('a', ['1', '2', '3', '4'])], ['1', '3'], 3);
    expect(ids(first)).toEqual(['2', '4', '1']);
  });

  it('counts the cards an earlier row took as shown for the rows after it', () => {
    const [first, second] = withoutRepeats(
      [row('a', ['1', '2', '3']), row('b', ['2', '1', '4', '5'])],
      [],
      2,
    );
    expect(ids(first)).toEqual(['1', '2']);
    expect(ids(second)).toEqual(['4', '5']);
  });

  it('does not count a card that was cut from an earlier row', () => {
    const [, second] = withoutRepeats([row('a', ['1', '2', '3']), row('b', ['3', '9'])], [], 2);
    expect(ids(second)).toEqual(['3', '9']);
  });

  it('keeps every other field of the row and never drops a row', () => {
    const rows = withoutRepeats([{ ...row('a', ['1']), title: 'A' }], ['1'], 5);
    expect(rows).toEqual([{ id: 'a', title: 'A', items: [{ listing: { id: '1' } }] }]);
  });
});

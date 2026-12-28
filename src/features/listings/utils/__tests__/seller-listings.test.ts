import { describe, it, expect } from 'vitest';

import type { SellerListing } from '@/features/listings/types/listing';
import {
  attentionReason,
  draftProgress,
  filterSellerListings,
  formatHoldTime,
  isOnHold,
  sellerTabCount,
  sortSellerListings,
} from '../seller-listings';

const NOW = new Date('2026-12-02T15:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number) {
  return new Date(NOW.getTime() - days * DAY_MS).toISOString();
}

function make(overrides: Partial<SellerListing> = {}): SellerListing {
  return {
    id: 'l1',
    title: 'Shimano Stradic FL 2500',
    description: 'A smooth reel that has seen two seasons on the creek.',
    status: 'active',
    price_cents: 15000,
    category: 'reels',
    condition: 'good',
    shipping_paid_by: 'buyer',
    shipping_price_cents: 1200,
    weight_oz: 20,
    local_pickup: false,
    location_city: null,
    location_state: null,
    view_count: 0,
    watcher_count: 0,
    published_at: daysAgo(3),
    created_at: daysAgo(4),
    updated_at: daysAgo(1),
    listing_photos: [{ id: 'p1' }, { id: 'p2' }],
    hold_until: null,
    ...overrides,
  } as unknown as SellerListing;
}

describe('isOnHold', () => {
  it('is true only while a reserved listing carries a hold that has not ended', () => {
    const live = make({ status: 'reserved', hold_until: '2026-12-02T15:08:00.000Z' });
    const lapsed = make({ status: 'reserved', hold_until: '2026-12-02T14:58:00.000Z' });
    const noRow = make({ status: 'reserved', hold_until: null });
    expect(isOnHold(live, NOW)).toBe(true);
    expect(isOnHold(lapsed, NOW)).toBe(false);
    expect(isOnHold(noRow, NOW)).toBe(false);
    expect(isOnHold(make(), NOW)).toBe(false);
  });
});

describe('formatHoldTime', () => {
  it('reads as a clock time', () => {
    expect(formatHoldTime('2026-12-02T15:42:00.000Z', 'UTC')).toBe('3:42 PM');
  });
});

describe('filterSellerListings and sellerTabCount', () => {
  const listings = [
    make({ id: 'a', status: 'active', title: 'Sage X fly rod' }),
    make({ id: 'b', status: 'reserved', hold_until: '2026-12-02T15:08:00.000Z' }),
    make({ id: 'c', status: 'draft' }),
    make({ id: 'd', status: 'sold' }),
    make({ id: 'e', status: 'archived' }),
    make({ id: 'f', status: 'deleted' }),
  ];

  it('counts a held listing as active', () => {
    expect(sellerTabCount(listings, 'active')).toBe(2);
    expect(filterSellerListings(listings, { tab: 'active', query: '' }).map((l) => l.id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('never shows deleted listings under All', () => {
    expect(sellerTabCount(listings, 'all')).toBe(5);
  });

  it('matches the search against the title, ignoring case and outer spaces', () => {
    expect(
      filterSellerListings(listings, { tab: 'all', query: '  SAGE ' }).map((l) => l.id),
    ).toEqual(['a']);
  });
});

describe('sortSellerListings', () => {
  const older = make({
    id: 'older',
    published_at: daysAgo(10),
    price_cents: 5000,
    watcher_count: 9,
  });
  const newer = make({
    id: 'newer',
    published_at: daysAgo(1),
    price_cents: 9000,
    watcher_count: 1,
  });
  const draft = make({ id: 'draft', status: 'draft', published_at: null, created_at: daysAgo(0) });

  it('sorts newest first by default', () => {
    expect(sortSellerListings([older, newer], 'newest', NOW).map((l) => l.id)).toEqual([
      'newer',
      'older',
    ]);
  });

  it('sorts by price both ways and by watchers', () => {
    expect(sortSellerListings([older, newer], 'price_high', NOW)[0].id).toBe('newer');
    expect(sortSellerListings([newer, older], 'price_low', NOW)[0].id).toBe('older');
    expect(sortSellerListings([newer, older], 'watched', NOW)[0].id).toBe('older');
  });

  it('puts listings that need the seller first, then the newest', () => {
    const stale = make({ id: 'stale', published_at: daysAgo(45), watcher_count: 0 });
    const sorted = sortSellerListings([newer, stale, draft, older], 'attention', NOW);
    expect(sorted.map((l) => l.id)).toEqual(['draft', 'stale', 'newer', 'older']);
  });

  it('does not mutate its input', () => {
    const input = [older, newer];
    sortSellerListings(input, 'newest', NOW);
    expect(input.map((l) => l.id)).toEqual(['older', 'newer']);
  });
});

describe('attentionReason', () => {
  it('names an unfinished draft, a listing nobody watches after 30 days, and a thin photo set', () => {
    expect(attentionReason(make({ status: 'draft', listing_photos: [] }), NOW)).toBe(
      'Unfinished draft',
    );
    expect(attentionReason(make({ published_at: daysAgo(31) }), NOW)).toBe(
      'No watchers after 31 days',
    );
    expect(attentionReason(make({ listing_photos: [{ id: 'p' }] as never }), NOW)).toBe(
      'Only 1 photo',
    );
    expect(attentionReason(make(), NOW)).toBeNull();
  });
});

describe('draftProgress', () => {
  it('names what a blank draft still needs and resumes at Photos', () => {
    const progress = draftProgress(
      make({
        status: 'draft',
        title: 'Untitled Draft',
        description: null,
        price_cents: 0,
        listing_photos: [],
        shipping_paid_by: null,
        local_pickup: false,
      }),
    );
    expect(progress.missing).toEqual(['photos', 'title', 'description', 'price', 'shipping']);
    expect(progress.resumeStep).toBe(1);
    expect(progress.isComplete).toBe(false);
  });

  it('takes a short title as a title: there is no minimum length', () => {
    expect(draftProgress(make({ status: 'draft', title: 'Sage X' })).missing).not.toContain(
      'title',
    );
    expect(draftProgress(make({ status: 'draft', title: '  ' })).missing).toContain('title');
  });

  it('still reads a draft saved under the earlier "Untitled draft" as having no title', () => {
    const progress = draftProgress(make({ status: 'draft', title: 'Untitled draft' }));
    expect(progress.missing).toContain('title');
  });

  it('resumes at the first unfinished step', () => {
    const progress = draftProgress(make({ status: 'draft', price_cents: 0 }));
    expect(progress.missing).toEqual(['price']);
    expect(progress.resumeStep).toBe(4);
  });

  it('asks for a buyer-paid shipping price and a pickup area', () => {
    expect(draftProgress(make({ shipping_price_cents: null })).missing).toEqual(['shipping']);
    expect(
      draftProgress(make({ shipping_paid_by: null, local_pickup: true, location_city: null }))
        .missing,
    ).toEqual(['pickup area']);
  });

  it('sends a finished draft to Review', () => {
    const progress = draftProgress(make({ status: 'draft' }));
    expect(progress.missing).toEqual([]);
    expect(progress.isComplete).toBe(true);
    expect(progress.resumeStep).toBe(6);
  });
});

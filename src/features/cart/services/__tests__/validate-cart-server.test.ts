import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The cart page removes every row `validateCartServer` reports as removed. A listing in someone's
 * checkout is `reserved`; it used to come back as `deactivated`, so pressing Back to cart during
 * your own checkout deleted your own lines — and every other shopper with it in their cart lost it.
 */

const db = vi.hoisted(() => ({
  cart: [] as unknown[],
  reservations: [] as unknown[],
}));

function chain(result: () => { data: unknown; error: null }) {
  const link: Record<string, unknown> = {};
  for (const name of ['select', 'eq', 'in', 'is', 'order']) link[name] = () => link;
  link.then = (resolve: (v: unknown) => void) => resolve(result());
  return link;
}

vi.mock('@/libs/supabase/server', () => ({
  createClient: async () => ({
    from: (table: string) =>
      chain(() => ({ data: table === 'cart_items' ? db.cart : [], error: null })),
  }),
}));
vi.mock('@/libs/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) =>
      chain(() => ({ data: table === 'reservations' ? db.reservations : [], error: null })),
  }),
}));
vi.mock('@/features/blocks/services/trade-access-server', () => ({
  blockedListingIdsForBuyer: vi.fn(async () => new Set()),
}));

import { getCartServer, validateCartServer } from '../cart-server';

const ME = 'buyer-me';
const minutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();

function row(listingId: string, status: string) {
  return {
    id: `cart-${listingId}`,
    listing_id: listingId,
    user_id: ME,
    price_at_add: 5000,
    quantity: 1,
    fulfillment_method: null,
    listing: {
      title: `Listing ${listingId}`,
      price_cents: 5000,
      status,
      seller_id: 'seller-1',
      shop_id: null,
      quantity: 1,
      listing_photos: [],
    },
  };
}

describe('validateCartServer and held listings', () => {
  beforeEach(() => {
    db.cart = [
      row('mine', 'reserved'),
      row('theirs', 'reserved'),
      row('lapsed', 'reserved'),
      row('sold', 'sold'),
      row('archived', 'archived'),
    ];
    db.reservations = [
      { listing_id: 'mine', reserved_by: ME, reserved_until: minutes(5) },
      { listing_id: 'theirs', reserved_by: 'someone-else', reserved_until: minutes(5) },
      { listing_id: 'lapsed', reserved_by: 'someone-else', reserved_until: minutes(-1) },
    ];
  });

  it('keeps held listings in the cart and removes only sold or off-sale ones', async () => {
    const result = await validateCartServer(ME);

    expect(result.removed.map((r) => [r.item.listing_id, r.reason])).toEqual([
      ['sold', 'sold'],
      ['archived', 'deactivated'],
    ]);
    expect(result.valid.map((i) => i.listing_id)).toEqual(['mine', 'theirs', 'lapsed']);
  });

  it("marks each line's hold: the shopper's own, someone else's live one, or none", async () => {
    const items = await getCartServer(ME);
    expect(Object.fromEntries(items.map((i) => [i.listing_id, i.hold]))).toMatchObject({
      mine: 'own',
      theirs: 'other',
      lapsed: null,
    });
  });
});

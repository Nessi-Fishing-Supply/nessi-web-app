import { describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));

import { createOrderFulfillmentStore } from '../order-fulfillment-store';
import { ListingUnavailableError } from '../create-orders-from-payment';

/** Just enough of the admin client for the store: `.from(t).select().eq().maybeSingle()` and rpc. */
function fakeAdmin(
  rows: Record<string, unknown>,
  rpc: (name: string) => { data: unknown; error: { message: string } | null } = () => ({
    data: null,
    error: null,
  }),
) {
  const chain = (table: string) => {
    const link: Record<string, unknown> = {};
    link.select = () => link;
    link.eq = () => link;
    link.maybeSingle = async () => ({ data: rows[table] ?? null, error: null });
    return link;
  };
  return { from: chain, rpc: vi.fn(async (name: string) => rpc(name)) } as never;
}

const listing = {
  id: 'rod',
  status: 'reserved',
  quantity: 1,
  deleted_at: null,
};

describe('order fulfillment store — listing state', () => {
  it("reports the buyer's own expired hold as theirs, so the payment is not refunded", async () => {
    const store = createOrderFulfillmentStore(
      fakeAdmin({
        listings: listing,
        reservations: {
          reserved_by: 'buyer-1',
          reserved_until: new Date(Date.now() - 60_000).toISOString(),
        },
      }),
    );

    const state = await store.getListingState('rod');

    expect(state).toMatchObject({ status: 'reserved', reservedBy: 'buyer-1', holdExpired: true });
  });

  it('reports a live hold as live', async () => {
    const store = createOrderFulfillmentStore(
      fakeAdmin({
        listings: listing,
        reservations: {
          reserved_by: 'other',
          reserved_until: new Date(Date.now() + 60_000).toISOString(),
        },
      }),
    );
    expect(await store.getListingState('rod')).toMatchObject({
      reservedBy: 'other',
      holdExpired: false,
    });
  });
});

describe('order fulfillment store — createOrder', () => {
  it('turns the database refusing the sale into ListingUnavailableError', async () => {
    const store = createOrderFulfillmentStore(
      fakeAdmin({}, () => ({ data: null, error: { message: 'listing_unavailable: rod' } })),
    );
    await expect(
      store.createOrder({
        checkoutId: 'co-1',
        listingId: 'rod',
        buyerId: 'buyer-1',
        buyerEmail: 'b@nessi.test',
        sellerId: 's',
        stripePaymentIntentId: 'pi',
        amountCents: 1,
        nessiFeeCents: 0,
        shippingCostCents: 0,
        quantity: 1,
        shippingAddress: null,
        fulfillmentMethod: 'pickup',
      }),
    ).rejects.toBeInstanceOf(ListingUnavailableError);
  });
});

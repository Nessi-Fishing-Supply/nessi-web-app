// @vitest-environment node
/**
 * An accepted offer buys exactly one unit, once (review finding), against the real local database:
 *
 *   - checkout prices one unit at the agreed amount while the offer is accepted, unexpired and
 *     unconsumed, and says which offer did it;
 *   - the order that pays for it consumes the offer in the same transaction;
 *   - a second purchase inside the 4-hour window is priced at the asking price, and a payment
 *     that still names the consumed offer is refused (refunded) instead of creating an order;
 *   - the cart shows the agreed price for that line while it is good.
 *
 * Creates a three-unit listing for Tom and an accepted offer from Dana; removes both afterwards.
 *
 *   pnpm vitest run src/features/checkout/__tests__/offer-once.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SEED, adminClient, localDb, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

describe.skipIf(!reachable)('an accepted offer is used once', () => {
  let admin: SupabaseClient;
  let listingId: string;
  let threadId: string;
  let offerId: string;
  const orderIds: string[] = [];

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
    admin = adminClient();
    const { data: listing, error } = await admin
      .from('listings')
      .insert({
        title: 'Offer-once test spinnerbaits',
        category: 'lures',
        condition: 'new_with_tags',
        price_cents: 10000,
        quantity: 3,
        status: 'active',
        seller_id: SEED.tom.id,
        member_id: SEED.tom.id,
        shipping_paid_by: 'seller',
      })
      .select('id')
      .single();
    if (error) throw error;
    listingId = listing.id;
    const { data: thread } = await admin
      .from('message_threads')
      .insert({ type: 'offer', created_by: SEED.dana.id, listing_id: listingId })
      .select('id')
      .single();
    threadId = thread!.id;
    const { data: offer, error: offerError } = await admin
      .from('offers')
      .insert({
        thread_id: threadId,
        listing_id: listingId,
        buyer_id: SEED.dana.id,
        seller_id: SEED.tom.id,
        offered_by: SEED.dana.id,
        amount_cents: 8000,
        status: 'accepted',
        expires_at: new Date(Date.now() + 4 * 3600_000).toISOString(),
      })
      .select('id')
      .single();
    if (offerError) throw offerError;
    offerId = offer.id;
    await admin.from('cart_items').delete().eq('user_id', SEED.dana.id);
    const cart = await admin.from('cart_items').insert({
      user_id: SEED.dana.id,
      listing_id: listingId,
      price_at_add: 100,
      quantity: 1,
    });
    if (cart.error) throw cart.error;
  });

  afterAll(async () => {
    await admin.from('cart_items').delete().eq('listing_id', listingId);
    if (orderIds.length) await admin.from('orders').delete().in('id', orderIds);
    await admin.from('message_threads').delete().eq('id', threadId);
    await admin.from('listings').delete().eq('id', listingId);
    vi.unstubAllEnvs();
  });

  async function candidates() {
    session.client = (await signInAs(SEED.dana.email)).client;
    const { createCheckoutRepository } = await import('@/features/checkout/services/checkout-deps');
    return createCheckoutRepository(admin as never).loadCandidates(SEED.dana.id);
  }

  async function buy(withOffer: string | null) {
    const { createOrderFulfillmentStore } =
      await import('@/features/orders/services/order-fulfillment-store');
    const id = await createOrderFulfillmentStore(admin as never).createOrder({
      checkoutId: null,
      listingId,
      buyerId: SEED.dana.id,
      buyerEmail: SEED.dana.email,
      sellerId: SEED.tom.id,
      stripePaymentIntentId: `test_pi_offer_${crypto.randomUUID()}`,
      amountCents: withOffer ? 8000 : 10000,
      nessiFeeCents: 600,
      shippingCostCents: 0,
      quantity: 1,
      shippingAddress: null,
      fulfillmentMethod: 'shipping',
      offerId: withOffer,
    });
    if (id) orderIds.push(id);
    return id;
  }

  it('prices the line at the offer and names the offer', async () => {
    const [line] = await candidates();
    expect(line.agreedPriceCents).toBe(8000);
    expect(line.agreedOfferId).toBe(offerId);
  });

  it('shows the agreed price in the cart', async () => {
    session.client = (await signInAs(SEED.dana.email)).client;
    const { getCartServer } = await import('@/features/cart/services/cart-server');
    const cart = await getCartServer(SEED.dana.id);
    const item = cart.find((i) => i.listing_id === listingId)!;
    expect(item.offer_price_cents).toBe(8000);
  });

  it('consumes the offer with the order, and refuses it after', async () => {
    expect(await buy(offerId)).toEqual(expect.any(String));
    const { data: offer } = await admin
      .from('offers')
      .select('consumed_at, consumed_order_id')
      .eq('id', offerId)
      .single();
    expect(offer!.consumed_at).not.toBeNull();
    expect(offer!.consumed_order_id).toBe(orderIds[0]);

    await expect(buy(offerId)).rejects.toThrow(/unavailable/);
    expect(orderIds).toHaveLength(1);

    // The buyer adds another unit inside the 4-hour window: the asking price, in cart and checkout.
    await admin
      .from('cart_items')
      .insert({ user_id: SEED.dana.id, listing_id: listingId, price_at_add: 100, quantity: 1 });
    const [line] = await candidates();
    expect(line.agreedPriceCents ?? null).toBeNull();
    const { getCartServer } = await import('@/features/cart/services/cart-server');
    const item = (await getCartServer(SEED.dana.id)).find((i) => i.listing_id === listingId);
    expect(item?.offer_price_cents ?? null).toBeNull();
  });
});

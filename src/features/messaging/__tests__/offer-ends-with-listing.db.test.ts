// @vitest-environment node
/**
 * An offer whose listing leaves the market carries that outcome itself, against the real local
 * database — so what the buyer is told and what checkout allows agree:
 *
 *   - archiving the listing ends Dana's accepted offer (the row, not just its notification);
 *   - reactivating the listing inside the 4-hour window does not revive it: checkout no longer
 *     prices the line at the offer, and an order naming it is refused (refunded);
 *   - an ended pending offer cannot be accepted;
 *   - a listing marked sold by hand tells the offer's buyer, neutrally, that the seller marked it
 *     sold — the app cannot know who bought it.
 *
 * Creates a listing for Tom and Dana's offers on it; removes them afterwards.
 *
 *   pnpm vitest run src/features/messaging/__tests__/offer-ends-with-listing.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SEED, adminClient, localDb, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

const TITLE = 'Offer-ends test crankbaits';

describe.skipIf(!reachable)('an offer ends with its listing', () => {
  let admin: SupabaseClient;
  let listingId: string;
  let threadId: string;

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
    admin = adminClient();
    const { data: listing, error } = await admin
      .from('listings')
      .insert({
        title: TITLE,
        category: 'lures',
        condition: 'new_with_tags',
        price_cents: 10000,
        quantity: 1,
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
  });

  afterAll(async () => {
    await admin.from('notifications').delete().contains('data', { listing_id: listingId });
    await admin.from('message_threads').delete().eq('id', threadId);
    await admin.from('listings').delete().eq('id', listingId);
    vi.unstubAllEnvs();
  });

  async function offer(status: 'accepted' | 'pending') {
    const { data, error } = await admin
      .from('offers')
      .insert({
        thread_id: threadId,
        listing_id: listingId,
        buyer_id: SEED.dana.id,
        seller_id: SEED.tom.id,
        offered_by: SEED.dana.id,
        amount_cents: 8000,
        status,
        expires_at: new Date(Date.now() + 4 * 3600_000).toISOString(),
      })
      .select('id')
      .single();
    if (error) throw error;
    const { error: nError } = await admin.from('notifications').insert({
      user_id: SEED.dana.id,
      type: 'offer_accepted',
      title: 'Offer accepted',
      body: `${TITLE}. Check out within 4 hours to get this price.`,
      data: { offer_id: data.id, listing_id: listingId },
    });
    if (nError) throw nError;
    return data.id as string;
  }

  async function danaNotice(offerId: string) {
    const { data } = await admin
      .from('notifications')
      .select('body, is_read')
      .eq('user_id', SEED.dana.id)
      .contains('data', { offer_id: offerId })
      .single();
    return data as { body: string; is_read: boolean };
  }

  it('archiving the listing ends the accepted offer itself, not only its notification', async () => {
    const offerId = await offer('accepted');
    await admin.from('listings').update({ status: 'archived' }).eq('id', listingId);
    const { settleListingOffersServer } =
      await import('@/features/messaging/services/settle-listing-offers');
    await settleListingOffersServer(listingId, 'unavailable');

    const { data: row } = await admin
      .from('offers')
      .select('status, ended_at, ended_reason')
      .eq('id', offerId)
      .single();
    expect(row!.ended_at).not.toBeNull();
    expect(row!.ended_reason).toBe('unavailable');
    expect((await danaNotice(offerId)).body).toBe(
      `${TITLE}. No longer listed, so this offer has ended.`,
    );

    // Reactivated inside the window: the offer stays ended.
    await admin.from('listings').update({ status: 'active' }).eq('id', listingId);
    const { getAgreedOffers } = await import('@/features/checkout/services/agreed-offers-server');
    expect((await getAgreedOffers(admin, SEED.dana.id, [listingId])).size).toBe(0);

    const { createOrderFulfillmentStore } =
      await import('@/features/orders/services/order-fulfillment-store');
    await expect(
      createOrderFulfillmentStore(admin as never).createOrder({
        checkoutId: null,
        listingId,
        buyerId: SEED.dana.id,
        buyerEmail: SEED.dana.email,
        sellerId: SEED.tom.id,
        stripePaymentIntentId: `test_pi_ended_${crypto.randomUUID()}`,
        amountCents: 8000,
        nessiFeeCents: 480,
        shippingCostCents: 0,
        quantity: 1,
        shippingAddress: null,
        fulfillmentMethod: 'shipping',
        offerId,
      }),
    ).rejects.toThrow('listing_unavailable');
  });

  it('an ended pending offer cannot be accepted', async () => {
    const offerId = await offer('pending');
    await admin.from('listings').update({ status: 'archived' }).eq('id', listingId);
    const { settleListingOffersServer } =
      await import('@/features/messaging/services/settle-listing-offers');
    await settleListingOffersServer(listingId, 'unavailable');
    await admin.from('listings').update({ status: 'active' }).eq('id', listingId);

    session.client = (await signInAs(SEED.tom.email)).client;
    const { acceptOfferServer } = await import('@/features/messaging/services/offers-server');
    await expect(acceptOfferServer(SEED.tom.id, offerId)).rejects.toMatchObject({ status: 409 });
    await admin.from('offers').update({ status: 'declined' }).eq('id', offerId);
  });

  it('marked sold by hand, the buyer is told the seller marked it sold — not who bought it', async () => {
    const offerId = await offer('accepted');
    const { settleListingOffersServer } =
      await import('@/features/messaging/services/settle-listing-offers');
    await settleListingOffersServer(listingId, 'marked_sold');
    const notice = await danaNotice(offerId);
    expect(notice.body).toBe(`${TITLE}. The seller marked this item sold.`);
    expect(notice.is_read).toBe(true);
    const { data: row } = await admin
      .from('offers')
      .select('ended_reason')
      .eq('id', offerId)
      .single();
    expect(row!.ended_reason).toBe('marked_sold');
  });
});

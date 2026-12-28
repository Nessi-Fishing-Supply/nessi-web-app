// @vitest-environment node
/**
 * The whole marketplace journey against the real local database, with test payments on:
 *
 *   seller lists an item with a photo → buyer adds it to the cart → starts checkout → test payment
 *   (succeed) → the order exists → seller ships → buyer says it arrived → buyer accepts → order
 *   released with a recorded test transfer → buyer leaves a review.
 *
 * Every step calls the real route handler (and through it the same services), with the Supabase
 * server client swapped for a client signed in as the buyer or the seller — nothing about money,
 * stock or status is faked. Only Stripe is replaced, by the local test provider that
 * `NESSI_TEST_PAYMENTS=1` selects.
 *
 * It skips itself when `.env.local` does not point at a reachable local Supabase (CI has no
 * database), and removes everything it created when it finishes.
 *
 *   pnpm vitest run src/features/checkout/__tests__/journey.db.test.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

type LocalEnv = { url: string; key: string; secret: string };

function readLocalEnv(): LocalEnv | null {
  try {
    const text = readFileSync(path.resolve(__dirname, '../../../../.env.local'), 'utf8');
    const get = (name: string) => text.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim();
    const url = get('NEXT_PUBLIC_SUPABASE_URL');
    const key = get('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
    const secret = get('SUPABASE_SECRET_KEY');
    if (!url || !key || !secret || !/127\.0\.0\.1|localhost/.test(url)) return null;
    return { url, key, secret };
  } catch {
    return null;
  }
}

const env = readLocalEnv();

async function databaseReachable(): Promise<boolean> {
  if (!env) return false;
  try {
    const res = await fetch(`${env.url}/rest/v1/`, { headers: { apikey: env.key } });
    return res.ok;
  } catch {
    return false;
  }
}

const reachable = await databaseReachable();

/** Whoever is "signed in" for the next route call. */
const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

const BUYER = { email: 'dev@nessi.test', password: 'password123' };
const SELLER = { email: 'tom@nessi.test', password: 'password123' };

async function signIn(who: { email: string; password: string }) {
  const client = createSupabaseClient(env!.url, env!.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword(who);
  if (error) throw error;
  return { client, id: data.user.id };
}

const asUser = (client: SupabaseClient) => {
  session.client = client;
};

const json = (body: unknown) =>
  new Request('http://localhost/', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Nessi-Context': 'member' },
    body: JSON.stringify(body),
  });
const params = (id: string) => ({ params: Promise.resolve({ id }) });

const log = (step: string, detail = '') =>
  console.log(`  ✓ ${step}${detail ? ` — ${detail}` : ''}`);

describe.skipIf(!reachable)('marketplace journey with test payments (local database)', () => {
  let admin: SupabaseClient;
  let buyer: Awaited<ReturnType<typeof signIn>>;
  let seller: Awaited<ReturnType<typeof signIn>>;
  const created = {
    listingId: '',
    addressId: '',
    checkoutId: '',
    orderId: '',
    paymentIntentId: '',
    storagePaths: [] as string[],
  };

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', env!.url);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', env!.key);
    vi.stubEnv('SUPABASE_SECRET_KEY', env!.secret);
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    vi.stubEnv('VERCEL_ENV', '');
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    vi.stubEnv('RESEND_API_KEY', '');

    admin = createSupabaseClient(env!.url, env!.secret, { auth: { persistSession: false } });
    buyer = await signIn(BUYER);
    seller = await signIn(SELLER);

    const { count } = await admin
      .from('cart_items')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', buyer.id);
    if (count) throw new Error(`${BUYER.email} must start with an empty cart (has ${count})`);
  });

  afterAll(async () => {
    if (!admin) return;
    if (created.orderId) {
      await admin.from('reviews').delete().eq('order_id', created.orderId);
      await admin.from('orders').delete().eq('id', created.orderId);
    }
    if (created.paymentIntentId) {
      await admin.from('test_payments').delete().eq('payment_intent_id', created.paymentIntentId);
      await admin.from('test_payments').delete().eq('id', created.paymentIntentId);
    }
    if (created.checkoutId) await admin.from('checkouts').delete().eq('id', created.checkoutId);
    if (created.listingId) {
      await admin.from('cart_items').delete().eq('listing_id', created.listingId);
      await admin.from('reservations').delete().eq('listing_id', created.listingId);
      await admin.from('listing_photos').delete().eq('listing_id', created.listingId);
      await admin.from('listings').delete().eq('id', created.listingId);
    }
    if (created.storagePaths.length) {
      await admin.storage.from('listing-images').remove(created.storagePaths);
    }
    if (created.addressId) await admin.from('addresses').delete().eq('id', created.addressId);
    vi.unstubAllEnvs();
  });

  it('lists, sells, ships, delivers, releases and reviews one item end to end', async () => {
    // 1. Seller lists an item with a photo (upload route: full image + thumbnail).
    const { data: listing, error: listingError } = await seller.client
      .from('listings')
      .insert({
        seller_id: seller.id,
        member_id: seller.id,
        title: 'Journey test: Pflueger President 30',
        description: 'Created by journey.db.test.ts and removed when it ends.',
        category: 'reels',
        condition: 'good',
        price_cents: 4200,
        shipping_paid_by: 'buyer',
        shipping_price_cents: 800,
        status: 'draft',
      })
      .select('id')
      .single();
    if (listingError) throw listingError;
    created.listingId = listing.id;

    const photo = await sharp({
      create: { width: 800, height: 600, channels: 3, background: '#2f6f5e' },
    })
      .jpeg()
      .toBuffer();
    const form = new FormData();
    form.set('file', new Blob([new Uint8Array(photo)], { type: 'image/jpeg' }), 'reel.jpg');
    form.set('listingId', listing.id);
    asUser(seller.client);
    const { POST: upload } = await import('@/app/api/listings/upload/route');
    const uploaded = await upload(
      new Request('http://localhost/api/listings/upload', { method: 'POST', body: form }) as never,
    );
    expect(uploaded.status).toBe(200);
    const { url, thumbnailUrl } = await uploaded.json();
    const marker = '/storage/v1/object/public/listing-images/';
    created.storagePaths = [url, thumbnailUrl].map((u: string) => u.split(marker)[1]);
    expect(created.storagePaths[1]).toContain('/thumbs/');
    expect((await fetch(url)).status).toBe(200);
    expect((await fetch(thumbnailUrl)).status).toBe(200);

    const { error: publishError } = await seller.client
      .from('listings')
      .update({ status: 'active', published_at: new Date().toISOString() })
      .eq('id', listing.id);
    if (publishError) throw publishError;
    log('seller listed an item with a photo', `listing ${listing.id}, full + thumb public`);

    // 2. Buyer adds it to the cart and saves an address.
    asUser(buyer.client);
    const { POST: addToCart } = await import('@/app/api/cart/route');
    expect((await addToCart(json({ listingId: listing.id, addedFrom: 'listing' }))).status).toBe(
      200,
    );
    const { data: address, error: addressError } = await buyer.client
      .from('addresses')
      .insert({
        user_id: buyer.id,
        label: 'Journey test',
        line1: '9 Test Landing',
        city: 'Bemidji',
        state: 'MN',
        zip: '56601',
        is_default: false,
      })
      .select('id')
      .single();
    if (addressError) throw addressError;
    created.addressId = address.id;
    log('buyer added it to the cart');

    // 3. Start checkout (validates, reserves, prices).
    const { POST: startCheckout } = await import('@/app/api/checkout/route');
    const startRes = await startCheckout(json({ addressId: address.id }));
    const started = await startRes.json();
    expect(startRes.status, JSON.stringify(started)).toBe(200);
    created.checkoutId = started.checkout.id;
    expect(started.checkout.totals.totalCents).toBe(5000);
    log('checkout started', `${started.checkout.id}, total $50.00`);

    // 4. The pay step reports test mode; the test payment succeeds.
    const { POST: startPayment } = await import('@/app/api/checkout/[id]/payment/route');
    const payRes = await startPayment(json({}), params(created.checkoutId));
    const pay = await payRes.json();
    expect(payRes.status, JSON.stringify(pay)).toBe(200);
    expect(pay).toMatchObject({ state: 'ready', mode: 'test' });

    const { POST: testPayment } = await import('@/app/api/checkout/[id]/test-payment/route');
    const declined = await (
      await testPayment(json({ outcome: 'decline' }), params(created.checkoutId))
    ).json();
    expect(declined.state).toBe('declined');
    const paidRes = await testPayment(json({ outcome: 'succeed' }), params(created.checkoutId));
    const paid = await paidRes.json();
    expect(paidRes.status, JSON.stringify(paid)).toBe(200);
    expect(paid.state).toBe('paid');
    log('test payment', 'declined once, then succeeded');

    // 5. Orders exist, as the confirmation page sees them; the listing sold; the cart emptied.
    const { GET: status } = await import('@/app/api/checkout/[id]/status/route');
    const statusBody = await (
      await status(new Request('http://localhost/'), params(created.checkoutId))
    ).json();
    expect(statusBody).toMatchObject({ status: 'completed', paymentStatus: 'succeeded' });
    expect(statusBody.orders).toHaveLength(1);
    created.orderId = statusBody.orders[0].id;

    const { data: order } = await admin
      .from('orders')
      .select('*')
      .eq('id', created.orderId)
      .single();
    created.paymentIntentId = order.stripe_payment_intent_id;
    expect(order).toMatchObject({ status: 'paid', escrow_status: 'held', amount_cents: 5000 });
    expect(order.stripe_payment_intent_id.startsWith('test_pi_')).toBe(true);
    const { data: soldListing } = await admin
      .from('listings')
      .select('status')
      .eq('id', listing.id)
      .single();
    expect(soldListing?.status).toBe('sold');
    const { count: cartLeft } = await admin
      .from('cart_items')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', buyer.id);
    expect(cartLeft).toBe(0);
    log('order created', `${created.orderId}, ${order.stripe_payment_intent_id}, listing sold`);

    // 6. Seller ships.
    asUser(seller.client);
    const { POST: ship } = await import('@/app/api/orders/[id]/ship/route');
    const shipRes = await ship(
      json({ trackingNumber: '9400100000000000000001', carrier: 'USPS' }),
      params(created.orderId),
    );
    expect(shipRes.status, await shipRes.clone().text()).toBe(200);
    expect((await shipRes.json()).status).toBe('shipped');
    log('seller shipped', 'USPS tracking');

    // 7. Buyer says it arrived (opens the 3-day window).
    asUser(buyer.client);
    const { POST: deliver } = await import('@/app/api/orders/[id]/deliver/route');
    const deliverRes = await deliver(json({}), params(created.orderId));
    expect(deliverRes.status, await deliverRes.clone().text()).toBe(200);
    expect((await deliverRes.json()).status).toBe('delivered');
    log('buyer confirmed arrival');

    // 8. Buyer accepts: escrow releases with a recorded test transfer (the seller never connected
    //    Stripe, which does not block release under test payments).
    const { POST: accept } = await import('@/app/api/orders/[id]/accept/route');
    const acceptRes = await accept(json({}), params(created.orderId));
    expect(acceptRes.status, await acceptRes.clone().text()).toBe(200);
    expect(await acceptRes.json()).toMatchObject({
      status: 'released',
      escrow_status: 'released',
    });
    const { data: transfer } = await admin
      .from('test_payments')
      .select('*')
      .eq('kind', 'transfer')
      .eq('payment_intent_id', order.stripe_payment_intent_id)
      .single();
    expect(transfer?.id.startsWith('test_tr_')).toBe(true);
    expect(transfer?.amount_cents).toBe(order.amount_cents - order.nessi_fee_cents);
    log('buyer accepted, funds released', `${transfer?.id} for ${transfer?.amount_cents}¢`);

    // 9. Buyer leaves a review.
    const { POST: review } = await import('@/app/api/reviews/route');
    const reviewRes = await review(
      json({ order_id: created.orderId, rating: 5, body: 'Smooth reel, packed well.' }),
    );
    expect(reviewRes.status, await reviewRes.clone().text()).toBeLessThan(300);
    const { data: stored } = await admin
      .from('reviews')
      .select('rating, subject_id')
      .eq('order_id', created.orderId)
      .single();
    expect(stored).toMatchObject({ rating: 5, subject_id: seller.id });
    log('buyer left a review', '5 stars on the seller');
  }, 60_000);
});

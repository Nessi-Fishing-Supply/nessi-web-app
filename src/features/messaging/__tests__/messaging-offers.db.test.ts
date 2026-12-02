// @vitest-environment node
/**
 * Messaging and offers end to end against the real local database (audit SB-B1, SB-B2, SB-B3,
 * SB-S5, SB-S15, SB-S18):
 *
 *   buyer starts a thread from a listing → sends a message (the seller is notified) → both read
 *   the inbox and see each other by name → buyer makes an offer (one above the asking price is
 *   refused) → seller counters → buyer accepts the counter → checkout prices the line at the
 *   agreed amount → a second offer is declined → a member messages a shop and sees the shop.
 *
 * Every step calls the real route handler with the Supabase server client swapped for a client
 * signed in as that member, so row level security and the service-role writes are both real.
 * Skips itself when `.env.local` does not point at a reachable local Supabase, and removes what it
 * created when it finishes.
 *
 *   pnpm vitest run src/features/messaging/__tests__/messaging-offers.db.test.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';
import { NextRequest } from 'next/server';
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

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

const BUYER = { email: 'sam@nessi.test', password: 'password123' };
const SELLER = { email: 'tom@nessi.test', password: 'password123' };
const OSPREY_SHOP_ID = '44444444-4444-4444-4444-444444444444';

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

const req = (method: string, body?: unknown, url = 'http://localhost/') =>
  new NextRequest(url, {
    method,
    headers: { 'content-type': 'application/json', 'X-Nessi-Context': 'member' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const idParams = (id: string) => ({ params: Promise.resolve({ id }) });
const threadParams = (thread_id: string) => ({ params: Promise.resolve({ thread_id }) });

type ThreadRow = {
  id: string;
  type: string;
  participants: {
    member: { id: string; first_name: string; last_name: string };
    context_type: string;
    shop?: { shop_name: string } | null;
  }[];
};

describe.skipIf(!reachable)('messaging and offers (local database)', () => {
  let admin: SupabaseClient;
  let buyer: Awaited<ReturnType<typeof signIn>>;
  let seller: Awaited<ReturnType<typeof signIn>>;
  const startedAt = new Date().toISOString();
  const created = {
    listingIds: [] as string[],
    threadIds: [] as string[],
    addressId: '',
    checkoutId: '',
  };

  /** Fire-and-forget notifications land a moment after the response. */
  async function waitForNotification(userId: string, type: string) {
    for (let i = 0; i < 30; i++) {
      const { data } = await admin
        .from('notifications')
        .select('type, title, body, link')
        .eq('user_id', userId)
        .eq('type', type)
        .gte('created_at', startedAt);
      if (data && data.length > 0) return data[0];
      await new Promise((r) => setTimeout(r, 100));
    }
    return null;
  }

  async function makeListing(title: string, priceCents: number) {
    const { data, error } = await admin
      .from('listings')
      .insert({
        seller_id: seller.id,
        member_id: seller.id,
        title,
        description: 'Created by messaging-offers.db.test.ts and removed when it ends.',
        category: 'reels',
        condition: 'good',
        price_cents: priceCents,
        shipping_paid_by: 'seller',
        status: 'active',
        published_at: new Date().toISOString(),
      })
      .select('id')
      .single();
    if (error) throw error;
    created.listingIds.push(data.id);
    return data.id as string;
  }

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
  });

  afterAll(async () => {
    if (!admin) return;
    if (created.checkoutId) {
      await admin.from('checkouts').delete().eq('id', created.checkoutId);
    }
    for (const id of created.listingIds) {
      await admin.from('cart_items').delete().eq('listing_id', id);
      await admin.from('reservations').delete().eq('listing_id', id);
      await admin.from('message_threads').delete().eq('listing_id', id);
    }
    if (created.threadIds.length) {
      await admin.from('message_threads').delete().in('id', created.threadIds);
    }
    for (const id of created.listingIds) {
      await admin.from('listings').delete().eq('id', id);
    }
    if (created.addressId) await admin.from('addresses').delete().eq('id', created.addressId);
    // Only what this run wrote: other database tests may be writing for the same members.
    const threadList = created.threadIds.join(',');
    const listingList = created.listingIds.join(',');
    if (threadList || listingList) {
      await admin
        .from('notifications')
        .delete()
        .in('user_id', [buyer.id, seller.id])
        .gte('created_at', startedAt)
        .or(`data->>thread_id.in.(${threadList}),data->>listing_id.in.(${listingList})`);
    }
    vi.unstubAllEnvs();
  });

  it('runs a conversation and an offer negotiation through to checkout', async () => {
    const threadsRoute = await import('@/app/api/messaging/threads/route');
    const messagesRoute = await import('@/app/api/messaging/threads/[thread_id]/messages/route');
    const offersRoute = await import('@/app/api/offers/route');
    const counterRoute = await import('@/app/api/offers/[id]/counter/route');
    const acceptRoute = await import('@/app/api/offers/[id]/accept/route');
    const declineRoute = await import('@/app/api/offers/[id]/decline/route');

    const listingId = await makeListing('Offers test: Shimano Curado 70', 10000);

    // 1. Start a thread from the listing.
    asUser(buyer.client);
    const startRes = await threadsRoute.POST(
      req('POST', {
        type: 'inquiry',
        participantIds: [buyer.id, seller.id],
        roles: ['buyer', 'seller'],
        listingId,
      }),
    );
    const thread = (await startRes.json()) as ThreadRow;
    expect(startRes.status, JSON.stringify(thread)).toBe(201);
    created.threadIds.push(thread.id);

    // Starting it again finds the same thread.
    const againRes = await threadsRoute.POST(
      req('POST', {
        type: 'inquiry',
        participantIds: [buyer.id, seller.id],
        roles: ['buyer', 'seller'],
        listingId,
      }),
    );
    expect(againRes.status).toBe(409);
    expect(((await againRes.json()) as ThreadRow).id).toBe(thread.id);

    // 2. Send a message; the seller is notified.
    const sendRes = await messagesRoute.POST(
      req('POST', { content: 'Is the drag smooth?' }),
      threadParams(thread.id),
    );
    expect(sendRes.status, await sendRes.clone().text()).toBe(201);
    const messageNote = await waitForNotification(seller.id, 'new_message');
    expect(messageNote?.link).toBe(`/dashboard/messages/${thread.id}`);

    // 3. Both read the inbox and see the other person by name.
    const buyerList = (await (await threadsRoute.GET(req('GET'))).json()) as ThreadRow[];
    const buyerView = buyerList.find((t) => t.id === thread.id)!;
    const sellerSeen = buyerView.participants.find((p) => p.member.id === seller.id);
    expect(sellerSeen?.member.first_name).toBe('Tom');

    asUser(seller.client);
    const sellerList = (await (await threadsRoute.GET(req('GET'))).json()) as ThreadRow[];
    const sellerView = sellerList.find((t) => t.id === thread.id)!;
    expect(sellerView.participants.find((p) => p.member.id === buyer.id)?.member.first_name).toBe(
      'Sam',
    );

    // 4. Offers: above the asking price is refused with a reason; a fair one goes through.
    asUser(buyer.client);
    const tooHigh = await offersRoute.POST(
      req('POST', { listingId, sellerId: seller.id, amountCents: 12000 }),
    );
    expect(tooHigh.status).toBe(400);
    expect((await tooHigh.json()).error).toMatch(/asking price/i);

    const offerRes = await offersRoute.POST(
      req('POST', { listingId, sellerId: seller.id, amountCents: 8000 }),
    );
    const offer = await offerRes.json();
    expect(offerRes.status, JSON.stringify(offer)).toBe(201);
    created.threadIds.push(offer.thread_id);
    expect(offer).toMatchObject({ buyer_id: buyer.id, seller_id: seller.id, offered_by: buyer.id });
    expect(await waitForNotification(seller.id, 'offer_received')).not.toBeNull();

    // The buyer cannot answer their own offer.
    const selfAccept = await acceptRoute.POST(req('POST', {}), idParams(offer.id));
    expect(selfAccept.status).toBe(403);

    // 5. The seller counters.
    asUser(seller.client);
    const counterRes = await counterRoute.POST(
      req('POST', { amountCents: 9000 }),
      idParams(offer.id),
    );
    const counter = await counterRes.json();
    expect(counterRes.status, JSON.stringify(counter)).toBe(201);
    expect(counter).toMatchObject({
      buyer_id: buyer.id,
      seller_id: seller.id,
      offered_by: seller.id,
      status: 'pending',
      parent_offer_id: offer.id,
    });
    expect(await waitForNotification(buyer.id, 'offer_countered')).not.toBeNull();

    // The thread's offers: the original is countered, only the counter is live.
    const threadOffers = (await (
      await offersRoute.GET(
        req('GET', undefined, `http://localhost/api/offers?threadId=${offer.thread_id}`),
      )
    ).json()) as { id: string; status: string }[];
    expect(threadOffers.find((o) => o.id === offer.id)?.status).toBe('countered');
    expect(threadOffers.filter((o) => o.status === 'pending').map((o) => o.id)).toEqual([
      counter.id,
    ]);

    // 6. The buyer accepts the counter.
    asUser(buyer.client);
    const acceptRes = await acceptRoute.POST(req('POST', {}), idParams(counter.id));
    const accepted = await acceptRes.json();
    expect(acceptRes.status, JSON.stringify(accepted)).toBe(200);
    expect(accepted.status).toBe('accepted');
    expect(await waitForNotification(seller.id, 'offer_accepted')).not.toBeNull();

    // 7. Checkout prices the line at the agreed $90.00, not the listed $100.00.
    const { POST: addToCart } = await import('@/app/api/cart/route');
    expect((await addToCart(req('POST', { listingId, addedFrom: 'offer' }))).status).toBe(200);
    const { data: address, error: addressError } = await admin
      .from('addresses')
      .insert({
        user_id: buyer.id,
        label: 'Offers test',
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
    const { POST: startCheckout } = await import('@/app/api/checkout/route');
    const checkoutRes = await startCheckout(req('POST', { addressId: address.id }));
    const started = await checkoutRes.json();
    expect(checkoutRes.status, JSON.stringify(started)).toBe(200);
    created.checkoutId = started.checkout.id;
    const line = started.checkout.groups
      .flatMap((g: { lines: { listingId: string }[] }) => g.lines)
      .find((l: { listingId: string }) => l.listingId === listingId);
    expect(line).toMatchObject({ unitPriceCents: 9000, subtotalCents: 9000 });
    const { DELETE: abandon } = await import('@/app/api/checkout/[id]/route');
    await abandon(req('DELETE'), idParams(created.checkoutId));

    // 8. A second offer, declined by the seller.
    const secondListing = await makeListing('Offers test: Penn Battle III', 6000);
    const secondRes = await offersRoute.POST(
      req('POST', { listingId: secondListing, sellerId: seller.id, amountCents: 5000 }),
    );
    const second = await secondRes.json();
    expect(secondRes.status, JSON.stringify(second)).toBe(201);
    created.threadIds.push(second.thread_id);
    asUser(seller.client);
    const declineRes = await declineRoute.POST(req('POST', {}), idParams(second.id));
    expect(declineRes.status, await declineRes.clone().text()).toBe(200);
    expect((await declineRes.json()).status).toBe('declined');
    expect(await waitForNotification(buyer.id, 'offer_declined')).not.toBeNull();

    // 9. Messaging a shop: the buyer sees the shop, not the owner's personal name.
    asUser(buyer.client);
    const { data: shop } = await admin
      .from('shops')
      .select('owner_id, shop_name')
      .eq('id', OSPREY_SHOP_ID)
      .single();
    const shopRes = await threadsRoute.POST(
      req('POST', {
        type: 'direct',
        participantIds: [buyer.id, shop!.owner_id],
        roles: ['initiator', 'recipient'],
        shopId: OSPREY_SHOP_ID,
      }),
    );
    const shopThread = (await shopRes.json()) as ThreadRow;
    expect([200, 201, 409]).toContain(shopRes.status);
    created.threadIds.push(shopThread.id);
    const other = shopThread.participants.find((p) => p.member.id !== buyer.id);
    expect(other?.context_type).toBe('shop');
    expect(other?.shop?.shop_name).toBe(shop!.shop_name);
  });
});

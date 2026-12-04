// @vitest-environment node
/**
 * A block does not strand an order already in flight, against the real local database.
 *
 * Dev bought Sam's rod and it has shipped; then Sam blocks Dev. While the order is unfinished both
 * can still open and write in their conversation (it says it is limited to the order), Dev still
 * sees it in his inbox, and his order still names the item — without linking to a listing page
 * that would 404 for him. Nothing else reopens: no offer, no new conversation outside the order.
 * Once the order is released the conversation locks like any other.
 *
 * Shop staff: a block between a buyer and one staff member stops that staff member talking to
 * the buyer for the shop; the owner (and other staff) still can.
 *
 * Leaves no block or order behind (the Dev–Sam direct conversation is reused).
 *
 *   pnpm vitest run src/features/blocks/__tests__/block-order-in-flight.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { adminClient, localDb, localDbReachable, signInAs as signIn } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

const SAM = '55550008-0000-4000-8000-000000000008';
const DEV = '55550007-0000-4000-8000-000000000007';
const HANK = '55550001-0000-4000-8000-000000000001';
const HANK_SHOP = '66660001-0000-4000-8000-000000000001';
const SAM_LISTING = 'b0000009-0000-4000-8000-000000000009';

const clients: Record<string, SupabaseClient> = {};
async function signInAs(email: string) {
  if (!clients[email]) clients[email] = (await signIn(email)).client;
  session.client = clients[email];
}

const json = (body: unknown) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Nessi-Context': 'member' },
  body: JSON.stringify(body),
});

async function openOrderThread(orderId: string) {
  const { POST } = await import('@/app/api/messaging/threads/route');
  return POST(new Request('http://localhost/api/messaging/threads', json({ orderId })) as never);
}

async function startPlainThread() {
  const { POST } = await import('@/app/api/messaging/threads/route');
  return POST(
    new Request(
      'http://localhost/api/messaging/threads',
      json({ type: 'direct', participantIds: [DEV, SAM], roles: ['initiator', 'recipient'] }),
    ) as never,
  );
}

async function send(threadId: string, content: string) {
  const { POST } = await import('@/app/api/messaging/threads/[thread_id]/messages/route');
  return POST(
    new Request(
      `http://localhost/api/messaging/threads/${threadId}/messages`,
      json({ content }),
    ) as never,
    { params: Promise.resolve({ thread_id: threadId }) },
  );
}

async function getThread(threadId: string) {
  const { GET } = await import('@/app/api/messaging/threads/[thread_id]/route');
  const res = await GET(
    new Request(`http://localhost/api/messaging/threads/${threadId}`, {
      headers: { 'X-Nessi-Context': 'member' },
    }) as never,
    { params: Promise.resolve({ thread_id: threadId }) },
  );
  return (await res.json()) as { can_send?: boolean; order_only?: boolean };
}

describe.skipIf(!reachable)('a block does not strand an order in flight', () => {
  let admin: SupabaseClient;
  let orderId = '';
  let threadId = '';

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
    admin = adminClient();
    await admin.from('member_blocks').delete().eq('blocker_id', SAM).eq('blocked_id', DEV);
    const { data, error } = await admin
      .from('orders')
      .insert({
        listing_id: SAM_LISTING,
        buyer_id: DEV,
        buyer_email: 'dev@nessi.test',
        seller_id: SAM,
        stripe_payment_intent_id: `test_pi_inflight_${crypto.randomUUID()}`,
        amount_cents: 9900,
        nessi_fee_cents: 594,
        status: 'shipped',
        shipped_at: new Date().toISOString(),
      })
      .select('id')
      .single();
    if (error) throw error;
    orderId = data.id;
  });

  afterAll(async () => {
    await admin.from('member_blocks').delete().eq('blocker_id', SAM).eq('blocked_id', DEV);
    await admin.from('member_blocks').delete().eq('blocker_id', DEV).eq('blocked_id', SAM);
    if (orderId) await admin.from('orders').delete().eq('id', orderId);
    vi.unstubAllEnvs();
  });

  it('after Sam blocks Dev, Dev can still open the order’s conversation from his order', async () => {
    await admin.from('member_blocks').insert({ blocker_id: SAM, blocked_id: DEV });
    await signInAs('dev@nessi.test');
    const res = await openOrderThread(orderId);
    expect([201, 409]).toContain(res.status);
    threadId = ((await res.json()) as { id: string }).id;
    expect(threadId).toBeTruthy();
  });

  it('both can write in it, and both are told it is limited to the order', async () => {
    await signInAs('dev@nessi.test');
    expect((await send(threadId, 'Has it shipped?')).status).toBe(201);
    expect(await getThread(threadId)).toMatchObject({ can_send: true, order_only: true });
    await signInAs('sam@nessi.test');
    expect((await send(threadId, 'Tracking is on the order.')).status).toBe(201);
    expect(await getThread(threadId)).toMatchObject({ can_send: true, order_only: true });
  });

  it('Dev still sees the conversation in his inbox', async () => {
    await signInAs('dev@nessi.test');
    const { getThreadsServer } = await import('@/features/messaging/services/messaging-server');
    const threads = await getThreadsServer(DEV);
    expect(threads.some((t) => t.id === threadId)).toBe(true);
  });

  it('his order still names the item, without a link to the listing page he cannot open', async () => {
    await signInAs('dev@nessi.test');
    const { getOrdersByBuyerServer } = await import('@/features/orders/services/order-server');
    const order = (await getOrdersByBuyerServer()).find((o) => o.id === orderId);
    expect(order?.listing?.title).toBeTruthy();
    expect(order?.listing_reachable).toBe(false);
  });

  it('nothing else reopens: no offer, no conversation outside an order', async () => {
    await signInAs('dev@nessi.test');
    const { POST } = await import('@/app/api/offers/route');
    const offer = await POST(
      new Request(
        'http://localhost/api/offers',
        json({ listingId: SAM_LISTING, sellerId: SAM, amountCents: 8000 }),
      ) as never,
    );
    expect(offer.status).toBe(403);
    expect((await startPlainThread()).status).toBe(403);
  });

  it('once the order is released, the conversation locks', async () => {
    await admin
      .from('orders')
      .update({ status: 'released', escrow_status: 'released' })
      .eq('id', orderId);
    await signInAs('dev@nessi.test');
    expect((await send(threadId, 'Thanks!')).status).toBe(403);
    expect((await getThread(threadId)).can_send).toBe(false);
    expect((await openOrderThread(orderId)).status).toBe(403);
  });

  it('a block with one shop staff member stops that staff member, not the shop', async () => {
    await admin.from('member_blocks').delete().eq('blocker_id', SAM).eq('blocked_id', DEV);
    await admin.from('member_blocks').insert({ blocker_id: DEV, blocked_id: SAM });
    const { threadAccessServer } = await import('@/features/blocks/services/trade-access-server');
    const participants = [
      { member_id: DEV, context_type: 'member', context_id: DEV },
      { member_id: HANK, context_type: 'shop', context_id: HANK_SHOP },
    ];
    const asStaff = await threadAccessServer({
      actorId: SAM,
      actorContext: { type: 'shop', shopId: HANK_SHOP },
      threadType: 'direct',
      participants,
    });
    expect(asStaff.state).toBe('closed');
    const asOwner = await threadAccessServer({
      actorId: HANK,
      actorContext: { type: 'shop', shopId: HANK_SHOP },
      threadType: 'direct',
      participants,
    });
    expect(asOwner.state).toBe('open');
    const asBuyer = await threadAccessServer({
      actorId: DEV,
      actorContext: { type: 'member' },
      threadType: 'direct',
      participants,
    });
    expect(asBuyer.state).toBe('open');
  });
});

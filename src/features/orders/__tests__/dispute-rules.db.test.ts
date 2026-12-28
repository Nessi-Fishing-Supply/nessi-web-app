// @vitest-environment node
/**
 * `open_order_dispute()` decides for itself what can be reported, against the real local
 * database. The buyer calls the RPC directly (as anyone with their session could, skipping the
 * route), so nothing here depends on the route's checks:
 *
 *   - minutes after paying, no reason freezes the order ("other" included);
 *   - "not shipped" opens 5 days after payment for shipping, 7 for pickup;
 *   - item reasons open once the buyer could have the item: from shipment, or for pickup once it
 *     was collected (never while it is still awaiting pickup), and close with the 3-day window;
 *   - "never arrived" means nothing on a pickup order.
 *
 * Orders are inserted with the service role on a seeded listing and deleted afterwards.
 *
 *   pnpm vitest run src/features/orders/__tests__/dispute-rules.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SEED, adminClient, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

// Tom's own listing; Dana buys.
const LISTING = 'b0000004-0000-4000-8000-000000000004';
const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const ahead = (days: number) => new Date(Date.now() + days * DAY).toISOString();

describe.skipIf(!reachable)('open_order_dispute derives what can be reported', () => {
  let admin: SupabaseClient;
  let buyer: SupabaseClient;
  const created: string[] = [];

  beforeAll(async () => {
    admin = adminClient();
    buyer = (await signInAs(SEED.dana.email)).client;
  });

  afterAll(async () => {
    if (created.length) await admin.from('orders').delete().in('id', created);
  });

  async function order(fields: Record<string, unknown>) {
    const { data, error } = await admin
      .from('orders')
      .insert({
        listing_id: LISTING,
        buyer_id: SEED.dana.id,
        buyer_email: SEED.dana.email,
        seller_id: SEED.tom.id,
        stripe_payment_intent_id: `test_pi_dispute_${crypto.randomUUID()}`,
        amount_cents: 5000,
        nessi_fee_cents: 500,
        ...fields,
      })
      .select('id')
      .single();
    if (error) throw error;
    created.push(data.id);
    return data.id as string;
  }

  async function report(orderId: string, reason: string) {
    return buyer.rpc('open_order_dispute', {
      p_order_id: orderId,
      p_reason: reason,
      p_description: 'Reported directly through the API.',
    });
  }

  async function statusOf(orderId: string) {
    const { data } = await admin.from('orders').select('status, escrow_status').eq('id', orderId);
    return data?.[0];
  }

  it('freezes nothing minutes after payment, whatever the reason', async () => {
    const id = await order({ created_at: new Date().toISOString() });
    for (const reason of ['other', 'not_as_described', 'never_arrived', 'not_shipped']) {
      const { data, error } = await report(id, reason);
      expect(error).toBeNull();
      expect(data).toBeNull();
    }
    expect(await statusOf(id)).toEqual({ status: 'paid', escrow_status: 'held' });
  });

  it('accepts no status list from the caller', async () => {
    const id = await order({ created_at: new Date().toISOString() });
    const { error } = await buyer.rpc('open_order_dispute', {
      p_order_id: id,
      p_reason: 'other',
      p_description: 'Reported directly through the API.',
      p_from_statuses: ['paid'],
    });
    expect(error).not.toBeNull();
    expect(await statusOf(id)).toEqual({ status: 'paid', escrow_status: 'held' });
  });

  it('opens "not shipped" 5 days after payment for a shipped order', async () => {
    const early = await order({ created_at: ago(4.9) });
    expect((await report(early, 'not_shipped')).data).toBeNull();
    const late = await order({ created_at: ago(5.1) });
    expect((await report(late, 'not_shipped')).data).toEqual(expect.any(String));
    expect(await statusOf(late)).toEqual({ status: 'disputed', escrow_status: 'disputed' });
  });

  it('opens "not arranged" 7 days after payment for pickup, and no item reason before pickup', async () => {
    const six = await order({ created_at: ago(6), fulfillment_method: 'pickup' });
    expect((await report(six, 'not_shipped')).data).toBeNull();
    expect((await report(six, 'damaged')).data).toBeNull();
    expect((await report(six, 'other')).data).toBeNull();
    const eight = await order({ created_at: ago(8), fulfillment_method: 'pickup' });
    expect((await report(eight, 'not_as_described')).data).toBeNull();
    expect((await report(eight, 'not_shipped')).data).toEqual(expect.any(String));
  });

  it('opens item reasons once shipped, and never "not shipped" after shipment', async () => {
    const shipped = await order({ created_at: ago(9), status: 'shipped', shipped_at: ago(2) });
    expect((await report(shipped, 'not_shipped')).data).toBeNull();
    expect((await report(shipped, 'never_arrived')).data).toEqual(expect.any(String));
  });

  it('opens item reasons on a collected pickup order, without "never arrived"', async () => {
    const collected = {
      fulfillment_method: 'pickup',
      status: 'delivered',
      delivered_at: ago(1),
      verification_deadline: ahead(2),
    };
    const a = await order(collected);
    expect((await report(a, 'never_arrived')).data).toBeNull();
    expect((await report(a, 'wrong_item')).data).toEqual(expect.any(String));
  });

  it('closes when the 3-day window ends', async () => {
    const closed = await order({
      status: 'delivered',
      shipped_at: ago(6),
      delivered_at: ago(4),
      verification_deadline: ago(1),
    });
    expect((await report(closed, 'damaged')).data).toBeNull();
  });

  it('refuses a reason it does not know', async () => {
    const id = await order({ status: 'shipped', shipped_at: ago(1) });
    expect((await report(id, 'changed_my_mind')).data).toBeNull();
    expect(await statusOf(id)).toEqual({ status: 'shipped', escrow_status: 'held' });
  });
});

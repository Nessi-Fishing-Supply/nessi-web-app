// @vitest-environment node
/**
 * The shop is the seller of record for a shop listing (review finding), against the real local
 * database. One order on an Ozark Bait & Barrel listing, recorded as listed by Sam (a Contributor,
 * no Orders permission — standing in for a member who listed it and has since lost access):
 *
 *   - access comes only from current shop membership with Orders: Earl (Manager) reads it and its
 *     address and sees it in the shop's Sales and earnings; Sam gets "not found", never sees it
 *     among their own sales or earnings;
 *   - the release pays the shop's connected account, never the lister's; an unconnected shop waits;
 *   - the seller-side notifications go to the shop's Orders staff, not to the lister.
 *
 *   pnpm vitest run src/features/orders/__tests__/shop-sales.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SEED, adminClient, localDb, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

const OZARK_LISTING = 'b0000058-0000-4000-8000-000000000058';

const req = (url: string, shopId: string | null = null) =>
  new Request(url, { headers: { 'X-Nessi-Context': shopId ? `shop:${shopId}` : 'member' } });

describe.skipIf(!reachable)('a shop sale belongs to the shop', () => {
  let admin: SupabaseClient;
  let orderId: string;
  let shopAccount: string | null;

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
    admin = adminClient();
    const { data: shop } = await admin
      .from('shops')
      .select('stripe_account_id')
      .eq('id', SEED.ozark)
      .single();
    shopAccount = shop!.stripe_account_id;
    const { data, error } = await admin
      .from('orders')
      .insert({
        listing_id: OZARK_LISTING,
        buyer_id: SEED.dana.id,
        buyer_email: SEED.dana.email,
        seller_id: SEED.sam.id,
        stripe_payment_intent_id: `test_pi_shop_${crypto.randomUUID()}`,
        amount_cents: 5000,
        nessi_fee_cents: 500,
        status: 'delivered',
        delivered_at: new Date().toISOString(),
        verification_deadline: new Date(Date.now() + 86400_000).toISOString(),
        shipping_address: {
          name: 'Dana',
          line1: '1 Lake Rd',
          city: 'Austin',
          state: 'TX',
          zip: '78701',
        },
      })
      .select('id, shop_id')
      .single();
    if (error) throw error;
    expect(data.shop_id).toBe(SEED.ozark);
    orderId = data.id;
  });

  afterAll(async () => {
    await admin.from('orders').delete().eq('id', orderId);
    await admin.from('shops').update({ stripe_account_id: shopAccount }).eq('id', SEED.ozark);
    vi.unstubAllEnvs();
  });

  async function as(email: string) {
    session.client = (await signInAs(email)).client;
  }

  async function getOrder() {
    const { GET } = await import('@/app/api/orders/[id]/route');
    return GET(req(`http://localhost/api/orders/${orderId}`), {
      params: Promise.resolve({ id: orderId }),
    });
  }

  async function sales(shopId: string | null) {
    const { GET } = await import('@/app/api/orders/seller/route');
    const res = await GET(req('http://localhost/api/orders/seller', shopId));
    return ((await res.json()) as { id: string }[]).map((o) => o.id);
  }

  async function earnings(shopId: string | null) {
    const { GET } = await import('@/app/api/stripe/earnings/route');
    const res = await GET(req('http://localhost/api/stripe/earnings', shopId));
    type Bucket = { orders: { id: string }[] };
    const body = (await res.json()) as Record<'held' | 'releasing' | 'review' | 'released', Bucket>;
    return (['held', 'releasing', 'review', 'released'] as const).flatMap((b) =>
      body[b].orders.map((o) => o.id),
    );
  }

  it('the member who listed it, without Orders, cannot read it or count it', async () => {
    await as(SEED.sam.email);
    expect((await getOrder()).status).toBe(404);
    expect(await sales(null)).not.toContain(orderId);
    expect(await earnings(null)).not.toContain(orderId);
    const { data } = await (session.client as SupabaseClient)
      .from('orders')
      .select('id')
      .eq('id', orderId);
    expect(data ?? []).toHaveLength(0);
  });

  it("the shop's Orders staff read it, with the address, in Sales and earnings", async () => {
    await as(SEED.earl.email);
    const res = await getOrder();
    expect(res.status).toBe(200);
    expect((await res.json()).shipping_address).toMatchObject({ line1: '1 Lake Rd' });
    expect(await sales(SEED.ozark)).toContain(orderId);
    expect(await earnings(SEED.ozark)).toContain(orderId);
  });

  it("pays the shop's account, and waits while the shop is not connected", async () => {
    const { createEscrowReleaseStore } =
      await import('@/features/orders/services/release-escrow-store');
    const store = createEscrowReleaseStore(admin as never);

    await admin.from('shops').update({ stripe_account_id: null }).eq('id', SEED.ozark);
    const at1 = new Date().toISOString();
    const unconnected = await store.claim(orderId, ['delivered'], at1);
    expect(unconnected?.seller_stripe_account_id).toBeNull();
    await store.unclaim(orderId, at1);

    await admin.from('shops').update({ stripe_account_id: 'acct_ozark_test' }).eq('id', SEED.ozark);
    const at2 = new Date(Date.now() + 1).toISOString();
    const connected = await store.claim(orderId, ['delivered'], at2);
    expect(connected?.seller_stripe_account_id).toBe('acct_ozark_test');
    await store.unclaim(orderId, at2);
  });

  it("tells the shop's Orders staff about it, not the lister", async () => {
    const { orderSellerRecipients } =
      await import('@/features/orders/services/order-recipients-server');
    const ids = await orderSellerRecipients({ seller_id: SEED.sam.id, shop_id: SEED.ozark });
    expect(ids).toEqual(expect.arrayContaining([SEED.hank.id, SEED.earl.id]));
    expect(ids).not.toContain(SEED.sam.id);
  });
});

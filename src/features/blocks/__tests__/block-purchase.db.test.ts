// @vitest-environment node
/**
 * A block ends trade both ways, purchase included, against the real local database. For a member
 * listing (Sam's) and a shop listing (Hank's shop), with the block made by either side, Dev can
 * not: add it to his cart, keep it through cart validation, carry it over from a guest cart, start
 * a checkout with it, reach the payment step with it, or end up with an order for it (the line is
 * refunded like any line that can no longer be sold). Shop staff do not stand between a buyer and
 * a shop's sale: a block between Dev and Sam (Hank's staff) does not stop Dev buying from the shop.
 *
 * Leaves no block, cart line, checkout or order behind.
 *
 *   pnpm vitest run src/features/blocks/__tests__/block-purchase.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { adminClient, localDb, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

const DEV = { id: '55550007-0000-4000-8000-000000000007', email: 'dev@nessi.test' };
const SAM = { id: '55550008-0000-4000-8000-000000000008', email: 'sam@nessi.test' };
const HANK = { id: '55550001-0000-4000-8000-000000000001', email: 'hank@nessi.test' };
const HANK_SHOP = '66660001-0000-4000-8000-000000000001';
const SAM_LISTING = 'b0000009-0000-4000-8000-000000000009';
const SHOP_LISTING = 'b0000019-0000-4000-8000-000000000019';

type Case = { name: string; listingId: string; blocker: string; blocked: string };
const CASES: Case[] = [
  {
    name: 'member listing, seller blocked buyer',
    listingId: SAM_LISTING,
    blocker: SAM.id,
    blocked: DEV.id,
  },
  {
    name: 'member listing, buyer blocked seller',
    listingId: SAM_LISTING,
    blocker: DEV.id,
    blocked: SAM.id,
  },
  {
    name: 'shop listing, owner blocked buyer',
    listingId: SHOP_LISTING,
    blocker: HANK.id,
    blocked: DEV.id,
  },
  {
    name: 'shop listing, buyer blocked owner',
    listingId: SHOP_LISTING,
    blocker: DEV.id,
    blocked: HANK.id,
  },
];

describe.skipIf(!reachable)('a block stops a purchase, both ways, at every step', () => {
  let admin: SupabaseClient;

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
    admin = adminClient();
    session.client = (await signInAs(DEV.email)).client;
  });

  async function cleanup() {
    for (const [a, b] of [
      [DEV.id, SAM.id],
      [SAM.id, DEV.id],
      [DEV.id, HANK.id],
      [HANK.id, DEV.id],
    ]) {
      await admin.from('member_blocks').delete().eq('blocker_id', a).eq('blocked_id', b);
    }
    await admin
      .from('cart_items')
      .delete()
      .eq('user_id', DEV.id)
      .in('listing_id', [SAM_LISTING, SHOP_LISTING]);
  }

  afterEach(cleanup);
  afterAll(async () => {
    await cleanup();
    vi.unstubAllEnvs();
  });

  async function block(c: { blocker: string; blocked: string }) {
    const { error } = await admin
      .from('member_blocks')
      .insert({ blocker_id: c.blocker, blocked_id: c.blocked });
    if (error) throw error;
  }

  async function putInCart(listingId: string) {
    const { data: listing } = await admin
      .from('listings')
      .select('price_cents')
      .eq('id', listingId)
      .single();
    const { data, error } = await admin
      .from('cart_items')
      .insert({ user_id: DEV.id, listing_id: listingId, price_at_add: listing!.price_cents })
      .select('id')
      .single();
    if (error) throw error;
    return data.id as string;
  }

  async function lineFor(listingId: string, cartItemId: string) {
    const { createCheckoutRepository } = await import('@/features/checkout/services/checkout-deps');
    const [row] = await createCheckoutRepository(admin as never).getListingRows([listingId]);
    const { buildCheckoutLine } = await import('@/features/checkout/services/totals');
    return buildCheckoutLine({
      cartItemId,
      quantity: 1,
      priceAtAddCents: row.price_cents,
      listing: row,
      seller: { key: 'k', name: 'Seller', href: null, avatarUrl: null },
      fulfillmentChoice: 'shipping',
    });
  }

  const noHolds = {
    reserve: async () => {
      throw new Error('a blocked line must not be held');
    },
    release: async () => undefined,
    extend: async () => null,
  };

  describe.each(CASES)('$name', (c) => {
    it('cannot be added to the cart', async () => {
      await block(c);
      const { addToCartServer } = await import('@/features/cart/services/cart-server');
      await expect(addToCartServer(DEV.id, c.listingId, 0)).rejects.toThrow(
        'Listing not available to you',
      );
    });

    it('is flagged unavailable by cart validation, naming no one', async () => {
      await putInCart(c.listingId);
      await block(c);
      const { validateCartServer } = await import('@/features/cart/services/cart-server');
      const result = await validateCartServer(DEV.id);
      const removed = result.removed.find((r) => r.item.listing_id === c.listingId);
      expect(removed?.reason).toBe('unavailable');
      expect(result.valid.some((i) => i.listing_id === c.listingId)).toBe(false);
    });

    it('is dropped from a guest cart merged at sign-in', async () => {
      await block(c);
      const { mergeGuestCartServer } = await import('@/features/cart/services/cart-server');
      const merged = await mergeGuestCartServer(DEV.id, [
        { listingId: c.listingId, addedAt: new Date().toISOString(), quantity: 1 } as never,
      ]);
      expect(merged).toBe(0);
    });

    it('cannot start a checkout', async () => {
      await putInCart(c.listingId);
      await block(c);
      const { startCheckout } = await import('@/features/checkout/services/checkout-server');
      const { createCheckoutRepository } =
        await import('@/features/checkout/services/checkout-deps');
      const repo = createCheckoutRepository(admin as never);
      const error = await startCheckout(
        { repo: { ...repo, listOpenCheckouts: async () => [] }, holds: noHolds, gateway: null },
        { buyerId: DEV.id, buyerEmail: DEV.email, addressId: null },
      ).catch((e) => e);
      expect(error.code).toBe('items_unavailable');
      expect(error.problems).toEqual([
        expect.objectContaining({ listingId: c.listingId, reason: 'unavailable' }),
      ]);
    });

    it('cannot reach the payment step of a checkout opened before the block', async () => {
      const cartItemId = await putInCart(c.listingId);
      const line = await lineFor(c.listingId, cartItemId);
      await block(c);
      const { startPayment } = await import('@/features/checkout/services/checkout-server');
      const { createCheckoutRepository } =
        await import('@/features/checkout/services/checkout-deps');
      const repo = createCheckoutRepository(admin as never);
      const record = {
        id: crypto.randomUUID(),
        buyerId: DEV.id,
        buyerEmail: DEV.email,
        status: 'open' as const,
        addressId: null,
        shippingAddress: null,
        fulfillmentMethod: 'shipping' as const,
        lines: [line],
        subtotalCents: line.subtotalCents,
        shippingCents: line.shippingCents,
        totalCents: line.totalCents,
        paymentIntentId: null,
        expiresAt: new Date(Date.now() + 600_000).toISOString(),
        createdAt: new Date().toISOString(),
        refundedLines: [],
      };
      const error = await startPayment(
        {
          repo: { ...repo, getCheckout: async () => record, updateCheckout: async () => undefined },
          holds: noHolds,
          gateway: null,
        },
        DEV.id,
        record.id,
      ).catch((e) => e);
      expect(error.code).toBe('items_unavailable');
      expect(error.problems?.[0]).toMatchObject({ listingId: c.listingId, reason: 'unavailable' });
    });

    it('is refused and refunded when the payment lands after the block', async () => {
      const line = await lineFor(c.listingId, crypto.randomUUID());
      await block(c);
      const { fulfillCheckoutPayment } =
        await import('@/features/orders/services/create-orders-from-payment');
      const { createOrderFulfillmentStore } =
        await import('@/features/orders/services/order-fulfillment-store');
      const store = createOrderFulfillmentStore(admin as never);
      const refunds: string[] = [];
      const created: string[] = [];
      const result = await fulfillCheckoutPayment({
        paymentIntent: {
          id: `test_pi_block_${crypto.randomUUID()}`,
          amount: line.totalCents,
          metadata: { checkout_id: 'c' },
        },
        store: {
          ...store,
          getCheckout: async () => ({
            id: 'c',
            buyerId: DEV.id,
            buyerEmail: DEV.email,
            shippingAddress: null,
            lines: [line],
            totalCents: line.totalCents,
            status: 'open',
          }),
          createOrder: async () => {
            created.push(line.listingId);
            return null;
          },
          completeCheckout: async () => undefined,
        },
        gateway: {
          refund: async (input: { metadata?: Record<string, string> }) => {
            refunds.push(input.metadata?.listing_id ?? '');
          },
        } as never,
      });
      expect(created).toEqual([]);
      expect(refunds).toEqual([c.listingId]);
      expect(result.refunded.map((r) => r.listingId)).toEqual([c.listingId]);
    });
  });

  it('a block between the buyer and one of the shop’s staff does not stop buying from the shop', async () => {
    await block({ blocker: DEV.id, blocked: SAM.id });
    const { blockedListingIdsForBuyer } =
      await import('@/features/blocks/services/trade-access-server');
    const blocked = await blockedListingIdsForBuyer(DEV.id, [
      { id: SHOP_LISTING, seller_id: HANK.id, shop_id: HANK_SHOP },
    ]);
    expect(blocked.size).toBe(0);
  });
});

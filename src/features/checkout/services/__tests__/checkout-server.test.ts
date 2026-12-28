import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abandonCheckout,
  confirmTestPayment,
  getCheckoutStatus,
  getCurrentCheckout,
  startCheckout,
  startPayment,
  type CheckoutDeps,
  type CheckoutRecord,
  type CheckoutRepository,
  type InventoryHolds,
} from '../checkout-server';
import { CheckoutError } from '../errors';
import type { PaymentGateway, PaymentIntentSnapshot } from '@/libs/stripe/payments';
import { createInMemoryTestLedger, createTestPaymentGateway } from '@/libs/stripe/test-payments';
import type { CheckoutCandidate, CheckoutListingRow } from '../../types/checkout';

const BUYER = 'buyer-1';
const NOW = new Date('2026-12-01T12:00:00Z');
const inMinutes = (m: number) => new Date(NOW.getTime() + m * 60_000).toISOString();

function candidate(id: string, overrides: Partial<CheckoutListingRow> = {}): CheckoutCandidate {
  return {
    cartItemId: `cart-${id}`,
    quantity: 1,
    priceAtAddCents: 1000,
    listing: {
      id,
      title: `Listing ${id}`,
      cover_photo_url: null,
      price_cents: 10000,
      quantity: 1,
      status: 'active',
      seller_id: `seller-${id}`,
      shop_id: null,
      shipping_paid_by: 'buyer',
      shipping_price_cents: 800,
      deleted_at: null,
      ...overrides,
    },
    seller: { key: `member:seller-${id}`, name: 'Seller', href: null, avatarUrl: null },
  };
}

function setup(candidates: CheckoutCandidate[], gateway: PaymentGateway | null = fakeGateway()) {
  const checkouts: CheckoutRecord[] = [];
  const listingStatus = new Map<string, CheckoutListingRow['status']>();
  const released: string[][] = [];

  const repo: CheckoutRepository = {
    getAddress: vi.fn(async (_buyer, id) =>
      id === 'addr-1'
        ? { id, line1: '1 Lake Rd', line2: null, city: 'Duluth', state: 'MN', zip: '55802' }
        : id === 'addr-gift'
          ? {
              id,
              recipient_name: 'Sam Rivera',
              phone: '(218) 555-0101',
              line1: '9 Bay St',
              line2: null,
              city: 'Duluth',
              state: 'MN',
              zip: '55802',
            }
          : null,
    ),
    getBuyerName: vi.fn(async () => 'Bea Buyer'),
    loadCandidates: vi.fn(async () => candidates),
    insertCheckout: vi.fn(async (row) => {
      const record: CheckoutRecord = {
        ...row,
        id: `co-${checkouts.length + 1}`,
        paymentIntentId: null,
        createdAt: NOW.toISOString(),
        refundedLines: [],
      };
      checkouts.push(record);
      return record;
    }),
    getCheckout: vi.fn(
      async (buyer, id) => checkouts.find((c) => c.id === id && c.buyerId === buyer) ?? null,
    ),
    listOpenCheckouts: vi.fn(async (buyer) =>
      checkouts.filter((c) => c.buyerId === buyer && c.status === 'open'),
    ),
    updateCheckout: vi.fn(async (id, patch) => {
      Object.assign(checkouts.find((c) => c.id === id)!, patch);
    }),
    getOrdersForCheckout: vi.fn(async () => []),
    getListingRows: vi.fn(async (ids: string[]) =>
      candidates
        .map((c) => c.listing!)
        .filter((l) => l && ids.includes(l.id))
        .map((l) => ({ ...l, status: listingStatus.get(l.id) ?? 'reserved' })),
    ),
  };

  const holds: InventoryHolds = {
    reserve: vi.fn(async (_buyer, ids: string[]) => ({
      reserved: ids.map((listingId) => ({ listingId, reservedUntil: inMinutes(10) })),
      failed: [],
    })),
    release: vi.fn(async (_buyer, ids: string[]) => {
      released.push(ids);
    }),
    extend: vi.fn(async () => inMinutes(20)),
  };

  const deps: CheckoutDeps = { repo, holds, gateway, now: () => NOW };
  return { deps, repo, holds, checkouts, released, listingStatus };
}

function fakeGateway(initial: Partial<PaymentIntentSnapshot> = {}) {
  const created: Parameters<PaymentGateway['createPaymentIntent']>[0][] = [];
  const intents = new Map<string, PaymentIntentSnapshot>();
  const gateway: PaymentGateway & { created: typeof created; intents: typeof intents } = {
    created,
    intents,
    createPaymentIntent: vi.fn(async (input) => {
      created.push(input);
      const pi = {
        id: `pi_${created.length}`,
        clientSecret: `pi_${created.length}_secret`,
        status: 'requires_payment_method',
        amountCents: input.amountCents,
        ...initial,
      };
      intents.set(pi.id, pi);
      return pi;
    }),
    retrievePaymentIntent: vi.fn(async (id) => intents.get(id)!),
    cancelPaymentIntent: vi.fn(async () => {}),
    refund: vi.fn(),
  };
  return gateway;
}

const start = (deps: CheckoutDeps) =>
  startCheckout(deps, { buyerId: BUYER, buyerEmail: 'bea@nessi.test', addressId: 'addr-1' });

describe('startCheckout — recipient', () => {
  it("ships to the address's recipient, with their phone, not the account holder", async () => {
    const { deps } = setup([candidate('reel')]);
    const summary = await startCheckout(deps, {
      buyerId: BUYER,
      buyerEmail: 'bea@nessi.test',
      addressId: 'addr-gift',
    });
    expect(summary.shippingAddress).toMatchObject({ name: 'Sam Rivera', phone: '(218) 555-0101' });
  });
});

describe('startCheckout — local pickup', () => {
  const pickupOnly = { shipping_paid_by: null, shipping_price_cents: null, local_pickup: true };

  it('starts a pickup-only checkout without an address and records the method', async () => {
    const { deps, checkouts } = setup([candidate('boat', pickupOnly)]);

    const summary = await startCheckout(deps, {
      buyerId: BUYER,
      buyerEmail: 'bea@nessi.test',
      addressId: null,
    });

    expect(summary.fulfillmentMethod).toBe('pickup');
    expect(summary.shippingAddress).toBeNull();
    expect(summary.totals).toEqual({
      itemCount: 1,
      subtotalCents: 10000,
      shippingCents: 0,
      totalCents: 10000,
    });
    expect(checkouts[0].shippingAddress).toBeNull();
  });

  it('needs an address as soon as one line ships, and holds nothing without it', async () => {
    const { deps, holds } = setup([candidate('boat', pickupOnly), candidate('reel')]);

    const error = await startCheckout(deps, {
      buyerId: BUYER,
      buyerEmail: 'bea@nessi.test',
      addressId: null,
    }).catch((e) => e);

    expect(error).toBeInstanceOf(CheckoutError);
    expect(error.code).toBe('address_required');
    expect(holds.reserve).not.toHaveBeenCalled();
  });

  it('prices a mixed cart with shipping on the shipped line only', async () => {
    const { deps } = setup([candidate('boat', pickupOnly), candidate('reel')]);

    const summary = await start(deps);

    expect(summary.fulfillmentMethod).toBe('mixed');
    expect(summary.shippingAddress).toMatchObject({ zip: '55802' });
    expect(summary.totals).toEqual({
      itemCount: 2,
      subtotalCents: 20000,
      shippingCents: 800,
      totalCents: 20800,
    });
    expect(summary.lines.map((l) => l.fulfillmentMethod)).toEqual(['pickup', 'shipping']);
  });
});

describe('startCheckout', () => {
  it('prices from listing rows, reserves the listings and snapshots the address', async () => {
    const { deps, holds, checkouts } = setup([
      candidate('a'),
      candidate('b', { shipping_paid_by: 'seller' }),
    ]);

    const summary = await start(deps);

    expect(holds.reserve).toHaveBeenCalledWith(BUYER, ['a', 'b']);
    expect(summary.totals).toEqual({
      itemCount: 2,
      subtotalCents: 20000,
      shippingCents: 800,
      totalCents: 20800,
    });
    expect(summary.groups).toHaveLength(2);
    expect(summary.expiresAt).toBe(inMinutes(10));
    expect(summary.shippingAddress).toMatchObject({ name: 'Bea Buyer', zip: '55802' });
    expect(checkouts[0].totalCents).toBe(20800);
  });

  it('rejects with every unavailable item named, and reserves nothing', async () => {
    const { deps, holds } = setup([
      candidate('a'),
      candidate('b', { status: 'sold' }),
      candidate('c', { seller_id: BUYER }),
    ]);

    const error = await start(deps).catch((e) => e);

    expect(error).toBeInstanceOf(CheckoutError);
    expect(error.code).toBe('items_unavailable');
    expect(error.status).toBe(409);
    expect(
      error.problems.map((p: { listingId: string; reason: string }) => [p.listingId, p.reason]),
    ).toEqual([
      ['b', 'sold'],
      ['c', 'own_listing'],
    ]);
    expect(holds.reserve).not.toHaveBeenCalled();
  });

  it('leaves a line another shopper is holding out of the checkout and buys the rest', async () => {
    const { deps, holds, checkouts } = setup([
      candidate('a'),
      candidate('b', { status: 'reserved' }),
      candidate('c'),
    ]);

    const summary = await start(deps);

    expect(holds.reserve).toHaveBeenCalledWith(BUYER, ['a', 'c']);
    expect(summary.lines.map((l) => l.listingId)).toEqual(['a', 'c']);
    expect(summary.totals.subtotalCents).toBe(20000);
    expect(checkouts[0].lines.map((l) => l.listingId)).toEqual(['a', 'c']);
    expect(summary.heldBack).toEqual([
      expect.objectContaining({ listingId: 'b', reason: 'reserved', cartItemId: 'cart-b' }),
    ]);
  });

  it('still rejects a truly unavailable line alongside a held one', async () => {
    const { deps, holds } = setup([
      candidate('a'),
      candidate('b', { status: 'reserved' }),
      candidate('c', { status: 'sold' }),
    ]);

    const error = await start(deps).catch((e) => e);

    expect(error.code).toBe('items_unavailable');
    expect(error.problems.map((p: { listingId: string }) => p.listingId)).toEqual(['c']);
    expect(holds.reserve).not.toHaveBeenCalled();
  });

  it('rejects, naming every line, when another shopper holds all of them', async () => {
    const { deps, holds } = setup([
      candidate('a', { status: 'reserved' }),
      candidate('b', { status: 'reserved' }),
    ]);

    const error = await start(deps).catch((e) => e);

    expect(error.code).toBe('items_unavailable');
    expect(error.problems.map((p: { reason: string }) => p.reason)).toEqual([
      'reserved',
      'reserved',
    ]);
    expect(holds.reserve).not.toHaveBeenCalled();
  });

  it('leaves out a line lost to a reservation race and keeps the holds it did get', async () => {
    const { deps, holds, released } = setup([candidate('a'), candidate('b')]);
    vi.mocked(holds.reserve).mockResolvedValue({
      reserved: [{ listingId: 'a', reservedUntil: inMinutes(10) }],
      failed: [{ listingId: 'b', reason: 'already_reserved' }],
    });

    const summary = await start(deps);

    expect(summary.lines.map((l) => l.listingId)).toEqual(['a']);
    expect(summary.totals.subtotalCents).toBe(10000);
    expect(summary.heldBack).toEqual([
      expect.objectContaining({ listingId: 'b', reason: 'reserved', title: 'Listing b' }),
    ]);
    expect(released).toEqual([]);
  });

  it('turns a race lost to a sale into a named problem and releases the holds it did get', async () => {
    const { deps, holds, released } = setup([candidate('a'), candidate('b')]);
    vi.mocked(holds.reserve).mockResolvedValue({
      reserved: [{ listingId: 'a', reservedUntil: inMinutes(10) }],
      failed: [{ listingId: 'b', reason: 'sold' }],
    });

    const error = await start(deps).catch((e) => e);

    expect(error.code).toBe('items_unavailable');
    expect(error.problems).toEqual([
      expect.objectContaining({ listingId: 'b', reason: 'sold', title: 'Listing b' }),
    ]);
    expect(released).toContainEqual(['a']);
  });

  it("rejects an address that is not the buyer's", async () => {
    const { deps } = setup([candidate('a')]);
    const error = await startCheckout(deps, {
      buyerId: BUYER,
      buyerEmail: 'x',
      addressId: 'someone-elses',
    }).catch((e) => e);
    expect(error.code).toBe('address_not_found');
  });

  it('rejects an empty cart', async () => {
    const { deps } = setup([]);
    expect((await start(deps).catch((e) => e)).code).toBe('empty_cart');
  });

  it('replaces an earlier open checkout instead of stacking holds', async () => {
    const { deps, checkouts, released } = setup([candidate('a')]);
    await start(deps);
    await start(deps);
    expect(checkouts.map((c) => c.status)).toEqual(['canceled', 'open']);
    expect(released).toContainEqual(['a']);
  });
});

describe('startCheckout — an earlier paid checkout', () => {
  it('finishes a paid checkout whose orders never arrived instead of blocking forever', async () => {
    const { deps, checkouts } = setup([candidate('a')]);
    await start(deps);
    checkouts[0].paymentIntentId = 'pi_paid';
    (deps.gateway as ReturnType<typeof fakeGateway>).intents.set('pi_paid', {
      id: 'pi_paid',
      clientSecret: null,
      status: 'succeeded',
      amountCents: checkouts[0].totalCents,
    });
    // The webhook failed for good; fulfilling it now closes it (completed or refunded).
    const fulfillPayment = vi.fn(async (record: CheckoutRecord) => {
      record.status = 'refunded';
    });
    deps.fulfillPayment = fulfillPayment;

    const summary = await start(deps);

    expect(fulfillPayment).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'co-1' }),
      expect.objectContaining({ id: 'pi_paid', status: 'succeeded' }),
    );
    expect(summary.status).toBe('open');
    // The paid checkout is never canceled out from under its money.
    expect(checkouts[0].status).toBe('refunded');
  });

  it('still answers 409 while a paid checkout cannot be finished yet', async () => {
    const { deps, checkouts } = setup([candidate('a')]);
    await start(deps);
    checkouts[0].paymentIntentId = 'pi_paid';
    (deps.gateway as ReturnType<typeof fakeGateway>).intents.set('pi_paid', {
      id: 'pi_paid',
      clientSecret: null,
      status: 'succeeded',
      amountCents: checkouts[0].totalCents,
    });
    deps.fulfillPayment = vi.fn(async () => {
      throw new Error('database timeout');
    });

    const error = await start(deps).catch((e) => e);

    expect(error).toMatchObject({ code: 'checkout_closed', status: 409 });
    expect(checkouts[0].status).toBe('open');
  });

  it('sweeps lapsed holds before reserving', async () => {
    const { deps, holds } = setup([candidate('a')]);
    const sweep = vi.fn(async () => {});
    holds.sweepExpired = sweep;
    await start(deps);
    expect(sweep).toHaveBeenCalled();
    expect(sweep.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(holds.reserve).mock.invocationCallOrder[0],
    );
  });
});

describe('startPayment', () => {
  let ctx: ReturnType<typeof setup>;
  let gateway: ReturnType<typeof fakeGateway>;

  beforeEach(async () => {
    gateway = fakeGateway();
    ctx = setup([candidate('a'), candidate('b')], gateway);
    await start(ctx.deps);
  });

  it('creates one PaymentIntent for the server total, tagged with the checkout', async () => {
    const result = await startPayment(ctx.deps, BUYER, 'co-1');

    expect(result).toMatchObject({
      state: 'ready',
      clientSecret: 'pi_1_secret',
      amountCents: 21600,
    });
    expect(gateway.created).toEqual([
      expect.objectContaining({
        amountCents: 21600,
        metadata: expect.objectContaining({ checkout_id: 'co-1', buyer_id: BUYER }),
        idempotencyKey: 'checkout:co-1:payment-intent',
      }),
    ]);
    expect(ctx.checkouts[0].paymentIntentId).toBe('pi_1');
  });

  it('extends the hold once when payment starts', async () => {
    const result = await startPayment(ctx.deps, BUYER, 'co-1');
    expect(ctx.holds.extend).toHaveBeenCalledWith(BUYER, ['a', 'b']);
    expect(result.expiresAt).toBe(inMinutes(20));
  });

  it('reuses the PaymentIntent on a reload instead of creating another', async () => {
    await startPayment(ctx.deps, BUYER, 'co-1');
    const again = await startPayment(ctx.deps, BUYER, 'co-1');
    expect(gateway.created).toHaveLength(1);
    expect(again.clientSecret).toBe('pi_1_secret');
  });

  it('reports a payment that already went through', async () => {
    await startPayment(ctx.deps, BUYER, 'co-1');
    gateway.intents.get('pi_1')!.status = 'succeeded';
    expect((await startPayment(ctx.deps, BUYER, 'co-1')).state).toBe('paid');
  });

  it('says payments are not configured, as a structured 503', async () => {
    const noKeys = setup([candidate('a')], null);
    await start(noKeys.deps);
    const error = await startPayment(noKeys.deps, BUYER, 'co-1').catch((e) => e);
    expect(error).toBeInstanceOf(CheckoutError);
    expect(error).toMatchObject({ code: 'payments_not_configured', status: 503 });
  });

  it('refuses an expired hold, releases it and marks the checkout expired', async () => {
    ctx.checkouts[0].expiresAt = new Date(NOW.getTime() - 1000).toISOString();
    const error = await startPayment(ctx.deps, BUYER, 'co-1').catch((e) => e);
    expect(error.code).toBe('checkout_expired');
    expect(ctx.checkouts[0].status).toBe('expired');
    expect(ctx.released).toContainEqual(['a', 'b']);
    expect(gateway.created).toEqual([]);
  });

  it('re-checks the held listings before payment and names one that sold meanwhile', async () => {
    ctx.listingStatus.set('b', 'sold');
    const error = await startPayment(ctx.deps, BUYER, 'co-1').catch((e) => e);
    expect(error).toMatchObject({ code: 'items_unavailable', status: 409 });
    expect(error.problems).toEqual([
      expect.objectContaining({ listingId: 'b', reason: 'sold', title: 'Listing b' }),
    ]);
    expect(gateway.created).toEqual([]);
    // The checkout is closed and its other holds released, so the shopper starts again cleanly.
    expect(ctx.checkouts[0].status).toBe('canceled');
    expect(ctx.released).toContainEqual(['a', 'b']);
  });

  it('runs that check even where payments are not configured', async () => {
    const noKeys = setup([candidate('a')], null);
    await start(noKeys.deps);
    noKeys.listingStatus.set('a', 'archived');
    const error = await startPayment(noKeys.deps, BUYER, 'co-1').catch((e) => e);
    expect(error.code).toBe('items_unavailable');
  });

  it("does not let a buyer pay for someone else's checkout", async () => {
    const error = await startPayment(ctx.deps, 'intruder', 'co-1').catch((e) => e);
    expect(error.code).toBe('checkout_not_found');
  });
});

describe('getCurrentCheckout and abandonCheckout', () => {
  it('returns the open checkout so a reload resumes it', async () => {
    const { deps } = setup([candidate('a')]);
    await start(deps);
    expect((await getCurrentCheckout(deps, BUYER))?.id).toBe('co-1');
  });

  it('expires a lapsed checkout on read and reports it as expired', async () => {
    const { deps, checkouts } = setup([candidate('a')]);
    await start(deps);
    checkouts[0].expiresAt = new Date(NOW.getTime() - 1).toISOString();
    expect((await getCurrentCheckout(deps, BUYER))?.status).toBe('expired');
  });

  it('abandoning releases the holds and cancels the PaymentIntent', async () => {
    const gateway = fakeGateway();
    const { deps, checkouts, released } = setup([candidate('a')], gateway);
    await start(deps);
    await startPayment(deps, BUYER, 'co-1');
    await abandonCheckout(deps, BUYER, 'co-1');
    expect(checkouts[0].status).toBe('canceled');
    expect(released).toContainEqual(['a']);
    expect(gateway.cancelPaymentIntent).toHaveBeenCalledWith('pi_1');
  });
});

describe('test payments (NESSI_TEST_PAYMENTS)', () => {
  function testSetup() {
    const ledger = createInMemoryTestLedger();
    const gateway = createTestPaymentGateway(ledger);
    const ctx = setup([candidate('a'), candidate('b')], gateway);
    const fulfilled: string[] = [];
    ctx.deps.fulfillPayment = vi.fn(async (record, intent) => {
      fulfilled.push(intent.id);
      record.status = 'completed';
    });
    return { ...ctx, ledger, gateway, fulfilled };
  }

  it('tells the browser the pay step is a test payment, never the card form', async () => {
    const ctx = testSetup();
    await start(ctx.deps);
    const result = await startPayment(ctx.deps, BUYER, 'co-1');
    expect(result.mode).toBe('test');
    expect(ctx.checkouts[0].paymentIntentId?.startsWith('test_pi_')).toBe(true);
  });

  it('reports card mode with a real gateway', async () => {
    const ctx = setup([candidate('a')]);
    await start(ctx.deps);
    expect((await startPayment(ctx.deps, BUYER, 'co-1')).mode).toBe('card');
  });

  it('succeed: runs the webhook fulfillment for the checkout and reports paid', async () => {
    const ctx = testSetup();
    await start(ctx.deps);
    await startPayment(ctx.deps, BUYER, 'co-1');

    const result = await confirmTestPayment(ctx.deps, BUYER, 'co-1', 'succeed');

    expect(result.state).toBe('paid');
    expect(ctx.fulfilled).toEqual([ctx.checkouts[0].paymentIntentId]);
    expect(ctx.checkouts[0].status).toBe('completed');
  });

  it('decline: nothing is fulfilled and the shopper can try again', async () => {
    const ctx = testSetup();
    await start(ctx.deps);
    await startPayment(ctx.deps, BUYER, 'co-1');

    const declined = await confirmTestPayment(ctx.deps, BUYER, 'co-1', 'decline');
    expect(declined).toMatchObject({
      state: 'declined',
      message: expect.stringMatching(/declined/i),
    });
    expect(ctx.fulfilled).toEqual([]);
    expect(ctx.checkouts[0].status).toBe('open');

    expect((await confirmTestPayment(ctx.deps, BUYER, 'co-1', 'succeed')).state).toBe('paid');
  });

  it('authenticate: asks for authentication, then completes and fulfills', async () => {
    const ctx = testSetup();
    await start(ctx.deps);
    await startPayment(ctx.deps, BUYER, 'co-1');

    expect((await confirmTestPayment(ctx.deps, BUYER, 'co-1', 'authenticate')).state).toBe(
      'requires_action',
    );
    expect(ctx.fulfilled).toEqual([]);
    expect(
      (await confirmTestPayment(ctx.deps, BUYER, 'co-1', 'complete_authentication')).state,
    ).toBe('paid');
    expect(ctx.fulfilled).toHaveLength(1);
  });

  it('is refused with the real Stripe gateway', async () => {
    const ctx = setup([candidate('a')]);
    await start(ctx.deps);
    await startPayment(ctx.deps, BUYER, 'co-1');
    const error = await confirmTestPayment(ctx.deps, BUYER, 'co-1', 'succeed').catch((e) => e);
    expect(error).toBeInstanceOf(CheckoutError);
    expect(error.status).toBe(404);
  });

  it('is refused before the payment step has started', async () => {
    const ctx = testSetup();
    await start(ctx.deps);
    const error = await confirmTestPayment(ctx.deps, BUYER, 'co-1', 'succeed').catch((e) => e);
    expect(error).toBeInstanceOf(CheckoutError);
    expect(ctx.fulfilled).toEqual([]);
  });

  it("cannot pay another buyer's checkout", async () => {
    const ctx = testSetup();
    await start(ctx.deps);
    await startPayment(ctx.deps, BUYER, 'co-1');
    const error = await confirmTestPayment(ctx.deps, 'intruder', 'co-1', 'succeed').catch((e) => e);
    expect(error.status).toBe(404);
    expect(ctx.fulfilled).toEqual([]);
  });
});

describe('getCheckoutStatus (the confirmation page)', () => {
  it('says what was bought, from whom, for how much, and how it reaches the buyer', async () => {
    const shop = candidate('b', {
      local_pickup: true,
      shipping_paid_by: null,
      location_city: 'Lyons',
      location_state: 'CO',
      cover_photo_url: 'https://x.test/b.webp',
    } as Partial<CheckoutListingRow>);
    shop.seller = {
      key: 'shop:s1',
      name: 'Gulfside Salt Co.',
      href: '/shop/gulfside',
      avatarUrl: null,
    };
    const { deps, checkouts, repo } = setup([candidate('a'), shop]);
    await start(deps);
    const record = checkouts[0];
    record.status = 'completed';
    vi.mocked(repo.getOrdersForCheckout).mockResolvedValue([
      { id: 'order-a', listingId: 'a', title: 'Listing a' },
      { id: 'order-b', listingId: 'b', title: 'Listing b' },
    ]);

    const status = await getCheckoutStatus(deps, BUYER, record.id);

    expect(status.shippingAddress).toMatchObject({ line1: '1 Lake Rd', city: 'Duluth' });
    expect(status.chargedCents).toBe(10800 + 10000);
    expect(status.orders).toEqual([
      expect.objectContaining({
        id: 'order-a',
        sellerName: 'Seller',
        amountCents: 10800,
        fulfillmentMethod: 'shipping',
      }),
      expect.objectContaining({
        id: 'order-b',
        sellerName: 'Gulfside Salt Co.',
        sellerHref: '/shop/gulfside',
        coverPhotoUrl: 'https://x.test/b.webp',
        amountCents: 10000,
        fulfillmentMethod: 'pickup',
        pickupLocation: 'Lyons, CO',
      }),
    ]);
  });

  it('leaves refunded lines out of what was charged', async () => {
    const { deps, checkouts, repo } = setup([candidate('a'), candidate('b')]);
    await start(deps);
    const record = checkouts[0];
    record.status = 'completed';
    record.refundedLines = [{ listingId: 'b', title: 'Listing b', amountCents: 10800 }] as never;
    vi.mocked(repo.getOrdersForCheckout).mockResolvedValue([
      { id: 'order-a', listingId: 'a', title: 'Listing a' },
    ]);

    const status = await getCheckoutStatus(deps, BUYER, record.id);
    expect(status.chargedCents).toBe(10800);
  });
});

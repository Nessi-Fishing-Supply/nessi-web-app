import { describe, expect, it, vi } from 'vitest';
import {
  ListingUnavailableError,
  fulfillCheckoutPayment,
  type CreateOrderInput,
  type FulfillmentCheckout,
  type FulfillmentListingState,
  type OrderFulfillmentStore,
} from '../create-orders-from-payment';
import { buildCheckoutLine } from '@/features/checkout/services/totals';
import type { PaymentGateway } from '@/libs/stripe/payments';
import type { CheckoutListingRow } from '@/features/checkout/types/checkout';

const notify = vi.hoisted(() => vi.fn());
vi.mock('@/features/notifications/utils/dispatch-notification', () => ({
  dispatchNotification: notify,
}));

const resolve = vi.hoisted(() => vi.fn());
vi.mock('@/features/notifications/services/resolve-notifications', () => ({
  resolveNotificationsServer: resolve,
}));

const settleListingOffers = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@/features/messaging/services/settle-listing-offers', () => ({
  settleListingOffersServer: settleListingOffers,
}));

const BUYER = 'buyer-1';
const PI = 'pi_multi';

function line(id: string, sellerId: string, priceCents: number, shipping: number, qty = 1) {
  const listing: CheckoutListingRow = {
    id,
    title: `Listing ${id}`,
    cover_photo_url: null,
    price_cents: priceCents,
    quantity: 5,
    status: 'active',
    seller_id: sellerId,
    shop_id: null,
    shipping_paid_by: 'buyer',
    shipping_price_cents: shipping,
    deleted_at: null,
  };
  return buildCheckoutLine({
    cartItemId: `cart-${id}`,
    quantity: qty,
    priceAtAddCents: priceCents,
    listing,
    seller: { key: `member:${sellerId}`, name: sellerId, href: null, avatarUrl: null },
  });
}

/** An in-memory store that behaves like the database, including the (PI, listing) uniqueness. */
function fakeStore(checkout: FulfillmentCheckout, listings: FulfillmentListingState[]) {
  const orders: CreateOrderInput[] = [];
  const state = new Map(listings.map((l) => [l.id, { ...l }]));
  const completed: { id: string; refunded: unknown[] }[] = [];
  const refundedCheckouts: { id: string; refunded: unknown[] }[] = [];

  const store: OrderFulfillmentStore = {
    getCheckout: vi.fn(async (id: string) => (id === checkout.id ? checkout : null)),
    getOrderListingIds: vi.fn(async (piId: string) =>
      orders.filter((o) => o.stripePaymentIntentId === piId).map((o) => o.listingId),
    ),
    getListingState: vi.fn(async (id: string) => state.get(id) ?? null),
    createOrder: vi.fn(async (input: CreateOrderInput) => {
      if (
        orders.some(
          (o) =>
            o.stripePaymentIntentId === input.stripePaymentIntentId &&
            o.listingId === input.listingId,
        )
      ) {
        return null;
      }
      orders.push(input);
      const l = state.get(input.listingId)!;
      if (l.quantity <= input.quantity) l.status = 'sold';
      else {
        l.quantity -= input.quantity;
        l.status = 'active';
      }
      l.reservedBy = null;
      return `order-${orders.length}`;
    }),
    completeCheckout: vi.fn(async (id: string, result: { refundedLines: unknown[] }) => {
      completed.push({ id, refunded: result.refundedLines });
    }),
    refundCheckout: vi.fn(async (id: string, result: { refundedLines: unknown[] }) => {
      refundedCheckouts.push({ id, refunded: result.refundedLines });
    }),
  };

  return { store, orders, state, completed, refundedCheckouts };
}

function fakeGateway(): PaymentGateway & { refunds: { amountCents: number; key: string }[] } {
  const refunds: { amountCents: number; key: string }[] = [];
  return {
    refunds,
    createPaymentIntent: vi.fn(),
    retrievePaymentIntent: vi.fn(),
    cancelPaymentIntent: vi.fn(),
    refund: vi.fn(async (input) => {
      if (!refunds.some((r) => r.key === input.idempotencyKey)) {
        refunds.push({ amountCents: input.amountCents, key: input.idempotencyKey });
      }
      return { id: `re_${refunds.length}` };
    }),
  };
}

const lines = [
  line('rod', 'seller-a', 18000, 1500),
  line('reel', 'seller-a', 9000, 0),
  line('lures', 'seller-b', 1200, 500, 3),
];
const total = lines.reduce((s, l) => s + l.totalCents, 0);

const checkout: FulfillmentCheckout = {
  id: 'co-1',
  buyerId: BUYER,
  buyerEmail: 'buyer@nessi.test',
  shippingAddress: {
    name: 'Bea Buyer',
    line1: '1 Lake Rd',
    line2: null,
    city: 'Duluth',
    state: 'MN',
    zip: '55802',
    country: 'US',
  },
  lines,
  totalCents: total,
  status: 'open',
};

const reservedByBuyer = (id: string, quantity = 1): FulfillmentListingState => ({
  id,
  status: 'reserved',
  quantity,
  deletedAt: null,
  reservedBy: BUYER,
});

const pi = { id: PI, amount: total, metadata: { checkout_id: 'co-1' } };

describe('fulfillCheckoutPayment', () => {
  it('creates one order per listing across sellers, each with its own amount, fee and shipping', async () => {
    const { store, orders, state, completed } = fakeStore(checkout, [
      reservedByBuyer('rod'),
      reservedByBuyer('reel'),
      reservedByBuyer('lures', 10),
    ]);

    const result = await fulfillCheckoutPayment({
      paymentIntent: pi,
      store,
      gateway: fakeGateway(),
    });

    expect(result.created).toEqual(['rod', 'reel', 'lures']);
    expect(orders).toHaveLength(3);
    expect(
      orders.map((o) => [o.listingId, o.sellerId, o.amountCents, o.shippingCostCents]),
    ).toEqual([
      ['rod', 'seller-a', 19500, 1500],
      ['reel', 'seller-a', 9000, 0],
      ['lures', 'seller-b', 4100, 500],
    ]);
    expect(orders.map((o) => o.nessiFeeCents)).toEqual([1080, 540, 216]);
    expect(orders[2].quantity).toBe(3);
    expect(orders.every((o) => o.stripePaymentIntentId === PI && o.checkoutId === 'co-1')).toBe(
      true,
    );
    expect(orders.every((o) => o.shippingAddress === checkout.shippingAddress)).toBe(true);
    // The order amounts add up to exactly what Stripe charged.
    expect(orders.reduce((s, o) => s + o.amountCents, 0)).toBe(pi.amount);
    // Single units sell; a multi-unit listing keeps the rest on sale.
    expect(state.get('rod')!.status).toBe('sold');
    expect(state.get('lures')).toMatchObject({ status: 'active', quantity: 7 });
    expect(completed).toEqual([{ id: 'co-1', refunded: [] }]);
  });

  it('is idempotent: replaying the same payment creates nothing new and refunds nothing', async () => {
    const { store, orders, state } = fakeStore(checkout, [
      reservedByBuyer('rod'),
      reservedByBuyer('reel'),
      reservedByBuyer('lures', 10),
    ]);
    const gateway = fakeGateway();

    await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway });
    const replay = await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway });

    expect(replay.created).toEqual([]);
    expect(replay.alreadyCreated).toEqual(['rod', 'reel', 'lures']);
    expect(orders).toHaveLength(3);
    expect(state.get('lures')!.quantity).toBe(7);
    expect(gateway.refunds).toEqual([]);
  });

  it('survives a race on the same listing: a duplicate insert is skipped, not doubled', async () => {
    const { store, orders } = fakeStore(checkout, [
      reservedByBuyer('rod'),
      reservedByBuyer('reel'),
      reservedByBuyer('lures', 10),
    ]);
    // Simulate a concurrent delivery that saw no orders yet.
    vi.mocked(store.getOrderListingIds).mockResolvedValue([]);
    const gateway = fakeGateway();

    await Promise.all([
      fulfillCheckoutPayment({ paymentIntent: pi, store, gateway }),
      fulfillCheckoutPayment({ paymentIntent: pi, store, gateway }),
    ]);

    expect(orders).toHaveLength(3);
  });

  it('refunds a line that sold to someone else after the hold lapsed, and creates the rest', async () => {
    const { store, orders, completed } = fakeStore(checkout, [
      { id: 'rod', status: 'sold', quantity: 1, deletedAt: null, reservedBy: null },
      reservedByBuyer('reel'),
      reservedByBuyer('lures', 10),
    ]);
    const gateway = fakeGateway();

    const result = await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway });

    expect(orders.map((o) => o.listingId)).toEqual(['reel', 'lures']);
    expect(result.refunded).toEqual([
      { listingId: 'rod', title: 'Listing rod', amountCents: 19500 },
    ]);
    expect(gateway.refunds).toEqual([{ amountCents: 19500, key: `refund:${PI}:rod` }]);
    expect(completed[0].refunded).toHaveLength(1);
  });

  it('still sells a listing whose hold lapsed if it is active with enough stock', async () => {
    const { store, orders } = fakeStore(checkout, [
      { id: 'rod', status: 'active', quantity: 1, deletedAt: null, reservedBy: null },
      reservedByBuyer('reel'),
      reservedByBuyer('lures', 10),
    ]);
    await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway: fakeGateway() });
    expect(orders.map((o) => o.listingId)).toContain('rod');
  });

  it('refunds in full and closes the checkout when the charged amount does not match it', async () => {
    const { store, orders, completed, refundedCheckouts } = fakeStore(checkout, [
      reservedByBuyer('rod'),
    ]);
    const gateway = fakeGateway();

    const result = await fulfillCheckoutPayment({
      paymentIntent: { ...pi, amount: pi.amount - 1 },
      store,
      gateway,
    });

    // Permanent: no orders, the whole charge goes back, and the shopper sees a terminal state.
    expect(orders).toEqual([]);
    expect(result.refundedInFull).toBe(true);
    expect(gateway.refunds).toEqual([{ amountCents: pi.amount - 1, key: `refund:${PI}:full` }]);
    expect(refundedCheckouts.map((c) => c.id)).toEqual(['co-1']);
    expect(completed).toEqual([]);
  });

  it('refunds in full when the checkout behind the payment no longer exists', async () => {
    const { store } = fakeStore(checkout, []);
    const gateway = fakeGateway();
    const result = await fulfillCheckoutPayment({
      paymentIntent: { ...pi, metadata: { checkout_id: 'nope' } },
      store,
      gateway,
    });
    expect(result.refundedInFull).toBe(true);
    expect(gateway.refunds).toEqual([{ amountCents: pi.amount, key: `refund:${PI}:full` }]);
  });

  it('does nothing on a replay of a payment already refunded in full', async () => {
    const { store, orders } = fakeStore({ ...checkout, status: 'refunded' }, []);
    const gateway = fakeGateway();
    await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway });
    expect(orders).toEqual([]);
    expect(gateway.refunds).toEqual([]);
  });

  it('throws on a transient failure so the event is retried', async () => {
    const { store } = fakeStore(checkout, [reservedByBuyer('rod')]);
    vi.mocked(store.getListingState).mockRejectedValue(new Error('connection reset'));
    await expect(
      fulfillCheckoutPayment({ paymentIntent: pi, store, gateway: fakeGateway() }),
    ).rejects.toThrow(/connection reset/);
  });

  it('refunds a line the seller sold or removed while the buyer still held it', async () => {
    const { store, orders, state } = fakeStore(checkout, [
      { id: 'rod', status: 'sold', quantity: 1, deletedAt: null, reservedBy: BUYER },
      { id: 'reel', status: 'archived', quantity: 1, deletedAt: null, reservedBy: BUYER },
      reservedByBuyer('lures', 10),
    ]);
    const gateway = fakeGateway();

    const result = await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway });

    expect(orders.map((o) => o.listingId)).toEqual(['lures']);
    expect(result.refunded.map((r) => r.listingId)).toEqual(['rod', 'reel']);
    expect(state.get('rod')!.status).toBe('sold');
  });

  it('refunds a line when the database refuses the sale at the last moment', async () => {
    const { store, orders } = fakeStore(checkout, [
      reservedByBuyer('rod'),
      reservedByBuyer('reel'),
      reservedByBuyer('lures', 10),
    ]);
    const create = store.createOrder;
    store.createOrder = vi.fn(async (input: CreateOrderInput) => {
      if (input.listingId === 'reel') throw new ListingUnavailableError('reel');
      return create(input);
    });
    const gateway = fakeGateway();

    const result = await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway });

    expect(orders.map((o) => o.listingId)).toEqual(['rod', 'lures']);
    expect(result.refunded.map((r) => r.listingId)).toEqual(['reel']);
    expect(gateway.refunds).toEqual([{ amountCents: 9000, key: `refund:${PI}:reel` }]);
  });

  it('sells a line whose hold lapsed when no one else holds or bought it', async () => {
    const { store, orders } = fakeStore(checkout, [
      // The buyer's own hold, expired but not yet swept.
      { ...reservedByBuyer('rod'), holdExpired: true },
      // Another shopper's hold that has also lapsed is no hold.
      { ...reservedByBuyer('reel'), reservedBy: 'other-buyer', holdExpired: true },
      reservedByBuyer('lures', 10),
    ]);
    const gateway = fakeGateway();

    await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway });

    expect(orders.map((o) => o.listingId)).toEqual(['rod', 'reel', 'lures']);
    expect(gateway.refunds).toEqual([]);
  });

  it("refunds a line another shopper holds live after the buyer's hold lapsed", async () => {
    const { store, orders } = fakeStore(checkout, [
      { ...reservedByBuyer('rod'), reservedBy: 'other-buyer' },
      reservedByBuyer('reel'),
      reservedByBuyer('lures', 10),
    ]);
    const result = await fulfillCheckoutPayment({
      paymentIntent: pi,
      store,
      gateway: fakeGateway(),
    });
    expect(orders.map((o) => o.listingId)).toEqual(['reel', 'lures']);
    expect(result.refunded.map((r) => r.listingId)).toEqual(['rod']);
  });

  it('records a pickup line as a pickup order with no shipping address', async () => {
    const boat = buildCheckoutLine({
      cartItemId: 'cart-boat',
      quantity: 1,
      priceAtAddCents: 89000,
      fulfillmentChoice: 'pickup',
      listing: {
        id: 'boat',
        title: 'Old Town Sportsman 120',
        cover_photo_url: null,
        price_cents: 89000,
        quantity: 1,
        status: 'active',
        seller_id: 'seller-c',
        shop_id: null,
        shipping_paid_by: 'buyer',
        shipping_price_cents: 25000,
        local_pickup: true,
        location_city: 'Brainerd',
        location_state: 'MN',
        deleted_at: null,
      },
      seller: { key: 'member:seller-c', name: 'seller-c', href: null, avatarUrl: null },
    });
    const mixed: FulfillmentCheckout = {
      ...checkout,
      id: 'co-mixed',
      lines: [lines[0], boat],
      totalCents: lines[0].totalCents + boat.totalCents,
    };
    const { store, orders } = fakeStore(mixed, [reservedByBuyer('rod'), reservedByBuyer('boat')]);

    await fulfillCheckoutPayment({
      paymentIntent: {
        id: 'pi_mixed',
        amount: mixed.totalCents,
        metadata: { checkout_id: 'co-mixed' },
      },
      store,
      gateway: fakeGateway(),
    });

    expect(orders.map((o) => [o.listingId, o.fulfillmentMethod, o.shippingCostCents])).toEqual([
      ['rod', 'shipping', 1500],
      ['boat', 'pickup', 0],
    ]);
    expect(orders[0].shippingAddress).toMatchObject({ zip: '55802' });
    expect(orders[1].shippingAddress).toBeNull();
    expect(orders[1].amountCents).toBe(89000);

    // Each sale notification names the one next step for its method (verify-seller #8).
    const bodies = notify.mock.calls.map(([n]) => (n as { body: string }).body);
    expect(bodies.some((b) => b.endsWith('Ship it.'))).toBe(true);
    expect(bodies.some((b) => b.endsWith('Arrange the pickup.'))).toBe(true);
    expect(bodies.some((b) => b.includes('Ship it or arrange'))).toBe(false);
  });
});

describe('an order placed at an accepted offer settles the offer notifications', () => {
  it('rewords the buyer\'s "accepted" as Bought at $X and the seller\'s as Sold at $X, linking the order', async () => {
    resolve.mockClear();
    const offerLine = buildCheckoutLine({
      cartItemId: 'cart-net',
      quantity: 1,
      priceAtAddCents: 6000,
      agreedPriceCents: 4500,
      agreedOfferId: 'offer-9',
      listing: {
        id: 'net',
        title: 'Fishpond Nomad net',
        cover_photo_url: null,
        price_cents: 6000,
        quantity: 1,
        status: 'active',
        seller_id: 'seller-a',
        shop_id: null,
        shipping_paid_by: 'buyer',
        shipping_price_cents: 900,
        deleted_at: null,
      },
      seller: { key: 'member:seller-a', name: 'seller-a', href: null, avatarUrl: null },
    });
    const co: FulfillmentCheckout = {
      ...checkout,
      id: 'co-offer',
      lines: [offerLine],
      totalCents: offerLine.totalCents,
    };
    const { store } = fakeStore(co, [reservedByBuyer('net')]);
    await fulfillCheckoutPayment({
      paymentIntent: {
        id: 'pi_offer',
        amount: co.totalCents,
        metadata: { checkout_id: 'co-offer' },
      },
      store,
      gateway: fakeGateway(),
    });

    // Whoever accepted, the buyer's notifications about the offer become the purchase, and every
    // other recipient's (the seller, or the shop's staff) become the sale.
    const types = ['offer_received', 'offer_countered', 'offer_accepted'];
    expect(resolve).toHaveBeenCalledWith(
      { types, offerId: 'offer-9', userId: BUYER },
      { body: 'Fishpond Nomad net. Bought at $45.00.', link: '/dashboard/orders?orderId=order-1' },
    );
    expect(resolve).toHaveBeenCalledWith(
      { types, offerId: 'offer-9', excludeUserId: BUYER },
      { body: 'Fishpond Nomad net. Sold at $45.00.', link: '/dashboard/sales?orderId=order-1' },
    );
  });

  it('touches no notification for an order at the listed price', async () => {
    resolve.mockClear();
    const { store } = fakeStore(
      checkout,
      lines.map((l) => reservedByBuyer(l.listingId, 5)),
    );
    await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway: fakeGateway() });
    expect(resolve).not.toHaveBeenCalled();
  });
});

describe('a sale ends every other open offer on the listing', () => {
  it('settles the offers of a listing that sold out, and not of one with stock left', async () => {
    settleListingOffers.mockClear();
    const { store } = fakeStore(checkout, [
      reservedByBuyer('rod'),
      reservedByBuyer('reel'),
      reservedByBuyer('lures', 10),
    ]);
    await fulfillCheckoutPayment({ paymentIntent: pi, store, gateway: fakeGateway() });
    expect(settleListingOffers).toHaveBeenCalledWith('rod', 'sold', { buyerId: BUYER });
    expect(settleListingOffers).toHaveBeenCalledWith('reel', 'sold', { buyerId: BUYER });
    expect(settleListingOffers).not.toHaveBeenCalledWith('lures', 'sold', expect.anything());
  });
});

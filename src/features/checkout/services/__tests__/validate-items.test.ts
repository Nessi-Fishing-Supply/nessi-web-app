import { describe, expect, it } from 'vitest';
import { validateCheckoutCandidates } from '../validate-items';
import type { CheckoutCandidate, CheckoutListingRow } from '../../types/checkout';

const BUYER = 'buyer-1';

function candidate(
  overrides: Partial<CheckoutListingRow> | null = {},
  quantity = 1,
): CheckoutCandidate {
  const id = overrides?.id ?? 'l1';
  return {
    cartItemId: `cart-${id}`,
    quantity,
    priceAtAddCents: 5000,
    listing:
      overrides === null
        ? null
        : {
            id,
            title: 'Rapala X-Rap 10',
            cover_photo_url: null,
            price_cents: 5000,
            quantity: 1,
            status: 'active',
            seller_id: 'seller-a',
            shop_id: null,
            shipping_paid_by: 'buyer',
            shipping_price_cents: 500,
            deleted_at: null,
            ...overrides,
          },
    seller: { key: 'member:seller-a', name: 'Dana R.', href: null, avatarUrl: null },
  };
}

describe('validateCheckoutCandidates', () => {
  it('passes an active listing from another seller', () => {
    const result = validateCheckoutCandidates(BUYER, [candidate()]);
    expect(result.problems).toEqual([]);
    expect(result.lines).toHaveLength(1);
  });

  it('rejects a sold listing and names it', () => {
    const result = validateCheckoutCandidates(BUYER, [candidate({ status: 'sold' })]);
    expect(result.lines).toEqual([]);
    expect(result.problems).toEqual([
      { cartItemId: 'cart-l1', listingId: 'l1', title: 'Rapala X-Rap 10', reason: 'sold' },
    ]);
  });

  it('rejects a listing that is gone, deleted, archived or a draft as unavailable', () => {
    const result = validateCheckoutCandidates(BUYER, [
      candidate({ id: 'del', deleted_at: '2026-11-30T00:00:00Z' }),
      candidate({ id: 'arch', status: 'archived' }),
      candidate({ id: 'draft', status: 'draft' }),
    ]);
    expect(result.problems.map((p) => p.reason)).toEqual([
      'unavailable',
      'unavailable',
      'unavailable',
    ]);
  });

  it('rejects a cart row whose listing no longer exists', () => {
    const result = validateCheckoutCandidates(BUYER, [candidate(null)]);
    expect(result.problems[0].reason).toBe('unavailable');
  });

  it("rejects the buyer's own listing", () => {
    const result = validateCheckoutCandidates(BUYER, [candidate({ seller_id: BUYER })]);
    expect(result.problems[0].reason).toBe('own_listing');
  });

  it('rejects a listing another shopper is holding', () => {
    const result = validateCheckoutCandidates(BUYER, [candidate({ status: 'reserved' })]);
    expect(result.problems[0].reason).toBe('reserved');
  });

  it('rejects asking for more units than the seller has, and says how many are left', () => {
    const result = validateCheckoutCandidates(BUYER, [candidate({ quantity: 2 }, 3)]);
    expect(result.problems[0]).toMatchObject({ reason: 'insufficient_quantity', available: 2 });
  });

  it('rejects a listing that offers neither shipping nor pickup', () => {
    const result = validateCheckoutCandidates(BUYER, [
      candidate({ shipping_paid_by: null, local_pickup: false }),
    ]);
    expect(result.problems[0].reason).toBe('no_delivery');
  });

  it('accepts a pickup-only listing as a pickup line with no shipping charge', () => {
    const result = validateCheckoutCandidates(BUYER, [
      candidate({ shipping_paid_by: null, shipping_price_cents: null, local_pickup: true }),
    ]);
    expect(result.problems).toEqual([]);
    expect(result.lines[0]).toMatchObject({ fulfillmentMethod: 'pickup', shippingCents: 0 });
  });

  it('lets a buyer collect an unquoted buyer-paid listing that also offers pickup', () => {
    const both = { shipping_price_cents: null, local_pickup: true };
    const shipped = validateCheckoutCandidates(BUYER, [candidate(both)]);
    expect(shipped.problems[0].reason).toBe('shipping_unquoted');

    const collected = validateCheckoutCandidates(BUYER, [
      { ...candidate(both), fulfillmentChoice: 'pickup' },
    ]);
    expect(collected.problems).toEqual([]);
    expect(collected.lines[0].fulfillmentMethod).toBe('pickup');
  });

  it('rejects a buyer-paid listing with no shipping price instead of shipping it for free', () => {
    const result = validateCheckoutCandidates(BUYER, [
      candidate({ id: 'none', shipping_price_cents: null }),
      candidate({ id: 'zero', shipping_price_cents: 0 }),
      candidate({ id: 'free', shipping_paid_by: 'seller', shipping_price_cents: 0 }),
    ]);
    expect(result.problems.map((p) => [p.listingId, p.reason])).toEqual([
      ['none', 'shipping_unquoted'],
      ['zero', 'shipping_unquoted'],
    ]);
    expect(result.lines.map((l) => l.listingId)).toEqual(['free']);
  });

  it('reports every problem at once, not just the first', () => {
    const result = validateCheckoutCandidates(BUYER, [
      candidate({ id: 'ok' }),
      candidate({ id: 'sold', status: 'sold' }),
      candidate({ id: 'mine', seller_id: BUYER }),
    ]);
    expect(result.lines.map((l) => l.listingId)).toEqual(['ok']);
    expect(result.problems.map((p) => p.listingId)).toEqual(['sold', 'mine']);
  });

  it('treats a nonsensical quantity as one unit', () => {
    const result = validateCheckoutCandidates(BUYER, [candidate({ quantity: 5 }, 0)]);
    expect(result.lines[0].quantity).toBe(1);
  });
});

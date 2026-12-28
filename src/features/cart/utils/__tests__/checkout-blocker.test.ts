import { describe, it, expect } from 'vitest';
import { getCheckoutBlocker } from '../checkout-blocker';
import type { CartItemWithListing } from '@/features/cart/types/cart';

function item(overrides: {
  status?: string;
  quantity?: number;
  available?: number;
  shippingPaidBy?: string | null;
  shippingPriceCents?: number | null;
  localPickup?: boolean;
  choice?: string | null;
  title?: string;
  hold?: 'own' | 'other' | null;
}) {
  return {
    hold: overrides.hold ?? null,
    quantity: overrides.quantity ?? 1,
    fulfillment_method: overrides.choice ?? null,
    listing: {
      title: overrides.title ?? 'Old Town Sportsman',
      status: overrides.status ?? 'active',
      quantity: overrides.available ?? 1,
      shipping_paid_by:
        overrides.shippingPaidBy === undefined ? 'seller' : overrides.shippingPaidBy,
      shipping_price_cents: overrides.shippingPriceCents ?? null,
      local_pickup: overrides.localPickup ?? false,
    },
  } as unknown as CartItemWithListing;
}

describe('getCheckoutBlocker', () => {
  it('is null for a purchasable cart', () => {
    expect(getCheckoutBlocker([item({}), item({ quantity: 2, available: 4 })])).toBeNull();
  });

  it('names an empty cart', () => {
    expect(getCheckoutBlocker([])).toMatch(/empty/i);
  });

  it('names an unavailable item', () => {
    expect(getCheckoutBlocker([item({}), item({ status: 'sold' })])).toMatch(
      /no longer available/i,
    );
  });

  it("keeps the shopper's own held line purchasable (Back to cart during their checkout)", () => {
    expect(getCheckoutBlocker([item({ status: 'reserved', hold: 'own' })])).toBeNull();
  });

  it('treats a held listing whose hold lapsed as available', () => {
    expect(getCheckoutBlocker([item({ status: 'reserved', hold: null })])).toBeNull();
  });

  it('does not let a line another shopper is holding block the rest of the cart', () => {
    expect(
      getCheckoutBlocker([
        item({}),
        item({ status: 'reserved', hold: 'other', title: 'Penn Battle' }),
        item({ status: 'reserved', hold: 'other', title: 'Lamson Liquid' }),
      ]),
    ).toBeNull();
  });

  it('blocks only when every line is held by another shopper, and says so', () => {
    expect(
      getCheckoutBlocker([
        item({ status: 'reserved', hold: 'other', title: 'Penn Battle' }),
        item({ status: 'reserved', hold: 'other', title: 'Lamson Liquid' }),
      ]),
    ).toMatch(/held by another shopper/i);
    expect(
      getCheckoutBlocker([item({ status: 'reserved', hold: 'other', title: 'Penn Battle' })]),
    ).toBe('Someone is checking out with Penn Battle. It may come back.');
  });

  it('ignores the delivery and quantity rules on a held line that will not be bought', () => {
    expect(
      getCheckoutBlocker([
        item({}),
        item({ status: 'reserved', hold: 'other', shippingPaidBy: null, quantity: 5 }),
      ]),
    ).toBeNull();
  });

  it('names a quantity above what is available', () => {
    expect(getCheckoutBlocker([item({ quantity: 3, available: 2 })])).toMatch(/fewer available/i);
  });

  it('says up front that a buyer-paid line with no shipping price needs a quote', () => {
    expect(
      getCheckoutBlocker([item({ shippingPaidBy: 'buyer', shippingPriceCents: null })]),
    ).toMatch(/Old Town Sportsman.*no shipping price.*message the seller for a quote/i);
  });

  it('suggests pickup instead when the unpriced listing offers it', () => {
    expect(
      getCheckoutBlocker([
        item({ shippingPaidBy: 'buyer', localPickup: true, choice: 'shipping' }),
      ]),
    ).toMatch(/choose local pickup/i);
  });

  it('lets an unpriced listing through when the buyer collects it', () => {
    expect(
      getCheckoutBlocker([item({ shippingPaidBy: 'buyer', localPickup: true, choice: 'pickup' })]),
    ).toBeNull();
    expect(getCheckoutBlocker([item({ shippingPaidBy: null, localPickup: true })])).toBeNull();
  });

  it('names a listing that offers neither shipping nor pickup', () => {
    expect(getCheckoutBlocker([item({ shippingPaidBy: null })])).toMatch(/shipping or pickup/i);
  });
});

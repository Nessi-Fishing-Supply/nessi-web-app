import { describe, expect, it } from 'vitest';
import { cartEstimate, checkoutMatchesCart } from '../cart-estimate';

type Item = Parameters<typeof cartEstimate>[0][number];

const item = (listing: Partial<Item['listing']> = {}, row: Partial<Item> = {}): Item =>
  ({
    quantity: 1,
    fulfillment_method: null,
    listing: {
      seller_id: 's1',
      shop_id: null,
      price_cents: 2700,
      shipping_paid_by: 'buyer',
      shipping_price_cents: 800,
      local_pickup: false,
      ...listing,
    },
    ...row,
  }) as Item;

describe("cartEstimate (the address step's summary before checkout starts)", () => {
  it("carries the cart's shipping and total into step 1", () => {
    expect(cartEstimate([item()])).toEqual({
      itemCount: 1,
      subtotalCents: 2700,
      shippingCents: 800,
      totalCents: 3500,
    });
  });

  it('charges shipping once per line and nothing for a pickup line', () => {
    const estimate = cartEstimate([
      item({}, { quantity: 3 }),
      item({ local_pickup: true, shipping_paid_by: null, price_cents: 10000 }),
      item({ shipping_paid_by: 'seller', shipping_price_cents: 900 }),
    ]);
    expect(estimate).toEqual({
      itemCount: 5,
      subtotalCents: 2700 * 3 + 10000 + 2700,
      shippingCents: 800,
      totalCents: 2700 * 3 + 10000 + 2700 + 800,
    });
  });

  it('leaves shipping and total open only when a shipped line has no rate', () => {
    const estimate = cartEstimate([item({ shipping_price_cents: null })]);
    expect(estimate.shippingCents).toBeNull();
    expect(estimate.totalCents).toBeNull();
  });
});

describe('checkoutMatchesCart', () => {
  const cartLine = (listing_id: string, quantity = 1) =>
    ({ listing_id, quantity }) as Parameters<typeof checkoutMatchesCart>[1][number];
  const checkoutLine = (listingId: string, quantity = 1) => ({ listingId, quantity });

  it("matches when the open checkout holds exactly the cart's lines", () => {
    expect(
      checkoutMatchesCart(
        [checkoutLine('a'), checkoutLine('b', 2)],
        [cartLine('b', 2), cartLine('a')],
      ),
    ).toBe(true);
  });

  it('does not match once sign-in merged more lines into the cart', () => {
    expect(checkoutMatchesCart([checkoutLine('a')], [cartLine('a'), cartLine('b')])).toBe(false);
  });

  it('does not match when a quantity changed', () => {
    expect(checkoutMatchesCart([checkoutLine('a')], [cartLine('a', 2)])).toBe(false);
  });
});

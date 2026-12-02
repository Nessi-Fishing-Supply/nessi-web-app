import { describe, expect, it } from 'vitest';
import {
  buildCheckoutLine,
  computeCheckoutTotals,
  computeLineShippingCents,
  groupLinesBySeller,
} from '../totals';
import type { CheckoutCandidate, CheckoutListingRow } from '../../types/checkout';

function listing(overrides: Partial<CheckoutListingRow> = {}): CheckoutListingRow {
  return {
    id: 'l1',
    title: 'Shimano Stradic 3000',
    cover_photo_url: null,
    price_cents: 14000,
    quantity: 1,
    status: 'active',
    seller_id: 'seller-a',
    shop_id: null,
    shipping_paid_by: 'buyer',
    shipping_price_cents: 1200,
    deleted_at: null,
    ...overrides,
  };
}

function candidate(
  overrides: Partial<CheckoutListingRow> = {},
  quantity = 1,
  sellerKey = 'member:seller-a',
): CheckoutCandidate {
  return {
    cartItemId: `cart-${overrides.id ?? 'l1'}`,
    quantity,
    priceAtAddCents: overrides.price_cents ?? 14000,
    listing: listing(overrides),
    seller: { key: sellerKey, name: 'Dana R.', href: '/member/dana', avatarUrl: null },
  };
}

describe('computeLineShippingCents', () => {
  it('charges the buyer nothing when the seller pays shipping', () => {
    expect(
      computeLineShippingCents(listing({ shipping_paid_by: 'seller', shipping_price_cents: 900 })),
    ).toBe(0);
  });

  it('charges the listed price when the buyer pays', () => {
    expect(computeLineShippingCents(listing({ shipping_price_cents: 1250 }))).toBe(1250);
  });

  it('treats a missing buyer-paid price as zero rather than guessing', () => {
    expect(computeLineShippingCents(listing({ shipping_price_cents: null }))).toBe(0);
  });

  it('charges the listed rate for split shipping, as the cart does', () => {
    // The cart (src/features/cart/utils/cart-totals.ts) treats `split` as a buyer-paid rate, and
    // the two must agree. What "split" should mean is an open owner decision.
    expect(
      computeLineShippingCents(listing({ shipping_paid_by: 'split', shipping_price_cents: 1801 })),
    ).toBe(1801);
  });

  it('charges shipping once per line, not per unit', () => {
    const line = buildCheckoutLine(candidate({ quantity: 5, shipping_price_cents: 700 }, 3));
    expect(line.shippingCents).toBe(700);
  });
});

describe('buildCheckoutLine', () => {
  it('prices from the listing row, not the cart snapshot', () => {
    const c = candidate({ price_cents: 15000 });
    c.priceAtAddCents = 9900;
    const line = buildCheckoutLine(c);
    expect(line.unitPriceCents).toBe(15000);
    expect(line.priceAtAddCents).toBe(9900);
  });

  it('multiplies by quantity and adds shipping into the line total', () => {
    const line = buildCheckoutLine(
      candidate({ price_cents: 2500, quantity: 8, shipping_price_cents: 600 }, 3),
    );
    expect(line.subtotalCents).toBe(7500);
    expect(line.totalCents).toBe(8100);
  });

  it('takes the platform fee on the item subtotal, using the existing tiered fee', () => {
    // 6% of $75.00
    expect(buildCheckoutLine(candidate({ price_cents: 7500 })).feeCents).toBe(450);
    // Under $15 the fee floors at $0.99
    expect(buildCheckoutLine(candidate({ price_cents: 800 })).feeCents).toBe(99);
  });

  it('marks a line shipped by default', () => {
    expect(buildCheckoutLine(candidate()).fulfillmentMethod).toBe('shipping');
  });
});

describe('local pickup', () => {
  const both = {
    shipping_paid_by: 'buyer' as const,
    shipping_price_cents: 4500,
    local_pickup: true,
    location_city: 'Brainerd',
    location_state: 'MN',
  };

  it('charges no shipping on a pickup line, even when the buyer would pay to ship it', () => {
    expect(computeLineShippingCents(listing(both), 'pickup')).toBe(0);
    expect(computeLineShippingCents(listing(both), 'shipping')).toBe(4500);
  });

  it('prices a line the buyer chose to collect at the item price alone, and says where', () => {
    const c = { ...candidate({ ...both, price_cents: 89000 }), fulfillmentChoice: 'pickup' };
    const line = buildCheckoutLine(c);
    expect(line.fulfillmentMethod).toBe('pickup');
    expect(line.shippingCents).toBe(0);
    expect(line.totalCents).toBe(89000);
    expect(line.pickupLocation).toBe('Brainerd, MN');
  });

  it('makes a pickup-only listing a pickup line without a choice', () => {
    const line = buildCheckoutLine(
      candidate({ shipping_paid_by: null, shipping_price_cents: null, local_pickup: true }),
    );
    expect(line.fulfillmentMethod).toBe('pickup');
    expect(line.shippingCents).toBe(0);
  });

  it('totals one shipped and one pickup line with shipping charged once, on the shipped line', () => {
    const lines = [
      buildCheckoutLine(candidate({ id: 's', price_cents: 14000, shipping_price_cents: 1200 })),
      buildCheckoutLine({
        ...candidate({ ...both, id: 'p', price_cents: 89000 }),
        fulfillmentChoice: 'pickup',
      }),
    ];
    expect(computeCheckoutTotals(lines)).toEqual({
      itemCount: 2,
      subtotalCents: 103000,
      shippingCents: 1200,
      totalCents: 104200,
    });
  });
});

describe('computeCheckoutTotals and groupLinesBySeller', () => {
  const lines = [
    buildCheckoutLine(candidate({ id: 'a1', price_cents: 14000, shipping_price_cents: 1200 })),
    buildCheckoutLine(
      candidate({ id: 'a2', price_cents: 3000, shipping_paid_by: 'seller' }, 1, 'member:seller-a'),
    ),
    buildCheckoutLine(
      candidate(
        {
          id: 'b1',
          price_cents: 999,
          quantity: 4,
          shipping_price_cents: 500,
          seller_id: 'seller-b',
        },
        2,
        'shop:shop-b',
      ),
    ),
  ];

  it('sums units, subtotal, shipping and the total', () => {
    expect(computeCheckoutTotals(lines)).toEqual({
      itemCount: 4,
      subtotalCents: 14000 + 3000 + 1998,
      shippingCents: 1200 + 0 + 500,
      totalCents: 14000 + 3000 + 1998 + 1200 + 500,
    });
  });

  it('groups lines by seller with per-seller shipping', () => {
    const groups = groupLinesBySeller(lines);
    expect(groups.map((g) => g.seller.key)).toEqual(['member:seller-a', 'shop:shop-b']);
    expect(groups[0].shippingCents).toBe(1200);
    expect(groups[0].totalCents).toBe(14000 + 3000 + 1200);
    expect(groups[1].lines).toHaveLength(1);
  });
});

describe('buildCheckoutLine with an accepted offer (audit SB-B3)', () => {
  it('charges the agreed price instead of the asking price', () => {
    const line = buildCheckoutLine({ ...candidate(), agreedPriceCents: 12000 });
    expect(line).toMatchObject({
      unitPriceCents: 12000,
      subtotalCents: 12000,
      totalCents: 12000 + 1200,
      agreedPriceCents: 12000,
    });
  });

  it('applies the agreed price to one unit; further units are at the asking price', () => {
    const line = buildCheckoutLine({ ...candidate({ quantity: 3 }, 2), agreedPriceCents: 12000 });
    expect(line.subtotalCents).toBe(12000 + 14000);
  });

  it('never raises the price above the asking price', () => {
    const line = buildCheckoutLine({ ...candidate(), agreedPriceCents: 20000 });
    expect(line.subtotalCents).toBe(14000);
  });
});

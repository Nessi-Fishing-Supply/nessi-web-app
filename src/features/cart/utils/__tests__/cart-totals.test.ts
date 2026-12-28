import { describe, it, expect } from 'vitest';
import { calculateCartTotals, type CartTotalsLine } from '../cart-totals';

function line(overrides: Partial<CartTotalsLine> & { sellerKey: string }): CartTotalsLine {
  return {
    priceCents: 1000,
    quantity: 1,
    shippingPaidBy: 'buyer',
    shippingPriceCents: 500,
    ...overrides,
  };
}

describe('calculateCartTotals', () => {
  it('returns zeros for an empty cart', () => {
    const totals = calculateCartTotals([]);
    expect(totals).toEqual({
      sellers: [],
      itemsCents: 0,
      shippingCents: 0,
      shippingState: 'free',
      hasUnknownShipping: false,
      totalCents: 0,
    });
  });

  it('adds the listed buyer rate for a single item', () => {
    const totals = calculateCartTotals([line({ sellerKey: 'a' })]);
    expect(totals.itemsCents).toBe(1000);
    expect(totals.shippingCents).toBe(500);
    expect(totals.totalCents).toBe(1500);
    expect(totals.hasUnknownShipping).toBe(false);
  });

  it('charges nothing for shipping when the seller pays', () => {
    const totals = calculateCartTotals([
      line({ sellerKey: 'a', shippingPaidBy: 'seller', shippingPriceCents: 0 }),
    ]);
    expect(totals.shippingCents).toBe(0);
    expect(totals.totalCents).toBe(1000);
    expect(totals.hasUnknownShipping).toBe(false);
    expect(totals.sellers[0].shippingState).toBe('free');
    expect(totals.shippingState).toBe('free');
  });

  it('ignores a stale rate on a seller-paid listing', () => {
    const totals = calculateCartTotals([
      line({ sellerKey: 'a', shippingPaidBy: 'seller', shippingPriceCents: 900 }),
    ]);
    expect(totals.shippingCents).toBe(0);
  });

  it('treats a split listing like a buyer-paid rate', () => {
    const totals = calculateCartTotals([
      line({ sellerKey: 'a', shippingPaidBy: 'split', shippingPriceCents: 1800 }),
    ]);
    expect(totals.shippingCents).toBe(1800);
  });

  it('multiplies price by quantity but charges the line shipping once', () => {
    const totals = calculateCartTotals([
      line({ sellerKey: 'a', priceCents: 400, quantity: 3, shippingPriceCents: 400 }),
    ]);
    expect(totals.itemsCents).toBe(1200);
    expect(totals.shippingCents).toBe(400);
    expect(totals.totalCents).toBe(1600);
  });

  it('keeps per-seller subtotals and shipping separate across several sellers', () => {
    const totals = calculateCartTotals([
      line({ sellerKey: 'a', priceCents: 2000, shippingPriceCents: 700 }),
      line({ sellerKey: 'b', priceCents: 5400, shippingPaidBy: 'seller', shippingPriceCents: 0 }),
      line({ sellerKey: 'a', priceCents: 1500, shippingPriceCents: 300 }),
    ]);
    expect(totals.sellers).toHaveLength(2);
    const a = totals.sellers.find((s) => s.sellerKey === 'a')!;
    const b = totals.sellers.find((s) => s.sellerKey === 'b')!;
    expect(a.itemsCents).toBe(3500);
    expect(a.shippingCents).toBe(1000);
    expect(a.totalCents).toBe(4500);
    expect(b.itemsCents).toBe(5400);
    expect(b.shippingCents).toBe(0);
    expect(b.shippingState).toBe('free');
    expect(totals.itemsCents).toBe(8900);
    expect(totals.shippingCents).toBe(1000);
    expect(totals.totalCents).toBe(9900);
  });

  it('flags a buyer-paid listing with no rate as unknown and leaves it out of the sum', () => {
    const totals = calculateCartTotals([
      line({ sellerKey: 'a', shippingPriceCents: null }),
      line({ sellerKey: 'a', priceCents: 2000, shippingPriceCents: 600 }),
      line({ sellerKey: 'b', priceCents: 700, shippingPriceCents: 0 }),
    ]);
    const a = totals.sellers.find((s) => s.sellerKey === 'a')!;
    const b = totals.sellers.find((s) => s.sellerKey === 'b')!;
    expect(a.shippingState).toBe('partial');
    expect(a.shippingCents).toBe(600);
    expect(b.shippingState).toBe('unknown');
    expect(b.shippingCents).toBe(0);
    expect(totals.hasUnknownShipping).toBe(true);
    expect(totals.shippingState).toBe('partial');
    expect(totals.shippingCents).toBe(600);
    expect(totals.totalCents).toBe(3000 + 700 + 600);
  });

  it('reports a seller whose only rates are paid as paid', () => {
    const totals = calculateCartTotals([line({ sellerKey: 'a' })]);
    expect(totals.sellers[0].shippingState).toBe('paid');
  });

  it('reports a seller mixing free and paid listings as paid', () => {
    const totals = calculateCartTotals([
      line({ sellerKey: 'a', shippingPaidBy: 'seller', shippingPriceCents: 0 }),
      line({ sellerKey: 'a', shippingPriceCents: 450 }),
    ]);
    expect(totals.sellers[0].shippingState).toBe('paid');
    expect(totals.sellers[0].shippingCents).toBe(450);
  });

  describe('local pickup', () => {
    it('charges nothing to ship a pickup line, even when the buyer would pay to ship it', () => {
      const totals = calculateCartTotals([
        line({
          sellerKey: 'a',
          priceCents: 89000,
          shippingPriceCents: 25000,
          fulfillment: 'pickup',
        }),
      ]);
      expect(totals.shippingCents).toBe(0);
      expect(totals.totalCents).toBe(89000);
      expect(totals.shippingState).toBe('pickup');
      expect(totals.hasUnknownShipping).toBe(false);
    });

    it('agrees with checkout on one shipped line and one pickup line', () => {
      // Same rows as checkout's totals test: shipping charged once, on the shipped line only.
      const totals = calculateCartTotals([
        line({ sellerKey: 'a', priceCents: 14000, shippingPriceCents: 1200 }),
        line({
          sellerKey: 'b',
          priceCents: 89000,
          shippingPriceCents: 25000,
          fulfillment: 'pickup',
        }),
      ]);
      expect(totals.itemsCents).toBe(103000);
      expect(totals.shippingCents).toBe(1200);
      expect(totals.totalCents).toBe(104200);
      expect(totals.shippingState).toBe('paid');
      expect(totals.sellers.map((s) => s.shippingState)).toEqual(['paid', 'pickup']);
    });

    it('does not count an unpriced pickup line as unknown shipping', () => {
      const totals = calculateCartTotals([
        line({ sellerKey: 'a', shippingPriceCents: null, fulfillment: 'pickup' }),
        line({ sellerKey: 'a', shippingPaidBy: 'seller', shippingPriceCents: 0 }),
      ]);
      expect(totals.sellers[0].shippingState).toBe('free');
      expect(totals.hasUnknownShipping).toBe(false);
    });
  });
});

describe('calculateCartTotals with an accepted offer', () => {
  it('prices one unit at the offer and the rest at the asking price, as checkout does', () => {
    const totals = calculateCartTotals([
      {
        sellerKey: 'member:a',
        priceCents: 10000,
        offerPriceCents: 8000,
        quantity: 3,
        shippingPaidBy: 'seller',
        shippingPriceCents: null,
      },
    ]);
    expect(totals.itemsCents).toBe(8000 + 2 * 10000);
  });

  it('ignores an offer that is not below the asking price', () => {
    const totals = calculateCartTotals([
      {
        sellerKey: 'member:a',
        priceCents: 10000,
        offerPriceCents: 12000,
        quantity: 1,
        shippingPaidBy: 'seller',
        shippingPriceCents: null,
      },
    ]);
    expect(totals.itemsCents).toBe(10000);
  });
});

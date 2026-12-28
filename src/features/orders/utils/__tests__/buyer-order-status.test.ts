import { describe, expect, it } from 'vitest';
import {
  describeBuyerOrder,
  buyerOrderTimeline,
  orderSellerDisplay,
  type BuyerOrderInput,
} from '../buyer-order-status';

// Noon UTC, so the local calendar day is the same in every US time zone.
const NOW = new Date('2026-12-10T12:00:00Z');
const at = (iso: string) => `${iso}T12:00:00Z`;

const order = (overrides: Partial<BuyerOrderInput> = {}): BuyerOrderInput => ({
  status: 'paid',
  escrow_status: 'held',
  fulfillment_method: 'shipping',
  created_at: at('2026-12-08'),
  shipped_at: null,
  delivered_at: null,
  verification_deadline: null,
  released_at: null,
  buyer_accepted_at: null,
  carrier: null,
  sellerName: 'Gulfside Salt Co.',
  pickupPlace: null,
  ...overrides,
});

describe('describeBuyerOrder: paid, to be shipped', () => {
  it('says who it is waiting on and that the payment is held', () => {
    const view = describeBuyerOrder(order(), NOW);
    expect(view.label).toBe('Waiting to Ship');
    expect(view.headline).toBe('Waiting for Gulfside Salt Co. to Ship');
    expect(view.nextStep).toMatch(/payment is held until the gear reaches you/i);
    expect(view.primary).toBe('message_seller');
  });

  it('names the date a stalled order can be reported, from day one', () => {
    const view = describeBuyerOrder(order(), NOW);
    expect(view.reportNote).toBe('If it hasn’t shipped by Dec 13, you can report it here.');
    expect(view.report).toBeNull();
  });

  it('offers the not-shipped report once that date has passed', () => {
    const view = describeBuyerOrder(order({ created_at: at('2026-12-01') }), NOW);
    expect(view.report).toBe('not_shipped');
    expect(view.reportNote).toMatch(/hasn’t shipped yet/);
  });
});

describe('describeBuyerOrder: local pickup', () => {
  it('asks the buyer to arrange it, and says where', () => {
    const view = describeBuyerOrder(
      order({ fulfillment_method: 'pickup', pickupPlace: 'Lyons, CO' }),
      NOW,
    );
    expect(view.label).toBe('Arrange Pickup');
    expect(view.headline).toBe('Arrange the Pickup with Gulfside Salt Co.');
    expect(view.nextStep).toContain('in Lyons, CO');
    expect(view.primary).toBe('message_seller');
    expect(view.secondary).toEqual(['confirm_collected']);
    // Nothing about the item can be reported before the handover.
    expect(view.report).toBeNull();
    expect(view.reportNote).toMatch(/Dec 15/);
  });

  it('once collected, never asks to arrange pickup or says the payment waits on that', () => {
    const view = describeBuyerOrder(
      order({
        fulfillment_method: 'pickup',
        status: 'delivered',
        delivered_at: at('2026-12-09'),
        verification_deadline: at('2026-12-12'),
      }),
      NOW,
    );
    expect(view.headline).toBe('You have it. Check it over');
    expect(view.nextStep).not.toMatch(/arrange/i);
    expect(view.primary).toBe('accept');
    expect(view.secondary).not.toContain('confirm_collected');
  });

  it('a completed pickup order is complete, with nothing left to arrange', () => {
    const view = describeBuyerOrder(
      order({
        fulfillment_method: 'pickup',
        status: 'released',
        escrow_status: 'released',
        delivered_at: at('2026-12-09'),
        buyer_accepted_at: at('2026-12-09'),
        released_at: at('2026-12-09'),
      }),
      NOW,
    );
    expect(view.label).toBe('Complete');
    expect(view.nextStep).not.toMatch(/arrange|held/i);
    expect(view.primary).toBe('leave_review');
    expect(view.report).toBeNull();
  });
});

describe('describeBuyerOrder: on its way and arrived', () => {
  it('shipped: tell us when it arrives', () => {
    const view = describeBuyerOrder(
      order({ status: 'shipped', shipped_at: at('2026-12-09'), carrier: 'USPS' }),
      NOW,
    );
    expect(view.label).toBe('On Its Way');
    expect(view.nextStep).toContain('shipped it on Dec 9 with USPS');
    expect(view.primary).toBe('confirm_arrived');
    expect(view.secondary).toContain('accept');
    expect(view.report).toBe('problem');
  });

  it('delivered: confirm or report before the deadline', () => {
    const view = describeBuyerOrder(
      order({
        status: 'delivered',
        shipped_at: at('2026-12-08'),
        delivered_at: at('2026-12-09'),
        verification_deadline: at('2026-12-12'),
      }),
      NOW,
    );
    expect(view.label).toBe('Check It Over');
    expect(view.headline).toBe('It arrived. Check it over');
    expect(view.nextStep).toContain('until Dec 12');
    expect(view.primary).toBe('accept');
    expect(view.report).toBe('problem');
  });

  it('delivered with the window already over: being paid, nothing to do', () => {
    const view = describeBuyerOrder(
      order({
        status: 'delivered',
        delivered_at: at('2026-12-05'),
        verification_deadline: at('2026-12-08'),
      }),
      NOW,
    );
    expect(view.primary).toBeNull();
    expect(view.report).toBeNull();
  });
});

describe('describeBuyerOrder: endings', () => {
  it('released after an automatic close says so', () => {
    const view = describeBuyerOrder(
      order({
        status: 'released',
        escrow_status: 'released',
        delivered_at: at('2026-12-05'),
        released_at: at('2026-12-08'),
      }),
      NOW,
    );
    expect(view.nextStep).toBe(
      'The check period ended on Dec 8, and Gulfside Salt Co. has been paid.',
    );
  });

  it('under review', () => {
    const view = describeBuyerOrder(order({ status: 'disputed', escrow_status: 'disputed' }), NOW);
    expect(view.label).toBe('Under Review');
    expect(view.tone).toBe('attention');
    expect(view.nextStep).toMatch(/on hold/);
    expect(view.primary).toBeNull();
    expect(view.secondary).toEqual(['message_seller']);
  });

  it('refunded', () => {
    const view = describeBuyerOrder(order({ status: 'refunded', escrow_status: 'refunded' }), NOW);
    expect(view.label).toBe('Refunded');
    expect(view.nextStep).toMatch(/refunded to the card you paid with/);
    expect(view.primary).toBeNull();
  });

  it('every status has a label, a headline and a next step', () => {
    for (const status of [
      'paid',
      'shipped',
      'delivered',
      'verification',
      'released',
      'disputed',
      'refunded',
    ]) {
      for (const method of ['shipping', 'pickup']) {
        const view = describeBuyerOrder(order({ status, fulfillment_method: method }), NOW);
        expect(view.label.length).toBeGreaterThan(0);
        expect(view.headline.length).toBeGreaterThan(0);
        expect(view.nextStep.length).toBeGreaterThan(0);
        expect(view.headline).not.toMatch(/escrow|funds|verification/i);
      }
    }
  });
});

describe('buyerOrderTimeline', () => {
  it('sentence case, one date per step, the current step next', () => {
    const { steps, currentStep } = buyerOrderTimeline(
      order({ status: 'shipped', shipped_at: at('2026-12-09') }),
    );
    expect(steps.map((s) => s.label)).toEqual(['Paid', 'Shipped', 'Arrived', 'Complete']);
    expect(steps[0].date).toEqual(new Date(at('2026-12-08')));
    expect(steps[1].date).toEqual(new Date(at('2026-12-09')));
    expect(steps[2].date).toBeNull();
    expect(currentStep).toBe(2);
  });

  it('marks every step done on a finished order', () => {
    const { steps, currentStep } = buyerOrderTimeline(
      order({
        status: 'released',
        escrow_status: 'released',
        shipped_at: at('2026-12-08'),
        delivered_at: at('2026-12-09'),
        released_at: at('2026-12-09'),
      }),
    );
    expect(currentStep).toBe(steps.length);
  });

  it('pickup: paid, collected, complete', () => {
    const { steps, currentStep } = buyerOrderTimeline(order({ fulfillment_method: 'pickup' }));
    expect(steps.map((s) => s.label)).toEqual(['Paid', 'Collected', 'Complete']);
    expect(currentStep).toBe(1);
  });

  it('a reported order stops at "Under Review"', () => {
    const { steps, currentStep } = buyerOrderTimeline(
      order({ status: 'disputed', escrow_status: 'disputed', shipped_at: at('2026-12-09') }),
    );
    expect(steps.map((s) => s.label)).toEqual(['Paid', 'Shipped', 'Under Review']);
    expect(currentStep).toBe(2);
  });

  it('a refunded order ends done on "Refunded"', () => {
    const { steps, currentStep } = buyerOrderTimeline(
      order({ status: 'refunded', escrow_status: 'refunded' }),
    );
    expect(steps.map((s) => s.label)).toEqual(['Paid', 'Refunded']);
    expect(currentStep).toBe(2);
  });
});

describe('orderSellerDisplay', () => {
  it('names the shop, linked, when a shop sold it', () => {
    expect(
      orderSellerDisplay({
        seller: { first_name: 'Lucia', last_name: 'Ortega', slug: 'lucia' },
        listing: { shop: { shop_name: 'Gulfside Salt Co.', slug: 'gulfside' } },
      }),
    ).toEqual({ name: 'Gulfside Salt Co.', href: '/shop/gulfside' });
  });

  it('names the member otherwise', () => {
    expect(
      orderSellerDisplay({
        seller: { first_name: 'Priya', last_name: 'Shah', slug: 'priya' },
        listing: { shop: null },
      }),
    ).toEqual({ name: 'Priya Shah', href: '/member/priya' });
  });

  it('names a seller who deleted their account "Former Member", unlinked', () => {
    expect(orderSellerDisplay({ seller: null, listing: { shop: null } })).toEqual({
      name: 'Former Member',
      href: null,
    });
  });
});

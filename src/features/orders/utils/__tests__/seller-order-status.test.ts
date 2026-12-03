import { describe, expect, it } from 'vitest';
import {
  countSellerWork,
  describeSellerWork,
  soldNextStep,
  describeSellerMoney,
  describeSellerOrder,
  firstSalesTabWithOrders,
  SALES_TABS,
  sellerPickupNote,
  salesTabFor,
  summarizeSellerEarnings,
  type SellerOrderInput,
} from '../seller-order-status';

// Noon UTC, so the local calendar day is the same in every US time zone.
const NOW = new Date('2026-12-02T12:00:00Z');
const at = (iso: string) => `${iso}T12:00:00Z`;

const order = (overrides: Partial<SellerOrderInput> = {}): SellerOrderInput => ({
  id: 'o1',
  status: 'paid',
  escrow_status: 'held',
  fulfillment_method: 'shipping',
  amount_cents: 10000,
  nessi_fee_cents: 600,
  shipping_cost_cents: 1000,
  created_at: at('2026-11-30'),
  shipped_at: null,
  delivered_at: null,
  verification_deadline: null,
  released_at: null,
  release_claimed_at: null,
  buyer_accepted_at: null,
  buyerName: 'Dana Rivers',
  ...overrides,
});

const notReady = { payoutsReady: false };
const ready = { payoutsReady: true };

describe('describeSellerMoney', () => {
  it('a paid order to ship: held until you ship and the buyer confirms', () => {
    const money = describeSellerMoney(order(), notReady, NOW);
    expect(money.state).toBe('held');
    expect(money.label).toBe('Held');
    expect(money.sentence).toBe('Held by Nessi until you ship and the buyer confirms it arrived.');
  });

  it('a paid pickup: held until the buyer collects it', () => {
    const money = describeSellerMoney(order({ fulfillment_method: 'pickup' }), notReady, NOW);
    expect(money.state).toBe('held');
    expect(money.sentence).toBe('Held by Nessi until the buyer collects it and confirms.');
  });

  it('shipped: held until the buyer confirms, or the date it releases on its own', () => {
    const money = describeSellerMoney(
      order({ status: 'shipped', shipped_at: at('2026-12-01') }),
      notReady,
      NOW,
    );
    expect(money.state).toBe('held');
    // 30 days to assume delivery, then the 3-day check: Jan 3.
    expect(money.sentence).toBe('Held until the buyer confirms, or Jan 3.');
  });

  it('in the check window: held until the buyer confirms, or the deadline', () => {
    const money = describeSellerMoney(
      order({ status: 'delivered', verification_deadline: at('2026-12-05') }),
      notReady,
      NOW,
    );
    expect(money.state).toBe('held');
    expect(money.sentence).toBe('Held until the buyer confirms, or Dec 5.');
  });

  it('a check window that has ended is releasing', () => {
    const money = describeSellerMoney(
      order({ status: 'delivered', verification_deadline: at('2026-12-01') }),
      notReady,
      NOW,
    );
    expect(money.state).toBe('releasing');
    expect(money.label).toBe('Releasing');
  });

  it('a release in flight is releasing', () => {
    const money = describeSellerMoney(
      order({
        status: 'delivered',
        verification_deadline: at('2026-12-05'),
        release_claimed_at: at('2026-12-02'),
      }),
      notReady,
      NOW,
    );
    expect(money.state).toBe('releasing');
  });

  it('released with payouts set up: paid out on the date', () => {
    const money = describeSellerMoney(
      order({ status: 'released', escrow_status: 'released', released_at: at('2026-11-28') }),
      ready,
      NOW,
    );
    expect(money.state).toBe('paid_out');
    expect(money.label).toBe('Paid out on Nov 28');
  });

  it('released without payouts: waiting for payouts to be set up, never "paid"', () => {
    const money = describeSellerMoney(
      order({ status: 'released', escrow_status: 'released', released_at: at('2026-11-28') }),
      notReady,
      NOW,
    );
    expect(money.state).toBe('awaiting_payouts');
    expect(money.label).toBe('Waiting: set up payouts');
    expect(money.sentence).not.toMatch(/paid out on/i);
    expect(money.sentence).toMatch(/Nov 28/);
  });

  it('a reported order is under review', () => {
    const money = describeSellerMoney(
      order({ status: 'disputed', escrow_status: 'disputed' }),
      notReady,
      NOW,
    );
    expect(money.state).toBe('review');
    expect(money.label).toBe('Under review');
  });

  it('a refunded order went back to the buyer', () => {
    const money = describeSellerMoney(
      order({ status: 'refunded', escrow_status: 'refunded' }),
      notReady,
      NOW,
    );
    expect(money.state).toBe('refunded');
    expect(money.label).toBe('Refunded');
  });
});

describe('describeSellerOrder', () => {
  it('a paid shipping order: ship it, by the date the buyer can report it', () => {
    const view = describeSellerOrder(order(), notReady, NOW);
    expect(view.label).toBe('To ship');
    expect(view.tone).toBe('action');
    expect(view.primary).toBe('ship');
    expect(view.headline).toBe('Ship it to Dana Rivers');
    // Paid Nov 30, the buyer can report "not shipped" after 5 days: Dec 5.
    expect(view.nextStep).toMatch(/by Dec 5/);
  });

  it('a paid pickup order: arrange it by message, then mark it picked up', () => {
    const view = describeSellerOrder(order({ fulfillment_method: 'pickup' }), notReady, NOW);
    expect(view.label).toBe('Arrange pickup');
    expect(view.primary).toBe('message_buyer');
    expect(view.secondary).toContain('mark_picked_up');
  });

  it('shipped: waiting on the buyer, no action', () => {
    const view = describeSellerOrder(
      order({ status: 'shipped', shipped_at: at('2026-12-01') }),
      notReady,
      NOW,
    );
    expect(view.label).toBe('Shipped');
    expect(view.tone).toBe('waiting');
    expect(view.primary).toBeNull();
  });

  it('complete carries the money line', () => {
    const view = describeSellerOrder(
      order({ status: 'released', escrow_status: 'released', released_at: at('2026-11-28') }),
      notReady,
      NOW,
    );
    expect(view.label).toBe('Complete');
    expect(view.tone).toBe('done');
    expect(view.money.label).toBe('Waiting: set up payouts');
  });

  it('names a deleted buyer as a former member', () => {
    const view = describeSellerOrder(order({ buyerName: null }), notReady, NOW);
    expect(view.headline).toBe('Ship it to the buyer');
  });
});

describe('sales tabs', () => {
  it('maps each status to its tab', () => {
    expect(salesTabFor('paid')).toBe('action_required');
    expect(salesTabFor('delivered')).toBe('shipped');
    expect(salesTabFor('disputed')).toBe('under_review');
    expect(salesTabFor('refunded')).toBe('completed');
  });

  it('names the tabs so a collected pickup fits as well as a shipped parcel', () => {
    const labels = SALES_TABS.map((t) => t.label);
    expect(labels).not.toContain('Shipped');
    expect(SALES_TABS.find((t) => t.key === salesTabFor('delivered'))?.label).toBe('With buyer');
    for (const tab of SALES_TABS) expect(tab.label.length).toBeLessThanOrEqual(12);
  });

  it('a collected pickup reads as collected, never as a handover still to arrange', () => {
    const collected = order({
      fulfillment_method: 'pickup',
      status: 'delivered',
      delivered_at: at('2026-12-01'),
      verification_deadline: at('2026-12-04'),
    });
    const view = describeSellerOrder(collected, { payoutsReady: false }, NOW);
    expect(view.label).toBe('Collected');
    expect(view.nextStep).not.toMatch(/time and place/i);
    const note = sellerPickupNote(collected);
    expect(note?.summary).toMatch(/^Collected in person/);
    expect(note?.hint ?? '').not.toMatch(/time and place/i);
  });

  it('opens on the first tab that has orders', () => {
    expect(firstSalesTabWithOrders([{ status: 'released' }, { status: 'shipped' }])).toBe(
      'shipped',
    );
    expect(firstSalesTabWithOrders([{ status: 'paid' }])).toBe('action_required');
    expect(firstSalesTabWithOrders([])).toBe('action_required');
  });
});

describe('summarizeSellerEarnings', () => {
  const orders = [
    order({ id: 'a' }), // held: 9400 net
    order({
      id: 'b',
      status: 'delivered',
      verification_deadline: at('2026-12-01'),
      amount_cents: 5000,
      nessi_fee_cents: 300,
    }), // releasing: 4700
    order({
      id: 'c',
      status: 'released',
      escrow_status: 'released',
      released_at: at('2026-11-20'),
      amount_cents: 2000,
      nessi_fee_cents: 120,
    }), // released: 1880
    order({ id: 'd', status: 'disputed', escrow_status: 'disputed' }), // review: 9400
    order({ id: 'e', status: 'refunded', escrow_status: 'refunded' }), // nothing
  ];

  it('totals what the seller receives in each bucket, with the orders behind it', () => {
    const summary = summarizeSellerEarnings(orders, notReady, NOW);
    expect(summary.held.cents).toBe(9400);
    expect(summary.held.orders.map((o) => o.id)).toEqual(['a']);
    expect(summary.releasing.cents).toBe(4700);
    expect(summary.released.cents).toBe(1880);
    expect(summary.review.cents).toBe(9400);
    expect(summary.released.orders.map((o) => o.id)).toEqual(['c']);
  });

  it('counts released money as paid out only when payouts are set up', () => {
    expect(summarizeSellerEarnings(orders, ready, NOW).released.state).toBe('paid_out');
    expect(summarizeSellerEarnings(orders, notReady, NOW).released.state).toBe('awaiting_payouts');
  });
});

describe('the seller’s to-do, by fulfillment method and stage (verify-seller #8)', () => {
  it('counts a paid shipping order as to ship and a paid pickup as to hand over', () => {
    const counts = countSellerWork([
      order(),
      order({ id: 'o2', fulfillment_method: 'pickup' }),
      order({ id: 'o3', status: 'shipped', shipped_at: at('2026-11-30') }),
      order({ id: 'o4', status: 'delivered', fulfillment_method: 'pickup' }),
      order({ id: 'o5', status: 'released', escrow_status: 'released' }),
    ]);
    expect(counts).toEqual({ toShip: 1, toHandOver: 1, withBuyer: 2 });
  });

  it('says each count in its own words, leaving out the empty ones', () => {
    expect(describeSellerWork({ toShip: 1, toHandOver: 0, withBuyer: 0 })).toBe(
      '1 waiting for you to ship',
    );
    expect(describeSellerWork({ toShip: 0, toHandOver: 1, withBuyer: 0 })).toBe('1 to hand over');
    expect(describeSellerWork({ toShip: 2, toHandOver: 1, withBuyer: 3 })).toBe(
      '2 waiting for you to ship, 1 to hand over, 3 sales with the buyer',
    );
    expect(describeSellerWork({ toShip: 0, toHandOver: 0, withBuyer: 1 })).toBe(
      '1 sale with the buyer',
    );
    expect(describeSellerWork({ toShip: 0, toHandOver: 0, withBuyer: 0 })).toBe('');
  });

  it('a sale notification tells the seller the one next step for its method', () => {
    expect(soldNextStep('shipping')).toBe('Ship it.');
    expect(soldNextStep('pickup')).toBe('Arrange the pickup.');
    expect(soldNextStep(null)).toBe('Ship it.');
  });
});

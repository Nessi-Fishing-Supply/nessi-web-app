import { describe, expect, it } from 'vitest';
import { describeBuyerOrder, type BuyerOrderInput } from '../buyer-order-status';
import {
  describeSellerOrder,
  sellerPickupNote,
  type SellerOrderInput,
} from '../seller-order-status';
import { orderActionButtons } from '../order-actions';

const NOW = new Date('2026-12-02T12:00:00Z');
const STATUSES = [
  'paid',
  'shipped',
  'delivered',
  'verification',
  'released',
  'disputed',
  'refunded',
];
const METHODS = ['shipping', 'pickup'];

const times = {
  created_at: '2026-11-28T12:00:00Z',
  shipped_at: '2026-11-29T12:00:00Z',
  delivered_at: '2026-11-30T12:00:00Z',
  verification_deadline: '2026-12-03T12:00:00Z',
  released_at: null,
  buyer_accepted_at: null,
};

const buyerInput = (status: string, method: string, over: Partial<BuyerOrderInput> = {}) =>
  ({
    ...times,
    status,
    escrow_status: status === 'released' ? 'released' : 'held',
    fulfillment_method: method,
    carrier: method === 'shipping' ? 'USPS' : null,
    sellerName: 'Ozark Bait & Barrel',
    ...over,
  }) satisfies BuyerOrderInput;

const sellerInput = (status: string, method: string, over: Partial<SellerOrderInput> = {}) =>
  ({
    ...times,
    id: 'o1',
    status,
    escrow_status: status === 'released' ? 'released' : 'held',
    fulfillment_method: method,
    amount_cents: 5000,
    nessi_fee_cents: 500,
    shipping_cost_cents: 0,
    buyerName: 'Dana Whitfield',
    ...over,
  }) satisfies SellerOrderInput;

describe('one primary action per stage', () => {
  for (const status of STATUSES) {
    for (const method of METHODS) {
      it(`buyer, ${status}, ${method}`, () => {
        const view = describeBuyerOrder(buyerInput(status, method), NOW);
        const buttons = orderActionButtons(view);
        const primaries = buttons.filter((b) => b.emphasis === 'primary');
        expect(primaries.length).toBe(view.primary ? 1 : 0);
        if (view.primary) expect(primaries[0].action).toBe(view.primary);
        expect(new Set(buttons.map((b) => b.action)).size).toBe(buttons.length);
      });

      it(`seller, ${status}, ${method}`, () => {
        const view = describeSellerOrder(sellerInput(status, method), { payoutsReady: true }, NOW);
        const buttons = orderActionButtons(view);
        const primaries = buttons.filter((b) => b.emphasis === 'primary');
        expect(primaries.length).toBe(view.primary ? 1 : 0);
        if (view.primary) expect(primaries[0].action).toBe(view.primary);
      });
    }
  }
});

describe('a deleted counterpart ("Former member") is never offered a message', () => {
  for (const status of STATUSES) {
    for (const method of METHODS) {
      it(`buyer view, ${status}, ${method}`, () => {
        const view = describeBuyerOrder(
          buyerInput(status, method, { sellerName: 'Former member', sellerGone: true }),
          NOW,
        );
        const actions = [view.primary, ...view.secondary];
        expect(actions).not.toContain('message_seller');
        expect(view.nextStep).not.toMatch(/by message|message them/i);
      });

      it(`seller view, ${status}, ${method}`, () => {
        const view = describeSellerOrder(
          sellerInput(status, method, { buyerName: null }),
          { payoutsReady: true },
          NOW,
        );
        expect([view.primary, ...view.secondary]).not.toContain('message_buyer');
        expect(view.nextStep).not.toMatch(/by message|reply to them/i);
        expect(
          sellerPickupNote(sellerInput(status, method, { buyerName: null }))?.hint ?? '',
        ).not.toMatch(/by message/i);
      });
    }
  }
});

describe('sellerPickupNote', () => {
  it('is an instruction only while the handover is still to come', () => {
    const note = sellerPickupNote(sellerInput('paid', 'pickup'));
    expect(note?.hint).toMatch(/Agree the time and place with Dana Whitfield by message/);
  });

  it('says what happened once a pickup is complete', () => {
    const note = sellerPickupNote(
      sellerInput('released', 'pickup', { released_at: '2026-12-01T12:00:00Z', buyerName: null }),
    );
    expect(note?.summary).toMatch(/Collected/);
    expect(`${note?.summary} ${note?.hint ?? ''}`).not.toMatch(/Agree|by message/);
  });

  it('is nothing for a shipped order', () => {
    expect(sellerPickupNote(sellerInput('paid', 'shipping'))).toBeNull();
  });
});

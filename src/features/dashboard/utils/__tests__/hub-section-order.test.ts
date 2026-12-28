import { describe, expect, it } from 'vitest';
import { hubSectionOrder } from '../hub-section-order';

const NOW = new Date('2026-12-02T12:00:00Z');
const ME = 'me';
const later = '2026-12-03T12:00:00Z';

const sale = (status: string, fulfillment_method = 'shipping') => ({ status, fulfillment_method });
const purchase = (status: string, extra: Record<string, unknown> = {}) => ({
  status,
  escrow_status: 'held',
  fulfillment_method: 'shipping',
  created_at: '2026-11-28T12:00:00Z',
  shipped_at: null,
  delivered_at: null,
  verification_deadline: null,
  released_at: null,
  buyer_accepted_at: null,
  carrier: null,
  seller: { first_name: 'Hank', last_name: 'Lee' },
  listing: null,
  ...extra,
});
type TestOffer = {
  buyer_id: string;
  seller_id: string;
  offered_by: string;
  status: 'pending' | 'accepted';
  expires_at: string;
  created_at: string;
};
const offer = (over: Partial<TestOffer>): TestOffer => ({
  buyer_id: 'buyer',
  seller_id: ME,
  offered_by: 'buyer',
  status: 'pending',
  expires_at: later,
  created_at: '2026-12-02T10:00:00Z',
  ...over,
});

describe('hubSectionOrder', () => {
  it('puts buying first when only the buying side has something waiting', () => {
    const order = hubSectionOrder({
      userId: ME,
      isSeller: true,
      sellerOrders: [sale('shipped')],
      // A delivered order in its check window: the buyer's move.
      buyerOrders: [
        purchase('delivered', { verification_deadline: later, delivered_at: NOW.toISOString() }),
      ],
      offers: [],
      now: NOW,
    });
    expect(order.first).toBe('buying');
    expect(order.buying).toBe(1);
    expect(order.selling).toBe(0);
  });

  it('puts selling first when more is waiting there: orders to ship and offers to answer', () => {
    const order = hubSectionOrder({
      userId: ME,
      isSeller: true,
      sellerOrders: [sale('paid'), sale('paid', 'pickup')],
      buyerOrders: [purchase('delivered', { verification_deadline: later })],
      offers: [offer({})],
      now: NOW,
    });
    expect(order).toEqual({ first: 'selling', selling: 3, buying: 1 });
  });

  it('counts a counter-offer to answer and an accepted offer to check out as buying', () => {
    const order = hubSectionOrder({
      userId: ME,
      isSeller: true,
      sellerOrders: [sale('paid')],
      buyerOrders: [],
      offers: [
        offer({ buyer_id: ME, seller_id: 's', offered_by: 's' }),
        offer({ buyer_id: ME, seller_id: 's2', offered_by: ME, status: 'accepted' }),
      ],
      now: NOW,
    });
    expect(order).toEqual({ first: 'buying', selling: 1, buying: 2 });
  });

  it('ignores offers that have lapsed and ones the member is waiting on', () => {
    const order = hubSectionOrder({
      userId: ME,
      isSeller: true,
      sellerOrders: [],
      buyerOrders: [],
      offers: [
        offer({ expires_at: '2026-12-01T00:00:00Z' }),
        offer({ buyer_id: ME, seller_id: 's', offered_by: ME }),
      ],
      now: NOW,
    });
    expect(order.selling + order.buying).toBe(0);
  });

  it('on a tie, a member with listings sees selling first', () => {
    expect(
      hubSectionOrder({
        userId: ME,
        isSeller: true,
        sellerOrders: [],
        buyerOrders: [],
        offers: [],
        now: NOW,
      }).first,
    ).toBe('selling');
  });

  it('a member who has never sold sees buying first', () => {
    expect(
      hubSectionOrder({
        userId: ME,
        isSeller: false,
        sellerOrders: [],
        buyerOrders: [],
        offers: [],
        now: NOW,
      }).first,
    ).toBe('buying');
  });
});

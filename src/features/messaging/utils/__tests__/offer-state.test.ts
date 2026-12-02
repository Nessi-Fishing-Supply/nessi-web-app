import { describe, expect, it } from 'vitest';
import type { Offer } from '@/features/messaging/types/offer';
import { effectiveOfferStatus, offerAddressee, offerRoleFor, pickLiveOffer } from '../offer-state';

const BUYER = 'buyer-id';
const SELLER = 'seller-id';
const NOW = new Date('2026-12-02T12:00:00Z');
const later = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000).toISOString();

function offer(overrides: Partial<Offer> = {}): Offer {
  return {
    id: 'o1',
    thread_id: 't1',
    listing_id: 'l1',
    buyer_id: BUYER,
    seller_id: SELLER,
    offered_by: BUYER,
    amount_cents: 8000,
    consumed_at: null,
    consumed_order_id: null,
    status: 'pending',
    expires_at: later(20),
    parent_offer_id: null,
    created_at: NOW.toISOString(),
    updated_at: NOW.toISOString(),
    ...overrides,
  };
}

describe('offerAddressee', () => {
  it('a buyer offer is addressed to the seller', () => {
    expect(offerAddressee(offer())).toBe(SELLER);
  });
  it('a counter from the seller is addressed to the buyer (audit SB-B3)', () => {
    expect(offerAddressee(offer({ offered_by: SELLER }))).toBe(BUYER);
  });
});

describe('effectiveOfferStatus', () => {
  it('a pending offer past its expiry reads as expired before the cron runs', () => {
    expect(effectiveOfferStatus(offer({ expires_at: later(-1) }), NOW)).toBe('expired');
  });
  it('a countered offer stays countered (audit SB-S15)', () => {
    expect(effectiveOfferStatus(offer({ status: 'countered' }), NOW)).toBe('countered');
  });
});

describe('offerRoleFor', () => {
  it('the addressee may respond to a live offer; the maker waits', () => {
    const counter = offer({ offered_by: SELLER });
    expect(offerRoleFor(counter, BUYER, NOW)).toBe('respond');
    expect(offerRoleFor(counter, SELLER, NOW)).toBe('waiting');
  });
  it('after acceptance the buyer checks out and the seller waits for payment', () => {
    const accepted = offer({ status: 'accepted', expires_at: later(3) });
    expect(offerRoleFor(accepted, BUYER, NOW)).toBe('checkout');
    expect(offerRoleFor(accepted, SELLER, NOW)).toBe('awaiting_payment');
  });
  it('an accepted offer past its checkout window offers nothing', () => {
    const lapsed = offer({ status: 'accepted', expires_at: later(-1) });
    expect(offerRoleFor(lapsed, BUYER, NOW)).toBe('none');
  });
  it('declined and countered offers offer nothing', () => {
    expect(offerRoleFor(offer({ status: 'declined' }), SELLER, NOW)).toBe('none');
    expect(offerRoleFor(offer({ status: 'countered' }), SELLER, NOW)).toBe('none');
  });
});

describe('pickLiveOffer', () => {
  it('chooses the newest offer that is pending or accepted and in date', () => {
    const offers = [
      offer({ id: 'a', status: 'countered', created_at: later(-2) }),
      offer({ id: 'b', status: 'pending', offered_by: SELLER, created_at: later(-1) }),
    ];
    expect(pickLiveOffer(offers, NOW)?.id).toBe('b');
  });
  it('falls back to the newest offer when none is live, so its outcome still shows', () => {
    const offers = [
      offer({ id: 'a', status: 'declined', created_at: later(-2) }),
      offer({ id: 'b', status: 'pending', expires_at: later(-1), created_at: later(-1) }),
    ];
    expect(pickLiveOffer(offers, NOW)?.id).toBe('b');
  });
  it('is undefined without offers', () => {
    expect(pickLiveOffer([], NOW)).toBeUndefined();
  });
});

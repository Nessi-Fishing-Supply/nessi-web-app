import { describe, expect, it } from 'vitest';
import type { Offer } from '@/features/messaging/types/offer';
import {
  acceptedOfferResolution,
  effectiveOfferStatus,
  lapsedCheckoutOutcome,
  listingAvailability,
  listingOfferOutcomeText,
  offerAddressee,
  offerRoleFor,
  pickLiveOffer,
} from '../offer-state';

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
    ended_at: null,
    ended_reason: null,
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

describe('listingAvailability', () => {
  it('reads active and reserved listings as available', () => {
    expect(listingAvailability({ status: 'active' })).toBe('available');
    expect(listingAvailability({ status: 'reserved' })).toBe('available');
  });
  it('reads a sold listing as sold', () => {
    expect(listingAvailability({ status: 'sold' })).toBe('sold');
  });
  it('reads a delisted, deleted or unreadable listing as unavailable', () => {
    expect(listingAvailability({ status: 'archived' })).toBe('unavailable');
    expect(listingAvailability({ status: 'active', deleted_at: NOW.toISOString() })).toBe(
      'unavailable',
    );
    expect(listingAvailability(null)).toBe('unavailable');
  });
});

describe('a used, sold-elsewhere or lapsed accepted offer', () => {
  const accepted = (o: Partial<Offer> = {}) =>
    offer({ status: 'accepted', expires_at: later(3), ...o });
  const used = { consumed_at: NOW.toISOString(), consumed_order_id: 'order-9' };

  it('is no longer a checkout for the buyer once an order used it', () => {
    expect(offerRoleFor(accepted(used), BUYER, NOW)).toBe('none');
    expect(offerRoleFor(accepted(used), SELLER, NOW)).toBe('none');
  });

  it('reads "Bought at" with the order for the buyer and "Sold at" with the sale for the seller', () => {
    expect(acceptedOfferResolution(accepted(used), BUYER, 'sold', NOW)).toEqual({
      kind: 'bought',
      title: 'Bought at $80',
      link: { href: '/dashboard/orders?orderId=order-9', label: 'View your order' },
    });
    expect(acceptedOfferResolution(accepted(used), SELLER, 'sold', NOW)).toEqual({
      kind: 'sold',
      title: 'Sold at $80',
      link: { href: '/dashboard/sales?orderId=order-9', label: 'View the sale' },
    });
  });

  it('says plainly when the item sold to someone else, with no checkout', () => {
    const buyerView = acceptedOfferResolution(accepted(), BUYER, 'sold', NOW);
    expect(buyerView?.kind).toBe('sold_elsewhere');
    expect(buyerView?.title).toBe('Sold to another buyer');
    expect(acceptedOfferResolution(accepted(), SELLER, 'sold', NOW)?.title).toBe(
      'Sold to another buyer',
    );
    expect(offerRoleFor(accepted(), BUYER, NOW, 'sold')).toBe('none');
    expect(offerRoleFor(accepted(), SELLER, NOW, 'sold')).toBe('none');
  });

  it('says the seller marked it sold, never "sold to another buyer", when the sale was by hand', () => {
    const handMarked = accepted({ ended_reason: 'marked_sold' } as never);
    const buyerView = acceptedOfferResolution(handMarked, BUYER, 'sold', NOW);
    expect(buyerView?.kind).toBe('sold_elsewhere');
    expect(buyerView?.title).toBe('Marked sold');
    expect(buyerView?.detail).toBe('The seller marked this item sold.');
    expect(acceptedOfferResolution(handMarked, SELLER, 'sold', NOW)?.title).toBe('Marked sold');
  });

  it('says plainly when the listing was taken down, with no checkout', () => {
    const r = acceptedOfferResolution(accepted(), BUYER, 'unavailable', NOW);
    expect(r?.kind).toBe('unavailable');
    expect(r?.title).toBe('No longer listed');
    expect(offerRoleFor(accepted(), BUYER, NOW, 'unavailable')).toBe('none');
  });

  it('says an accepted offer expired, and offers the buyer another while the item is available', () => {
    const lapsed = accepted({ expires_at: later(-1) });
    expect(acceptedOfferResolution(lapsed, BUYER, 'available', NOW)).toMatchObject({
      kind: 'checkout_expired',
      title: 'Offer expired',
      canOfferAgain: true,
    });
    expect(acceptedOfferResolution(lapsed, SELLER, 'available', NOW)).toMatchObject({
      canOfferAgain: false,
    });
    expect(acceptedOfferResolution(lapsed, BUYER, 'sold', NOW)?.kind).toBe('sold_elsewhere');
  });

  it('is nothing to resolve while the window is open and the item is available', () => {
    expect(acceptedOfferResolution(accepted(), BUYER, 'available', NOW)).toBeNull();
    expect(acceptedOfferResolution(offer(), BUYER, 'sold', NOW)).toBeNull();
  });
});

describe('offer outcome text: one source for the thread, the notifications and the cron', () => {
  it('words a listing that sold or was taken down the same way everywhere', () => {
    expect(listingOfferOutcomeText('Daiwa reel', 'sold')).toEqual({
      buyer: 'Daiwa reel. It sold to another buyer, so this offer has ended.',
      seller: 'Daiwa reel. Sold to another buyer.',
      threadLine: 'It sold to another buyer, so this offer has ended.',
    });
    expect(listingOfferOutcomeText('Daiwa reel', 'unavailable')).toEqual({
      buyer: 'Daiwa reel. No longer listed, so this offer has ended.',
      seller: 'Daiwa reel. No longer listed, so this offer has ended.',
      threadLine: 'No longer listed, so this offer has ended.',
    });
  });

  it('says "back at its asking price" only when the listing is still for sale', () => {
    expect(lapsedCheckoutOutcome('available')).toEqual({
      threadLine:
        'The checkout window for this offer closed. The listing is back at its asking price.',
      notifyLapse: true,
    });
  });

  it('closes a lapsed checkout on a listing marked sold by hand with the marked-sold line', () => {
    expect(lapsedCheckoutOutcome('sold', 'marked_sold')).toEqual({
      threadLine: 'The seller marked this item sold.',
      notifyLapse: false,
    });
  });

  it('closes a lapsed checkout on a sold or delisted listing with the settled wording, unnotified', () => {
    // settleListingOffersServer already told both parties when the listing left the market.
    expect(lapsedCheckoutOutcome('sold')).toEqual({
      threadLine: 'It sold to another buyer, so this offer has ended.',
      notifyLapse: false,
    });
    expect(lapsedCheckoutOutcome('unavailable')).toEqual({
      threadLine: 'No longer listed, so this offer has ended.',
      notifyLapse: false,
    });
  });

  it('gives the resolution card the same headline as the settled notification', () => {
    const accepted = offer({ status: 'accepted', expires_at: later(2) });
    expect(acceptedOfferResolution(accepted, BUYER, 'unavailable', NOW)?.title).toBe(
      'No longer listed',
    );
  });
});

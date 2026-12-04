/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import MessageThread from '../index';
import type { MessageWithSender } from '../index';
import type { Offer } from '@/features/messaging/types/offer';

const SELLER_ID = 'seller-1';
const BUYER_ID = 'buyer-1';
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

function makeOfferMessage(
  overrides: Partial<{ id: string; status: string; senderId: string; offerId: string }>,
): MessageWithSender {
  return {
    id: overrides.id ?? 'msg-1',
    thread_id: 'thread-1',
    sender_id: overrides.senderId ?? BUYER_ID,
    type: 'offer_node',
    content: null,
    metadata: {
      offer_id: overrides.offerId ?? 'offer-1',
      amount_cents: 5000,
      original_price_cents: 10000,
      status: overrides.status ?? 'pending',
      expires_at: inHours(24),
    },
    is_filtered: false,
    original_content: null,
    edited_at: null,
    created_at: new Date().toISOString(),
    sender: {
      id: overrides.senderId ?? BUYER_ID,
      first_name: 'Test',
      last_name: 'Buyer',
      avatar_url: null,
    },
  };
}

function makeOffer(overrides: Partial<Offer> = {}): Offer {
  return {
    id: 'offer-1',
    thread_id: 'thread-1',
    listing_id: 'listing-1',
    buyer_id: BUYER_ID,
    seller_id: SELLER_ID,
    offered_by: BUYER_ID,
    amount_cents: 5000,
    consumed_at: null,
    consumed_order_id: null,
    ended_at: null,
    ended_reason: null,
    status: 'pending',
    expires_at: inHours(24),
    parent_offer_id: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

const handlers = () => ({
  onAcceptOffer: vi.fn(),
  onCounterOffer: vi.fn(),
  onDeclineOffer: vi.fn(),
  onCheckoutOffer: vi.fn(),
});

beforeEach(() => {
  cleanup();
});

describe('MessageThread — who can answer an offer (audit SB-B3)', () => {
  it('the seller can answer the buyer’s offer', () => {
    render(
      <MessageThread
        messages={[makeOfferMessage({})]}
        currentUserId={SELLER_ID}
        offers={[makeOffer()]}
        {...handlers()}
      />,
    );
    expect(screen.getByRole('button', { name: /accept/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /counter/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /decline offer/i })).toBeInTheDocument();
  });

  it('the buyer can answer the seller’s counter-offer', () => {
    const counter = makeOffer({ id: 'offer-2', offered_by: SELLER_ID, parent_offer_id: 'offer-1' });
    render(
      <MessageThread
        messages={[makeOfferMessage({ id: 'm2', offerId: 'offer-2', senderId: SELLER_ID })]}
        currentUserId={BUYER_ID}
        offers={[counter]}
        {...handlers()}
      />,
    );
    expect(screen.getByText('Counter-offer')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /accept/i })).toBeInTheDocument();
  });

  it('whoever made the offer sees no actions, only that it is waiting', () => {
    render(
      <MessageThread
        messages={[makeOfferMessage({})]}
        currentUserId={BUYER_ID}
        offers={[makeOffer()]}
        {...handlers()}
      />,
    );
    expect(screen.queryByRole('button', { name: /accept/i })).not.toBeInTheDocument();
    expect(screen.getByText(/waiting/i)).toBeInTheDocument();
  });
});

describe('MessageThread — status comes from the offer row (audit SB-S15)', () => {
  it('a countered offer reads Countered and shows no live expiry, though its message says pending', () => {
    render(
      <MessageThread
        messages={[makeOfferMessage({ status: 'pending' })]}
        currentUserId={SELLER_ID}
        offers={[makeOffer({ status: 'countered' })]}
        {...handlers()}
      />,
    );
    expect(screen.getByText('Countered')).toBeInTheDocument();
    expect(screen.queryByText(/expires in/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /accept/i })).not.toBeInTheDocument();
  });

  it('an accepted offer offers the buyer checkout at the agreed price', () => {
    const onCheckoutOffer = vi.fn();
    render(
      <MessageThread
        messages={[makeOfferMessage({})]}
        currentUserId={BUYER_ID}
        offers={[makeOffer({ status: 'accepted', expires_at: inHours(3) })]}
        {...handlers()}
        onCheckoutOffer={onCheckoutOffer}
      />,
    );
    screen.getByRole('button', { name: /check out at \$50\.00/i }).click();
    expect(onCheckoutOffer).toHaveBeenCalledWith('offer-1');
  });

  it('without a row (an old message) the bubble shows its snapshot and no actions', () => {
    render(
      <MessageThread
        messages={[makeOfferMessage({ status: 'declined' })]}
        currentUserId={SELLER_ID}
        offers={[]}
        {...handlers()}
      />,
    );
    expect(screen.getByText('Declined')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /accept/i })).not.toBeInTheDocument();
  });
});

describe('MessageThread — safety filter note (audit SB-S13)', () => {
  const filtered: MessageWithSender = {
    ...makeOfferMessage({}),
    id: 'text-1',
    type: 'text',
    content: 'Text me at [removed]',
    metadata: { redacted: ['phone'] },
    is_filtered: true,
  };

  it('tells the sender what was removed and why', () => {
    render(<MessageThread messages={[filtered]} currentUserId={BUYER_ID} />);
    expect(screen.getByText(/we removed a phone number/i)).toBeInTheDocument();
  });

  it('says nothing to the recipient', () => {
    render(<MessageThread messages={[filtered]} currentUserId={SELLER_ID} />);
    expect(screen.queryByText(/we removed/i)).not.toBeInTheDocument();
  });
});

describe('MessageThread — an accepted offer that can no longer be used', () => {
  const accepted = (o: Partial<Offer> = {}) =>
    makeOffer({ status: 'accepted', expires_at: inHours(3), ...o });
  const renderAs = (viewer: string, offer: Offer, availability?: 'sold' | 'unavailable') =>
    render(
      <MessageThread
        messages={[makeOfferMessage({ status: 'accepted' })]}
        currentUserId={viewer}
        offers={[offer]}
        listingAvailability={availability}
        {...handlers()}
      />,
    );

  it('after the buyer paid, reads "Bought at" for the buyer with a link to the order', () => {
    renderAs(BUYER_ID, accepted({ consumed_at: inHours(0), consumed_order_id: 'order-1' }), 'sold');
    expect(screen.getByText('Bought at $50')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View your order' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /check out/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/price held/i)).not.toBeInTheDocument();
  });

  it('after the buyer paid, reads "Sold at" for the seller with a link to the sale', () => {
    renderAs(
      SELLER_ID,
      accepted({ consumed_at: inHours(0), consumed_order_id: 'order-1' }),
      'sold',
    );
    expect(screen.getByText('Sold at $50')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View the sale' })).toBeInTheDocument();
  });

  it('when the item sold to someone else, both sides are told and the checkout is gone', () => {
    renderAs(BUYER_ID, accepted(), 'sold');
    expect(screen.getByText('Sold to another buyer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /check out/i })).not.toBeInTheDocument();
    cleanup();
    renderAs(SELLER_ID, accepted(), 'sold');
    expect(screen.getByText('Sold to another buyer')).toBeInTheDocument();
  });

  it('when the listing was taken down, both sides are told and the checkout is gone', () => {
    renderAs(BUYER_ID, accepted(), 'unavailable');
    expect(screen.getByText('No longer listed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /check out/i })).not.toBeInTheDocument();
    cleanup();
    renderAs(SELLER_ID, accepted(), 'unavailable');
    expect(screen.getByText('No longer listed')).toBeInTheDocument();
  });
});

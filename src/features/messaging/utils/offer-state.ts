import type { Offer, OfferStatus } from '@/features/messaging/types/offer';
import { formatPrice } from '@/features/shared/utils/format';
import { notificationLinks } from '@/features/notifications/utils/notification-links';

type OfferLike = Pick<
  Offer,
  'buyer_id' | 'seller_id' | 'offered_by' | 'status' | 'expires_at' | 'created_at'
> &
  Partial<Pick<Offer, 'consumed_at' | 'ended_reason'>>;

/** A sold listing's outcome for this offer: marked sold by hand (`ended_reason`), or a real sale. */
function soldOutcome(endedReason: string | null | undefined): 'sold' | 'marked_sold' {
  return endedReason === 'marked_sold' ? 'marked_sold' : 'sold';
}

/**
 * Whether the offer's item can still be bought. Accepting an offer does not hold the item, so
 * another buyer can purchase it (or the seller can take it down) while the price is held.
 * A listing the viewer cannot read at all (RLS hides a delisted one from the buyer) is unavailable.
 */
export type ListingAvailability = 'available' | 'sold' | 'unavailable';

export function listingAvailability(
  listing: { status?: string | null; deleted_at?: string | null } | null | undefined,
): ListingAvailability {
  if (!listing || listing.deleted_at) return 'unavailable';
  if (listing.status === 'active' || listing.status === 'reserved') return 'available';
  if (listing.status === 'sold') return 'sold';
  return 'unavailable';
}

/** How a listing left the market while an offer on it was open. */
/**
 * `marked_sold`: the seller marked it sold by hand, so the app cannot know who bought it (the
 * offer's own buyer, perhaps): the wording says only that.
 */
export type ListingOfferOutcome = 'sold' | 'marked_sold' | 'unavailable';

/**
 * The one wording for an offer that ended because its listing sold or was taken down: the
 * resolution card in the thread (`acceptedOfferResolution`), the notifications
 * `settleListingOffersServer` rewrites, and the line the offer-expiry cron posts.
 */
const OUTCOME = {
  sold: {
    headline: 'Sold to another buyer',
    ended: 'It sold to another buyer, so this offer has ended.',
    seller: 'Sold to another buyer.',
  },
  marked_sold: {
    headline: 'Marked sold',
    ended: 'The seller marked this item sold.',
    seller: 'Marked sold, so this offer has ended.',
  },
  unavailable: {
    headline: 'No longer listed',
    ended: 'No longer listed, so this offer has ended.',
    seller: 'No longer listed, so this offer has ended.',
  },
} as const satisfies Record<
  ListingOfferOutcome,
  { headline: string; ended: string; seller: string }
>;

/** Notification bodies (buyer, seller) and the thread line for an offer its listing ended. */
export function listingOfferOutcomeText(title: string, outcome: ListingOfferOutcome) {
  const text = OUTCOME[outcome];
  return {
    buyer: `${title}. ${text.ended}`,
    seller: `${title}. ${text.seller}`,
    threadLine: text.ended,
  };
}

/**
 * What the offer-expiry cron says when an accepted offer's checkout window closes. Only a listing
 * still for sale is "back at its asking price" (and the buyer is told the price ran out). A sold or
 * delisted one was already settled when it left the market: the thread gets the same outcome line
 * as everywhere else, and nobody is notified twice.
 */
export function lapsedCheckoutOutcome(
  availability: ListingAvailability,
  /** The offer's `ended_reason`: `marked_sold` when the seller marked the listing sold by hand. */
  endedReason?: string | null,
): {
  threadLine: string;
  notifyLapse: boolean;
} {
  if (availability === 'available') {
    return {
      threadLine:
        'The checkout window for this offer closed. The listing is back at its asking price.',
      notifyLapse: true,
    };
  }
  const outcome = availability === 'sold' ? soldOutcome(endedReason) : availability;
  return { threadLine: OUTCOME[outcome].ended, notifyLapse: false };
}

/** `buyer_id` and `seller_id` always name the real buyer and seller; an offer goes to whoever did not make it. */
export function offerAddressee(offer: Pick<Offer, 'buyer_id' | 'seller_id' | 'offered_by'>) {
  return offer.offered_by === offer.buyer_id ? offer.seller_id : offer.buyer_id;
}

/** The row's status, except that a pending offer past its expiry is already expired to the reader. */
export function effectiveOfferStatus(
  offer: Pick<Offer, 'status' | 'expires_at'>,
  now: Date = new Date(),
): OfferStatus {
  if (offer.status === 'pending' && new Date(offer.expires_at).getTime() <= now.getTime()) {
    return 'expired';
  }
  return offer.status;
}

/**
 * What the given member can do with an offer:
 * - `respond`: it is pending and addressed to them (accept, counter, decline)
 * - `waiting`: it is pending and they made it
 * - `checkout`: it was accepted, they are the buyer, and the checkout window is open
 * - `awaiting_payment`: it was accepted and they are the seller
 * - `none`: nothing left to do
 */
export type OfferRole = 'respond' | 'waiting' | 'checkout' | 'awaiting_payment' | 'none';

export function offerRoleFor(
  offer: OfferLike,
  userId: string,
  now: Date = new Date(),
  availability: ListingAvailability = 'available',
): OfferRole {
  const inDate = new Date(offer.expires_at).getTime() > now.getTime();
  if (offer.status === 'pending' && inDate) {
    return offerAddressee(offer) === userId ? 'respond' : 'waiting';
  }
  // Used by an order, or the item is gone: there is nothing left to check out.
  if (offer.status === 'accepted' && (offer.consumed_at || availability !== 'available')) {
    return 'none';
  }
  if (offer.status === 'accepted' && inDate) {
    if (userId === offer.buyer_id) return 'checkout';
    if (userId === offer.seller_id) return 'awaiting_payment';
  }
  return 'none';
}

/**
 * The offer a thread is about right now: the newest pending or accepted one still in date, or,
 * when nothing is live, the newest offer, so its outcome still shows in the header.
 */
export function pickLiveOffer<T extends OfferLike>(
  offers: readonly T[],
  now: Date = new Date(),
): T | undefined {
  const newestFirst = [...offers].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  const live = newestFirst.find(
    (o) =>
      (o.status === 'pending' || (o.status === 'accepted' && !o.consumed_at)) &&
      new Date(o.expires_at).getTime() > now.getTime(),
  );
  return live ?? newestFirst[0];
}

/**
 * How an accepted offer ended, when it has, in words for the viewer. Null while the offer is
 * still a live checkout (or was never accepted).
 *
 * - `bought` / `sold`: an order used it; links to the buyer's order or the seller's sale
 * - `sold_elsewhere`: the item sold to someone else during the checkout window
 * - `unavailable`: the listing was taken down
 * - `checkout_expired`: the window closed; the buyer may offer again while the item is for sale
 */
export type AcceptedOfferResolution = {
  kind: 'bought' | 'sold' | 'sold_elsewhere' | 'unavailable' | 'checkout_expired';
  title: string;
  detail?: string;
  link?: { href: string; label: string };
  canOfferAgain?: boolean;
};

export function acceptedOfferResolution(
  offer: OfferLike & Pick<Offer, 'amount_cents'> & Partial<Pick<Offer, 'consumed_order_id'>>,
  viewerId: string,
  availability: ListingAvailability,
  now: Date = new Date(),
): AcceptedOfferResolution | null {
  if (offer.status !== 'accepted') return null;
  const isBuyer = viewerId === offer.buyer_id;
  const amount = formatPrice(offer.amount_cents);

  if (offer.consumed_at) {
    const orderId = offer.consumed_order_id;
    return isBuyer
      ? {
          kind: 'bought',
          title: `Bought at ${amount}`,
          ...(orderId
            ? { link: { href: notificationLinks.buyerOrder(orderId), label: 'View your order' } }
            : {}),
        }
      : {
          kind: 'sold',
          title: `Sold at ${amount}`,
          ...(orderId
            ? { link: { href: notificationLinks.sellerOrder(orderId), label: 'View the sale' } }
            : {}),
        };
  }
  if (availability === 'sold' && soldOutcome(offer.ended_reason) === 'marked_sold') {
    // Marked sold by hand: the app cannot know who bought it, so it says only that.
    return {
      kind: 'sold_elsewhere',
      title: OUTCOME.marked_sold.headline,
      detail: OUTCOME.marked_sold.ended,
    };
  }
  if (availability === 'sold') {
    return {
      kind: 'sold_elsewhere',
      title: OUTCOME.sold.headline,
      detail: isBuyer
        ? 'It sold before you checked out, so this price can no longer be used.'
        : 'It sold to someone else before this buyer checked out.',
    };
  }
  if (availability === 'unavailable') {
    return {
      kind: 'unavailable',
      title: OUTCOME.unavailable.headline,
      detail: 'The listing was taken down, so this price can no longer be used.',
    };
  }
  if (new Date(offer.expires_at).getTime() <= now.getTime()) {
    return {
      kind: 'checkout_expired',
      title: 'Offer expired',
      detail: isBuyer
        ? 'The checkout window closed before you checked out.'
        : 'The buyer did not check out in time.',
      canOfferAgain: isBuyer,
    };
  }
  return null;
}

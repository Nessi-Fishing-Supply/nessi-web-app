import type { Offer, OfferStatus } from '@/features/messaging/types/offer';

type OfferLike = Pick<
  Offer,
  'buyer_id' | 'seller_id' | 'offered_by' | 'status' | 'expires_at' | 'created_at'
>;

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

export function offerRoleFor(offer: OfferLike, userId: string, now: Date = new Date()): OfferRole {
  const inDate = new Date(offer.expires_at).getTime() > now.getTime();
  if (offer.status === 'pending' && inDate) {
    return offerAddressee(offer) === userId ? 'respond' : 'waiting';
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
      (o.status === 'pending' || o.status === 'accepted') &&
      new Date(o.expires_at).getTime() > now.getTime(),
  );
  return live ?? newestFirst[0];
}

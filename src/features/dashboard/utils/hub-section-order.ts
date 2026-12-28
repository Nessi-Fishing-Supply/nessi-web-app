import { offerRoleFor } from '@/features/messaging/utils/offer-state';
import type { Offer } from '@/features/messaging/types/offer';
import { describeBuyerOrder, toBuyerOrderInput } from '@/features/orders/utils/buyer-order-status';

type OfferLike = Pick<
  Offer,
  'buyer_id' | 'seller_id' | 'offered_by' | 'status' | 'expires_at' | 'created_at'
>;

export interface HubSectionOrderInput {
  userId: string;
  /** The member has listed gear (`members.is_seller`). */
  isSeller: boolean;
  sellerOrders: { status: string; fulfillment_method?: string | null }[];
  buyerOrders: Parameters<typeof toBuyerOrderInput>[0][];
  /** The member's live offers, either side. */
  offers: OfferLike[];
  now?: Date;
}

export interface HubSectionOrder {
  first: 'selling' | 'buying';
  /** Things waiting on the member as a seller: orders to ship or hand over, offers to answer. */
  selling: number;
  /** Things waiting on them as a buyer: orders to confirm, counters to answer, offers to pay. */
  buying: number;
}

/**
 * Which half of the account hub comes first: the one with more waiting on the member. A tie goes
 * to selling for a member with listings, and to buying for a member who has never sold.
 */
export function hubSectionOrder({
  userId,
  isSeller,
  sellerOrders,
  buyerOrders,
  offers,
  now = new Date(),
}: HubSectionOrderInput): HubSectionOrder {
  let selling = sellerOrders.filter((o) => o.status === 'paid').length;
  let buying = buyerOrders.filter(
    (o) => describeBuyerOrder(toBuyerOrderInput(o), now).tone === 'action',
  ).length;

  for (const offer of offers) {
    const role = offerRoleFor(offer, userId, now);
    if (offer.seller_id === userId && role === 'respond') selling += 1;
    else if (offer.buyer_id === userId && (role === 'respond' || role === 'checkout')) buying += 1;
  }

  const first =
    selling > buying ? 'selling' : buying > selling ? 'buying' : isSeller ? 'selling' : 'buying';
  return { first, selling, buying };
}

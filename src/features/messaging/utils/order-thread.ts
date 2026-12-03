/**
 * Who a conversation about an order is between, decided from the order alone. The shop is the
 * seller of record for a shop sale (`orders.shop_id`), so the buyer talks to the shop — the same
 * thread as "Message" on the shop page — and never to the member who happened to list the item.
 * Shop staff answer as the shop. A party who deleted their account cannot be messaged.
 */

type OrderParties = {
  buyer_id: string | null;
  seller_id: string | null;
  shop_id: string | null;
  listing_id: string;
};

export type OrderThreadPlan =
  | {
      ok: true;
      participantIds: [string, string];
      roles: ['initiator', 'recipient'];
      contextTypes: ['member' | 'shop', 'member' | 'shop'];
      contextIds: [string, string];
      shopId?: string;
      listingId: string;
    }
  | { ok: false; reason: 'gone' | 'forbidden' };

export function orderThreadPlan(
  order: OrderParties,
  callerId: string,
  /** `shopOwnerId`: the shop's owner, for a shop sale. `canActForSeller`: the caller may handle the sale. */
  { shopOwnerId, canActForSeller }: { shopOwnerId: string | null; canActForSeller: boolean },
): OrderThreadPlan {
  const listingId = order.listing_id;

  if (order.buyer_id === callerId) {
    if (order.shop_id) {
      if (!shopOwnerId) return { ok: false, reason: 'gone' };
      return {
        ok: true,
        participantIds: [callerId, shopOwnerId],
        roles: ['initiator', 'recipient'],
        contextTypes: ['member', 'shop'],
        contextIds: [callerId, order.shop_id],
        shopId: order.shop_id,
        listingId,
      };
    }
    if (!order.seller_id) return { ok: false, reason: 'gone' };
    return {
      ok: true,
      participantIds: [callerId, order.seller_id],
      roles: ['initiator', 'recipient'],
      contextTypes: ['member', 'member'],
      contextIds: [callerId, order.seller_id],
      listingId,
    };
  }

  if (!canActForSeller) return { ok: false, reason: 'forbidden' };
  if (!order.buyer_id) return { ok: false, reason: 'gone' };
  if (order.shop_id) {
    return {
      ok: true,
      participantIds: [callerId, order.buyer_id],
      roles: ['initiator', 'recipient'],
      contextTypes: ['shop', 'member'],
      contextIds: [order.shop_id, order.buyer_id],
      shopId: order.shop_id,
      listingId,
    };
  }
  return {
    ok: true,
    participantIds: [callerId, order.buyer_id],
    roles: ['initiator', 'recipient'],
    contextTypes: ['member', 'member'],
    contextIds: [callerId, order.buyer_id],
    listingId,
  };
}

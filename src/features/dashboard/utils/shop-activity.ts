import type { Notification } from '@/features/notifications/types/notification';

/**
 * The hub's Activity tile acting as a shop: only notifications about the shop's own orders and
 * listings. Notifications belong to a member (they carry no shop), so the member's purchases,
 * offers they made, direct messages and invites would otherwise show under the shop's name.
 *
 * `orderIds` / `listingIds` are the shop's, from the hub's context-keyed queries; a role that
 * cannot read them sees an empty tile rather than the member's own activity.
 */
export function shopActivity(
  notifications: readonly Notification[],
  shop: { orderIds: readonly string[]; listingIds: readonly string[] },
): Notification[] {
  const orders = new Set(shop.orderIds);
  const listings = new Set(shop.listingIds);
  return notifications.filter((notification) => {
    const data = (notification.data ?? {}) as { order_id?: unknown; listing_id?: unknown };
    if (typeof data.order_id === 'string') return orders.has(data.order_id);
    return typeof data.listing_id === 'string' && listings.has(data.listing_id);
  });
}

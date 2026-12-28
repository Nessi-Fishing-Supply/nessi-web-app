import type { NotificationType } from '@/features/notifications/types/notification';

/**
 * Where a notification takes its reader. Every dispatch builds its `link` here, so the targets
 * live in one place and `NOTIFICATION_LINK_EXAMPLES` can prove each one resolves to a real page.
 */
export const notificationLinks = {
  /** A conversation, for message and offer notifications. */
  thread: (threadId: string) => `/dashboard/messages/${threadId}`,
  /** The buyer's order list with one order open. */
  buyerOrder: (orderId: string) => `/dashboard/orders?orderId=${encodeURIComponent(orderId)}`,
  /** The seller's sales list with one order open, on the tab that holds it. */
  sellerOrder: (orderId: string) => `/dashboard/sales?orderId=${encodeURIComponent(orderId)}`,
  /** A listing page, for a price drop on a saved item. */
  listing: (listingId: string) => `/listing/${listingId}`,
  /** The reviews section of the profile a review was left on. */
  profileReviews: (subject: { type: 'shop' | 'member'; slug: string }) =>
    `/${subject.type}/${subject.slug}#reviews`,
  /** A shop invitation's accept page. */
  shopInvite: (token: string) => `/invite/${token}`,
  /** A shop ownership transfer's accept page. */
  shopTransfer: (token: string) => `/shop/transfer/${token}`,
};

const SAMPLE = '00000000-0000-4000-8000-000000000000';

/** One example link per type, built the way its dispatch builds it. Typed so no type is missed. */
export const NOTIFICATION_LINK_EXAMPLES: Record<NotificationType, string> = {
  new_message: notificationLinks.thread(SAMPLE),
  offer_received: notificationLinks.thread(SAMPLE),
  offer_countered: notificationLinks.thread(SAMPLE),
  offer_accepted: notificationLinks.thread(SAMPLE),
  offer_declined: notificationLinks.thread(SAMPLE),
  offer_expired: notificationLinks.thread(SAMPLE),
  item_sold: notificationLinks.sellerOrder(SAMPLE),
  order_shipped: notificationLinks.buyerOrder(SAMPLE),
  order_picked_up: notificationLinks.buyerOrder(SAMPLE),
  order_delivered: notificationLinks.sellerOrder(SAMPLE),
  order_released: notificationLinks.buyerOrder(SAMPLE),
  order_problem_reported: notificationLinks.sellerOrder(SAMPLE),
  order_problem_received: notificationLinks.buyerOrder(SAMPLE),
  review_received: notificationLinks.profileReviews({ type: 'member', slug: 'sample' }),
  price_drop: notificationLinks.listing(SAMPLE),
  shop_invite: notificationLinks.shopInvite(SAMPLE),
  shop_ownership_transfer: notificationLinks.shopTransfer(SAMPLE),
};

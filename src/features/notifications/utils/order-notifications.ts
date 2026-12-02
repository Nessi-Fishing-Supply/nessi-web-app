import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';

/**
 * An order's escrow was released — by the buyer accepting it or by the auto-release cron. The
 * buyer hears the order is complete; the seller hears the money is on its way. Fire-and-forget.
 */
export function notifyOrderReleased(params: {
  orderId: string;
  buyerId: string | null;
  /** The seller side: the member, or a shop's Orders staff (`orderSellerRecipients`). */
  sellerIds: string[];
  listingTitle: string;
}): void {
  if (params.buyerId) {
    dispatchNotification({
      userId: params.buyerId,
      type: 'order_released',
      title: 'Order complete',
      body: `${params.listingTitle}: the seller has been paid. You can leave a review.`,
      data: { order_id: params.orderId },
      link: notificationLinks.buyerOrder(params.orderId),
    });
  }
  for (const userId of params.sellerIds) {
    dispatchNotification({
      userId,
      type: 'order_released',
      title: 'Payment released',
      body: `${params.listingTitle}: released from the hold. Sales shows when it’s paid out.`,
      data: { order_id: params.orderId },
      link: notificationLinks.sellerOrder(params.orderId),
    });
  }
}

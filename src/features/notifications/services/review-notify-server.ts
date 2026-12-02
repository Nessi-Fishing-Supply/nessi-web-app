import { createAdminClient } from '@/libs/supabase/admin';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';

/**
 * Tell the seller a buyer reviewed an order, linking to the reviews on the profile it landed on
 * (their shop's or their own). Server-only; never throws.
 */
export async function notifyReviewReceived(orderId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const [{ data: review }, { data: order }] = await Promise.all([
      admin
        .from('reviews')
        .select('subject_type, subject_id, rating, listing_title')
        .eq('order_id', orderId)
        .maybeSingle(),
      admin.from('orders').select('seller_id').eq('id', orderId).maybeSingle(),
    ]);
    if (!review || !order) return;

    const isShop = review.subject_type === 'shop';
    const { data: subject } = await admin
      .from(isShop ? 'shops' : 'members')
      .select('slug')
      .eq('id', review.subject_id)
      .maybeSingle();
    const slug = (subject as { slug: string | null } | null)?.slug;

    dispatchNotification({
      userId: order.seller_id,
      type: 'review_received',
      title: `New ${review.rating}-star review`,
      body: review.listing_title,
      data: { order_id: orderId },
      link: slug
        ? notificationLinks.profileReviews({ type: isShop ? 'shop' : 'member', slug })
        : notificationLinks.sellerOrder(orderId),
    });
  } catch (err) {
    console.error('[notifyReviewReceived] failed:', err);
  }
}

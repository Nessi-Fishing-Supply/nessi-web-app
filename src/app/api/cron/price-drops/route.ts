import { NextResponse } from 'next/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { sendMemberEmail } from '@/features/notifications/services/member-email-server';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';
import { formatPriceExact } from '@/features/shared/utils/format';
import { priceDrop } from '@/features/email/templates/price-drop';

// Process price drop notifications and email watchers about reduced prices
export async function GET(request: Request) {
  const authHeader = request.headers.get('Authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();

  const { data: notifications, error: notifError } = await admin
    .from('price_drop_notifications')
    .select('id, listing_id, old_price_cents, new_price_cents, listings(title)')
    .eq('processed', false)
    .order('created_at', { ascending: true })
    .limit(100);

  if (notifError) {
    return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
  }

  let processed = 0;
  let emailsSent = 0;

  for (const notification of notifications ?? []) {
    const listing = notification.listings as { title: string } | null;
    const listingTitle = listing?.title ?? 'Listing';

    const { data: watchers, error: watchersError } = await admin
      .from('watchers')
      .select('id, user_id, last_notified_price_cents')
      .eq('listing_id', notification.listing_id)
      .or(
        `last_notified_price_cents.is.null,last_notified_price_cents.gt.${notification.new_price_cents}`,
      );

    if (watchersError) {
      continue;
    }

    for (const watcher of watchers ?? []) {
      try {
        dispatchNotification({
          userId: watcher.user_id,
          type: 'price_drop',
          title: `Price drop: ${formatPriceExact(notification.new_price_cents)}`,
          body: `${listingTitle} was ${formatPriceExact(notification.old_price_cents)}.`,
          data: { listing_id: notification.listing_id },
          link: notificationLinks.listing(notification.listing_id),
        });

        const { subject, html } = priceDrop({
          listingTitle,
          oldPriceCents: notification.old_price_cents,
          newPriceCents: notification.new_price_cents,
          listingId: notification.listing_id,
        });

        // Gated by the member's "Listing activity" email switch.
        if (
          await sendMemberEmail({
            memberId: watcher.user_id,
            category: 'listing_activity',
            subject,
            html,
          })
        ) {
          emailsSent++;
        }

        await admin
          .from('watchers')
          .update({ last_notified_price_cents: notification.new_price_cents })
          .eq('id', watcher.id);
      } catch {
        // One failure should not block other watchers
      }
    }

    await admin
      .from('price_drop_notifications')
      .update({ processed: true })
      .eq('id', notification.id);

    processed++;
  }

  return NextResponse.json({ processed, emails_sent: emailsSent });
}

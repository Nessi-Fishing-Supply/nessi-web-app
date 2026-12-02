import { NextResponse } from 'next/server';
import { createAdminClient } from '@/libs/supabase/admin';
import {
  getOrdersForAutoReleaseServer,
  getOrdersWithStaleReleaseClaimServer,
} from '@/features/orders/services/order-server';
import { releaseOrderEscrow } from '@/features/orders/services/release-escrow';
import {
  createEscrowReleaseStore,
  stripeSellerTransfer,
} from '@/features/orders/services/release-escrow-store';
import { RELEASABLE_STATUSES } from '@/features/orders/utils/lifecycle';
import type { OrderWithListing } from '@/features/orders/types/order';
import { sendMemberEmail } from '@/features/notifications/services/member-email-server';
import { orderSellerRecipients } from '@/features/orders/services/order-recipients-server';
import { notifyOrderReleased } from '@/features/notifications/utils/order-notifications';
import { orderReleased } from '@/features/email/templates/order-released';

/** The update for a release nobody accepted: the window ran out (or a crashed release resumes). */
function autoReleaseUpdate(order: { delivered_at: string | null }) {
  const now = new Date().toISOString();
  return {
    status: 'released',
    escrow_status: 'released',
    released_at: now,
    ...(order.delivered_at ? {} : { delivered_at: now }),
  };
}

// Auto-release escrow funds for orders past the 3-day buyer verification window
export async function GET(request: Request) {
  const authHeader = request.headers.get('Authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  const store = createEscrowReleaseStore(admin);

  // Due orders, plus any release that crashed between its transfer and its update. The claim in
  // releaseOrderEscrow makes this safe to run alongside a buyer's accept or another cron run.
  const [due, stale] = await Promise.all([
    getOrdersForAutoReleaseServer(admin),
    getOrdersWithStaleReleaseClaimServer(admin),
  ]);
  const seen = new Set<string>();
  const orders: { order: OrderWithListing; resume: boolean }[] = [];
  for (const order of due) {
    seen.add(order.id);
    orders.push({ order, resume: false });
  }
  for (const order of stale) {
    if (!seen.has(order.id)) orders.push({ order, resume: true });
  }

  let processed = 0;

  for (const { order, resume } of orders) {
    try {
      const result = await releaseOrderEscrow({
        order: { ...order, seller_stripe_account_id: null },
        // A resumed release was claimed from whatever status the buyer accepted in.
        fromStatuses: resume ? [order.status] : RELEASABLE_STATUSES,
        update: autoReleaseUpdate(order),
        store,
        transfer: stripeSellerTransfer,
        retryStaleClaim: resume,
      });

      if (result.outcome === 'no_seller_account') {
        console.error(
          `Auto-release: ${order.shop_id ? `shop ${order.shop_id}` : `seller ${order.seller_id}`} has no Stripe account, order ${order.id}`,
        );
        continue;
      }
      if (result.outcome === 'transfer_failed') {
        console.error(`Auto-release: transfer failed for order ${order.id}:`, result.error);
        continue;
      }
      if (result.outcome !== 'released') continue;

      const sellerIds = await orderSellerRecipients(order);
      notifyOrderReleased({
        orderId: order.id,
        buyerId: order.buyer_id,
        sellerIds,
        listingTitle: order.listing?.title ?? 'your item',
      });

      try {
        const { subject, html } = orderReleased({
          sellerFirstName: order.seller?.first_name ?? 'there',
          listingTitle: order.listing?.title ?? 'your item',
          amountCents: result.amountCents,
        });
        for (const memberId of sellerIds) {
          await sendMemberEmail({ memberId, category: 'order_updates', subject, html });
        }
      } catch (emailError) {
        console.error(`Auto-release: failed to send email for order ${order.id}:`, emailError);
      }

      processed++;
    } catch (error) {
      console.error(`Auto-release: failed to process order ${order.id}:`, error);
    }
  }

  return NextResponse.json({ processed });
}

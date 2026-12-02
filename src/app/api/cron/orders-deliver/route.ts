import { NextResponse } from 'next/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { getOrdersForAutoDeliverServer } from '@/features/orders/services/order-server';
import { sendMemberEmail } from '@/features/notifications/services/member-email-server';
import { orderDelivered } from '@/features/email/templates/order-delivered';
import { VERIFICATION_WINDOW_DAYS, deliveredUpdate } from '@/features/orders/utils/lifecycle';

// Assume delivery of orders shipped (or awaiting pickup) for 30 days and notify buyers
export async function GET(request: Request) {
  const authHeader = request.headers.get('Authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  const orders = await getOrdersForAutoDeliverServer(admin);
  let processed = 0;

  for (const order of orders) {
    try {
      // Only a row still in the status it was read in (`shipped`, or `paid` for an untouched pickup
      // order): a buyer who said "it arrived" in the meantime keeps their window.
      const { data: advanced } = await admin
        .from('orders')
        .update(deliveredUpdate())
        .eq('id', order.id)
        .eq('status', order.status)
        .select('id');
      if (!advanced?.length) continue;

      try {
        const { subject, html } = orderDelivered({
          buyerFirstName: order.buyer?.first_name ?? 'there',
          listingTitle: order.listing?.title ?? 'your item',
          verificationDays: VERIFICATION_WINDOW_DAYS,
          orderId: order.id,
        });
        if (order.buyer_id) {
          await sendMemberEmail({
            memberId: order.buyer_id,
            category: 'order_updates',
            to: order.buyer_email,
            subject,
            html,
          });
        }
      } catch (emailError) {
        console.error(`Auto-deliver: failed to send email for order ${order.id}:`, emailError);
      }

      processed++;
    } catch (error) {
      console.error(`Auto-deliver: failed to process order ${order.id}:`, error);
    }
  }

  return NextResponse.json({ processed });
}

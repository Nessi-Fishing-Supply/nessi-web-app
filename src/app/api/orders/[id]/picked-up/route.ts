import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { canActAsOrderSeller } from '@/libs/shop-permissions';
import { getOrderByIdServer } from '@/features/orders/services/order-server';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';
import { sendMemberEmail } from '@/features/notifications/services/member-email-server';
import {
  VERIFICATION_WINDOW_DAYS,
  canSellerMarkPickedUp,
  deliveredUpdate,
} from '@/features/orders/utils/lifecycle';

const ORDER_SELECT = `
  *,
  listing:listings(title, cover_photo_url, cover_focal_x, cover_focal_y),
  buyer:members!orders_buyer_id_fkey(first_name, last_name, avatar_url),
  seller:members!orders_seller_id_fkey(first_name, last_name, avatar_url, stripe_account_id)
`;

// Seller confirms the buyer collected a local-pickup order, starting the buyer's 3-day check
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: AUTH_CACHE_HEADERS },
      );
    }

    const order = await getOrderByIdServer(id);
    if (!order) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404, headers: AUTH_CACHE_HEADERS },
      );
    }
    // The member who listed it, or shop staff whose role grants Orders (SS-S17).
    if (!(await canActAsOrderSeller(user.id, order))) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: AUTH_CACHE_HEADERS },
      );
    }
    if (!canSellerMarkPickedUp(order.status, order.fulfillment_method)) {
      return NextResponse.json(
        { error: 'Only a paid local-pickup order can be marked picked up' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    // Compare-and-set on `paid` with the escrow held and unclaimed: a buyer who accepted,
    // confirmed or reported a moment ago keeps their state.
    const { data: updated } = await createAdminClient()
      .from('orders')
      .update(deliveredUpdate())
      .eq('id', id)
      .eq('status', 'paid')
      .eq('fulfillment_method', 'pickup')
      .eq('escrow_status', 'held')
      .is('release_claimed_at', null)
      .select(ORDER_SELECT)
      .maybeSingle();

    if (!updated) {
      return NextResponse.json(
        { error: 'This order changed. Refresh it to see where it is.' },
        { status: 409, headers: AUTH_CACHE_HEADERS },
      );
    }

    if (order.buyer_id) {
      dispatchNotification({
        userId: order.buyer_id,
        type: 'order_picked_up',
        title: 'Marked as Picked Up',
        body: `${order.listing?.title ?? 'Your item'}: you have ${VERIFICATION_WINDOW_DAYS} days to report a problem.`,
        data: { order_id: order.id },
        link: notificationLinks.buyerOrder(order.id),
      });
    }

    // The buyer has 3 days to raise a problem, the same as after "it arrived".
    void (async () => {
      try {
        const { orderDelivered } = await import('@/features/email/templates/order-delivered');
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
        console.error('Couldn’t send picked-up email:', emailError);
      }
    })();

    const { stripe_payment_intent_id: _omitted, ...safeOrder } = updated as Record<string, unknown>;
    return NextResponse.json(safeOrder, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error marking order picked up:', error);
    return NextResponse.json(
      { error: 'Couldn’t mark order picked up' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

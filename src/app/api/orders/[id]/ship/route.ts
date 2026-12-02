import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { canActAsOrderSeller } from '@/libs/shop-permissions';
import { getOrderByIdServer, transitionOrderServer } from '@/features/orders/services/order-server';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';
import { sendMemberEmail } from '@/features/notifications/services/member-email-server';
import { checkTrackingNumber } from '@/features/orders/utils/tracking-number';

// Mark an order as shipped with tracking info
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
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

    if (order.fulfillment_method === 'pickup') {
      return NextResponse.json(
        { error: 'A local-pickup order is not shipped. Mark it picked up once the buyer has it.' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    if (order.status !== 'paid') {
      return NextResponse.json(
        { error: 'Order cannot be shipped in current status' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    const body = await req.json();
    const { trackingNumber, carrier } = body;

    if (!trackingNumber || typeof trackingNumber !== 'string' || !trackingNumber.trim()) {
      return NextResponse.json(
        { error: 'Tracking number is required' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    if (!carrier || typeof carrier !== 'string' || !carrier.trim()) {
      return NextResponse.json(
        { error: 'Carrier is required' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    const tracking = checkTrackingNumber(trackingNumber, carrier.trim());
    if (!tracking.ok) {
      return NextResponse.json(
        { error: tracking.message },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    // Compare-and-set: still paid, escrow still held. A report or dispute that froze the order
    // after the check above keeps it frozen.
    const updated = await transitionOrderServer(id, ['paid'], {
      status: 'shipped',
      tracking_number: trackingNumber.trim(),
      carrier: carrier.trim(),
      shipped_at: new Date().toISOString(),
    });

    if (!updated) {
      return NextResponse.json(
        { error: 'This order changed. Refresh it to see where it is.' },
        { status: 409, headers: AUTH_CACHE_HEADERS },
      );
    }

    const buyerEmail = order.buyer_email;
    const buyerFirstName = order.buyer?.first_name ?? 'there';
    const listingTitle = order.listing?.title ?? 'your item';

    if (order.buyer_id) {
      dispatchNotification({
        userId: order.buyer_id,
        type: 'order_shipped',
        title: 'Your order shipped',
        body: `${listingTitle} is on its way (${carrier.trim()}).`,
        data: { order_id: id },
        link: notificationLinks.buyerOrder(id),
      });
    }

    void (async () => {
      try {
        const { orderShipped } = await import('@/features/email/templates/order-shipped');
        const { subject, html } = orderShipped({
          buyerFirstName,
          listingTitle,
          trackingNumber: trackingNumber.trim(),
          carrier: carrier.trim(),
          orderId: id,
        });
        if (order.buyer_id) {
          await sendMemberEmail({
            memberId: order.buyer_id,
            category: 'order_updates',
            to: buyerEmail,
            subject,
            html,
          });
        }
      } catch (emailError) {
        console.error('Failed to send shipped email:', emailError);
      }
    })();

    const { stripe_payment_intent_id: _stripped, ...safeOrder } = updated;

    return NextResponse.json(safeOrder, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error shipping order:', error);
    return NextResponse.json(
      { error: 'Failed to ship order' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

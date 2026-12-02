import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { getOrderByIdServer, transitionOrderServer } from '@/features/orders/services/order-server';
import { canBuyerConfirmDelivery, deliveredUpdate } from '@/features/orders/utils/lifecycle';
import { orderSellerRecipients } from '@/features/orders/services/order-recipients-server';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';

// Buyer says the gear arrived, starting their 3-day window to check it over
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
    if (order.buyer_id !== user.id) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: AUTH_CACHE_HEADERS },
      );
    }
    if (!canBuyerConfirmDelivery(order.status, order.fulfillment_method)) {
      return NextResponse.json(
        { error: 'This order is not on its way to you right now' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    // Compare-and-set from the status the check above read, with the escrow still held.
    const updated = await transitionOrderServer(id, [order.status], deliveredUpdate());
    if (!updated) {
      return NextResponse.json(
        { error: 'This order changed. Refresh it to see where it is.' },
        { status: 409, headers: AUTH_CACHE_HEADERS },
      );
    }

    for (const userId of await orderSellerRecipients(order)) {
      dispatchNotification({
        userId,
        type: 'order_delivered',
        title: 'The buyer confirmed it arrived',
        body: `${order.listing?.title ?? 'Your item'}: payment releases when they accept, or after the 3-day check.`,
        data: { order_id: id },
        link: notificationLinks.sellerOrder(id),
      });
    }

    const { stripe_payment_intent_id: _omitted, ...safeOrder } = updated;
    return NextResponse.json(safeOrder, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error confirming delivery:', error);
    return NextResponse.json(
      { error: 'Failed to confirm delivery' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { getOrderByIdServer } from '@/features/orders/services/order-server';
import {
  VERIFICATION_WINDOW_DAYS,
  canSellerMarkPickedUp,
  deliveredUpdate,
} from '@/features/orders/utils/lifecycle';

const ORDER_SELECT = `
  *,
  listing:listings(title, cover_photo_url),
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
    if (order.seller_id !== user.id) {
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

    // Conditional on `paid`: a buyer who accepted or confirmed a moment ago keeps their state.
    const { data: updated } = await createAdminClient()
      .from('orders')
      .update(deliveredUpdate())
      .eq('id', id)
      .eq('status', 'paid')
      .select(ORDER_SELECT)
      .maybeSingle();

    if (!updated) {
      return NextResponse.json(
        { error: 'This order changed. Refresh it to see where it is.' },
        { status: 409, headers: AUTH_CACHE_HEADERS },
      );
    }

    // The buyer has 3 days to raise a problem, the same as after "it arrived".
    void (async () => {
      try {
        const { orderDelivered } = await import('@/features/email/templates/order-delivered');
        const { sendEmail } = await import('@/features/email/services/send-email');
        const { subject, html } = orderDelivered({
          buyerFirstName: order.buyer?.first_name ?? 'there',
          listingTitle: order.listing?.title ?? 'your item',
          verificationDays: VERIFICATION_WINDOW_DAYS,
          orderId: order.id,
        });
        await sendEmail({ to: order.buyer_email, subject, html });
      } catch (emailError) {
        console.error('Failed to send picked-up email:', emailError);
      }
    })();

    const { stripe_payment_intent_id: _omitted, ...safeOrder } = updated as Record<string, unknown>;
    return NextResponse.json(safeOrder, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error marking order picked up:', error);
    return NextResponse.json(
      { error: 'Failed to mark order picked up' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { getOrderByIdServer } from '@/features/orders/services/order-server';
import { releaseOrderEscrow } from '@/features/orders/services/release-escrow';
import { orderSellerRecipients } from '@/features/orders/services/order-recipients-server';
import { notifyOrderReleased } from '@/features/notifications/utils/order-notifications';
import { sendMemberEmail } from '@/features/notifications/services/member-email-server';
import {
  createEscrowReleaseStore,
  stripeSellerTransfer,
} from '@/features/orders/services/release-escrow-store';
import {
  acceptUpdate,
  buyerAcceptStatuses,
  canBuyerAccept,
} from '@/features/orders/utils/lifecycle';

// Buyer accepts delivery, releasing escrow funds to the seller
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

    if (order.buyer_id !== user.id) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: AUTH_CACHE_HEADERS },
      );
    }

    // From `shipped` too: a buyer whose gear arrived as described should not have to wait for
    // the 30-day auto-deliver before they can say so.
    if (!canBuyerAccept(order.status, order.fulfillment_method)) {
      return NextResponse.json(
        { error: 'Order cannot be accepted in current status' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    // Claim, transfer once (idempotency key per order), then mark released — see release-escrow.ts.
    const release = await releaseOrderEscrow({
      order: { ...order, seller_stripe_account_id: null },
      fromStatuses: buyerAcceptStatuses(order.fulfillment_method),
      update: acceptUpdate(order),
      store: createEscrowReleaseStore(),
      transfer: stripeSellerTransfer,
    });

    if (release.outcome === 'no_seller_account') {
      return NextResponse.json(
        { error: 'Seller Stripe account not configured' },
        { status: 500, headers: AUTH_CACHE_HEADERS },
      );
    }
    if (release.outcome === 'not_claimable') {
      return NextResponse.json(
        { error: 'This payment is already being released, or the order changed. Refresh it.' },
        { status: 409, headers: AUTH_CACHE_HEADERS },
      );
    }
    if (release.outcome === 'transfer_failed') {
      console.error(`Accept: transfer failed for order ${id}:`, release.error);
      return NextResponse.json(
        { error: 'We could not release the payment just now. Please try again.' },
        { status: 502, headers: AUTH_CACHE_HEADERS },
      );
    }
    if (release.outcome === 'transferred_not_recorded') {
      return NextResponse.json(
        { error: 'Failed to update order' },
        { status: 500, headers: AUTH_CACHE_HEADERS },
      );
    }

    const transferAmount = release.amountCents;
    const updated = await getOrderByIdServer(id);

    if (!updated) {
      return NextResponse.json(
        { error: 'Failed to update order' },
        { status: 500, headers: AUTH_CACHE_HEADERS },
      );
    }

    const sellerIds = await orderSellerRecipients(order);
    notifyOrderReleased({
      orderId: id,
      buyerId: order.buyer_id,
      sellerIds,
      listingTitle: order.listing?.title ?? 'your item',
    });

    void (async () => {
      try {
        const { orderReleased } = await import('@/features/email/templates/order-released');
        const { subject, html } = orderReleased({
          sellerFirstName: order.seller?.first_name ?? 'there',
          listingTitle: order.listing?.title ?? 'your item',
          amountCents: transferAmount,
        });
        for (const memberId of sellerIds) {
          await sendMemberEmail({ memberId, category: 'order_updates', subject, html });
        }
      } catch (emailError) {
        console.error('Failed to send order released email:', emailError);
      }
    })();

    const { stripe_payment_intent_id: _omitted, ...safeOrder } = updated;

    return NextResponse.json(safeOrder, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error accepting order:', error);
    return NextResponse.json(
      { error: 'Failed to accept order' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

import type Stripe from 'stripe';
import { orderSellerRecipients } from '@/features/orders/services/order-recipients-server';
import { createAdminClient } from '@/libs/supabase/admin';
import { sendEmail } from '@/features/email/services/send-email';
import { orderDisputed } from '@/features/email/templates/order-disputed';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';

/** An email that fails is logged; it never stops the dispute from being recorded or told in-app. */
function logEmailFailure(orderId: string) {
  return (error: unknown) =>
    console.error('charge.dispute.created: dispute email failed', {
      orderId,
      error: String(error),
    });
}

export async function handleChargeDisputeCreated(event: Stripe.Event): Promise<void> {
  const dispute = event.data.object as Stripe.Dispute;
  const paymentIntentId =
    typeof dispute.payment_intent === 'string'
      ? dispute.payment_intent
      : dispute.payment_intent?.id;

  if (!paymentIntentId) {
    console.warn('charge.dispute.created: no payment_intent on dispute', dispute.id);
    return;
  }

  const admin = createAdminClient();

  // A dispute is on the whole charge, and one checkout payment can cover several orders (one
  // per listing, possibly from several sellers). Every order whose money is still held is frozen.
  const { data: orders, error: orderError } = await admin
    .from('orders')
    .select(
      'id, status, escrow_status, release_claimed_at, buyer_id, seller_id, shop_id, buyer_email, listing:listings(title)',
    )
    .eq('stripe_payment_intent_id', paymentIntentId);

  if (orderError || !orders || orders.length === 0) {
    console.warn('charge.dispute.created: no matching order for PI', paymentIntentId);
    return;
  }

  for (const order of orders) {
    if (order.escrow_status === 'held' && !order.release_claimed_at) {
      await disputeOrder(admin, order, dispute.id);
    } else {
      // Already paid out (or being paid out right now), refunded, or disputed. Its escrow state
      // is a fact about money that moved and is not rewritten; the dispute is recorded for the
      // team, who may need to reverse the seller's Transfer by hand. There is no disputes table
      // or admin queue yet — this log line is the record.
      console.error('charge.dispute.created: dispute on an order already released or settled', {
        orderId: order.id,
        disputeId: dispute.id,
        paymentIntentId,
        status: order.status,
        escrowStatus: order.escrow_status,
        releaseInFlight: Boolean(order.release_claimed_at),
      });
    }
  }
}

async function disputeOrder(
  admin: ReturnType<typeof createAdminClient>,
  order: {
    id: string;
    buyer_id: string | null;
    seller_id: string | null;
    shop_id: string | null;
    buyer_email: string;
    listing: { title: string } | { title: string }[] | null;
  },
  disputeId: string,
): Promise<void> {
  // Conditional: a release that claimed the order since the read above wins, and is logged.
  const { data: frozen, error: updateError } = await admin
    .from('orders')
    .update({ status: 'disputed', escrow_status: 'disputed' })
    .eq('id', order.id)
    .eq('escrow_status', 'held')
    .is('release_claimed_at', null)
    .select('id');

  if (updateError) {
    // Thrown so the webhook answers non-2xx and Stripe delivers the dispute again.
    throw new Error(
      `charge.dispute.created: failed to update order ${order.id}: ${updateError.message}`,
    );
  }
  if (!frozen?.length) {
    console.error('charge.dispute.created: dispute on an order already released or settled', {
      orderId: order.id,
      disputeId,
    });
    return;
  }

  const listing = Array.isArray(order.listing) ? order.listing[0] : order.listing;
  const listingTitle = listing?.title ?? 'your item';

  // The seller side: the member, or a shop's Orders staff (the shop is the seller of record).
  const sellerIds = await orderSellerRecipients(order);

  // In-app first: it does not depend on email being configured.
  for (const sellerId of sellerIds) {
    dispatchNotification({
      userId: sellerId,
      type: 'order_problem_reported',
      title: "The Buyer's Bank Disputed a Payment",
      body: `${listingTitle}. Your payment is on hold while the dispute is settled.`,
      data: { order_id: order.id, dispute_id: disputeId },
      link: notificationLinks.sellerOrder(order.id),
    });
  }
  if (order.buyer_id) {
    dispatchNotification({
      userId: order.buyer_id,
      type: 'order_problem_received',
      title: 'Your Bank Disputed a Payment',
      body: `${listingTitle}. The seller's payment is on hold while the dispute is settled.`,
      data: { order_id: order.id, dispute_id: disputeId },
      link: notificationLinks.buyerOrder(order.id),
    });
  }

  for (const sellerId of sellerIds) {
    const [{ data: seller }, { data: sellerAuthUser }] = await Promise.all([
      admin.from('members').select('id, first_name').eq('id', sellerId).single(),
      admin.auth.admin.getUserById(sellerId),
    ]);
    if (sellerAuthUser?.user?.email) {
      const template = orderDisputed({
        recipientFirstName: seller?.first_name ?? 'there',
        listingTitle,
        orderId: order.id,
        role: 'seller',
      });
      sendEmail({ to: sellerAuthUser.user.email, ...template }).catch(logEmailFailure(order.id));
    }
  }

  if (order.buyer_email) {
    let buyerFirstName = 'there';
    if (order.buyer_id) {
      const { data: buyer } = await admin
        .from('members')
        .select('first_name')
        .eq('id', order.buyer_id)
        .single();
      buyerFirstName = buyer?.first_name ?? 'there';
    }

    const template = orderDisputed({
      recipientFirstName: buyerFirstName,
      listingTitle,
      orderId: order.id,
      role: 'buyer',
    });
    sendEmail({ to: order.buyer_email, ...template }).catch(logEmailFailure(order.id));
  }
}

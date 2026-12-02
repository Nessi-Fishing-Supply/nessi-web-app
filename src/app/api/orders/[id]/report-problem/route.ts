import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { getOrderByIdServer } from '@/features/orders/services/order-server';
import { orderSellerRecipients } from '@/features/orders/services/order-recipients-server';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { notificationLinks } from '@/features/notifications/utils/notification-links';
import { sendMemberEmail } from '@/features/notifications/services/member-email-server';
import {
  PROBLEM_DESCRIPTION_MAX,
  PROBLEM_DESCRIPTION_MIN,
  PROBLEM_REASONS,
  availableProblemReasons,
  isProblemReason,
} from '@/features/orders/utils/lifecycle';

/** Where the team reads reports until there is an admin queue. Printed on `/help` too. */
const SUPPORT_EMAIL = 'support@nessifishingsupply.com';

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: AUTH_CACHE_HEADERS });
}

// Buyer reports a problem with an order, holding the seller's payment for review
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return json({ error: 'Unauthorized' }, 401);

    const body = (await req.json().catch(() => null)) as {
      reason?: unknown;
      description?: unknown;
    } | null;
    const reason = body?.reason;
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    if (!isProblemReason(reason)) {
      return json({ error: 'Choose what went wrong.' }, 400);
    }
    if (
      description.length < PROBLEM_DESCRIPTION_MIN ||
      description.length > PROBLEM_DESCRIPTION_MAX
    ) {
      return json(
        {
          error: `Describe the problem in ${PROBLEM_DESCRIPTION_MIN} to ${PROBLEM_DESCRIPTION_MAX} characters.`,
        },
        400,
      );
    }

    const order = await getOrderByIdServer(id);
    if (!order) return json({ error: 'Order not found' }, 404);
    if (order.buyer_id !== user.id) return json({ error: 'Forbidden' }, 403);

    // Item reasons once the buyer could have the item (shipment, or a collected pickup) until the
    // check window ends; "seller hasn't shipped" once the wait after payment is over
    // (lifecycle.ts). The function applies the same rules itself under its row lock.
    const allowed = availableProblemReasons(order);
    if (!allowed.some((option) => option.value === reason)) {
      if (order.status === 'paid' && order.escrow_status === 'held') {
        if (order.fulfillment_method === 'pickup' && reason !== 'not_shipped') {
          return json(
            {
              error:
                'Once you have collected it, you can report a problem with the item here. Until then, message the seller.',
            },
            400,
          );
        }
        return json(
          {
            error:
              'The seller still has time to ship. You can report it from the date shown on your order.',
          },
          400,
        );
      }
      return json(
        {
          error:
            'This order can no longer be reported here: the payment has moved or the 3-day check is over. Email ' +
            `${SUPPORT_EMAIL} and we will look into it.`,
        },
        400,
      );
    }

    // Freeze and record in one transaction, conditional on the escrow still being held and no
    // release having claimed it. Runs as the buyer; the function derives which statuses, waits
    // and windows apply from the order row itself (supabase/migrations/20261203000800).
    const { data: disputeId, error: rpcError } = await supabase.rpc('open_order_dispute', {
      p_order_id: id,
      p_reason: reason,
      p_description: description,
    });
    if (rpcError) {
      console.error(`Report problem: open_order_dispute failed for ${id}:`, rpcError.message);
      return json({ error: 'We could not send your report. Please try again.' }, 500);
    }
    if (!disputeId) {
      return json(
        { error: 'This order changed while you were writing. Refresh it to see where it is.' },
        409,
      );
    }

    const listingTitle = order.listing?.title ?? 'your item';
    const reasonLabel =
      allowed.find((r) => r.value === reason)?.label ??
      PROBLEM_REASONS.find((r) => r.value === reason)?.label ??
      reason;

    const sellerIds = await orderSellerRecipients(order);
    for (const userId of sellerIds) {
      dispatchNotification({
        userId,
        type: 'order_problem_reported',
        title: 'A buyer reported a problem',
        body: `${reasonLabel}: ${listingTitle}. Your payment is on hold while we review it.`,
        data: { order_id: id, dispute_id: disputeId },
        link: notificationLinks.sellerOrder(id),
      });
    }
    if (order.buyer_id) {
      dispatchNotification({
        userId: order.buyer_id,
        type: 'order_problem_received',
        title: 'We got your report',
        body: `${listingTitle}: the seller's payment is on hold while we look into it.`,
        data: { order_id: id, dispute_id: disputeId },
        link: notificationLinks.buyerOrder(id),
      });
    }

    // Both parties hear it from us, and the team gets the report: resolution is manual.
    void (async () => {
      try {
        const { orderDisputed } = await import('@/features/email/templates/order-disputed');
        const { problemReported } = await import('@/features/email/templates/problem-reported');
        const { sendEmail } = await import('@/features/email/services/send-email');

        const buyerMail = orderDisputed({
          recipientFirstName: order.buyer?.first_name ?? 'there',
          listingTitle,
          orderId: id,
          role: 'buyer',
        });
        if (order.buyer_id) {
          await sendMemberEmail({
            memberId: order.buyer_id,
            category: 'order_updates',
            to: order.buyer_email,
            ...buyerMail,
          });
        }

        const sellerMail = orderDisputed({
          recipientFirstName: order.seller?.first_name ?? 'there',
          listingTitle,
          orderId: id,
          role: 'seller',
        });
        for (const memberId of sellerIds) {
          await sendMemberEmail({ memberId, category: 'order_updates', ...sellerMail });
        }

        await sendEmail({
          to: SUPPORT_EMAIL,
          ...problemReported({
            orderId: id,
            disputeId,
            listingTitle,
            reasonLabel,
            description,
            buyerEmail: order.buyer_email,
          }),
        });
      } catch (emailError) {
        console.error('Failed to send problem-report emails:', emailError);
      }
    })();

    const updated = await getOrderByIdServer(id);
    if (!updated) return json({ error: 'Failed to load order' }, 500);
    const { stripe_payment_intent_id: _omitted, ...safeOrder } = updated;
    return json(safeOrder);
  } catch (error) {
    console.error('Error reporting order problem:', error);
    return json({ error: 'We could not send your report. Please try again.' }, 500);
  }
}

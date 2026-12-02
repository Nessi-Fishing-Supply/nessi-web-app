import type Stripe from 'stripe';
import { createAdminClient } from '@/libs/supabase/admin';
import { getPaymentGateway } from '@/libs/stripe/payments';
import { fulfillCheckoutPayment } from '@/features/orders/services/create-orders-from-payment';
import { createOrderFulfillmentStore } from '@/features/orders/services/order-fulfillment-store';

/**
 * `payment_intent.succeeded` → orders.
 *
 * Checkout payments carry `checkout_id` and may pay for several listings from several sellers;
 * `fulfillCheckoutPayment` creates one order per listing, idempotently. A permanent failure (amount
 * mismatch, checkout gone) is settled there by a full refund; anything thrown is transient, and the
 * route records the event `failed` and answers 500 so Stripe delivers it again.
 *
 * The older single-listing metadata shape (`listing_id`, `seller_id`, …) is still accepted so a
 * PaymentIntent created before checkout existed is not stranded. It goes through the same
 * transactional, duplicate-safe `create_checkout_order` function.
 */
export async function handlePaymentIntentSucceeded(event: Stripe.Event): Promise<void> {
  const pi = event.data.object as Stripe.PaymentIntent;
  const metadata = pi.metadata ?? {};

  if (metadata.checkout_id) {
    const result = await fulfillCheckoutPayment({
      paymentIntent: { id: pi.id, amount: pi.amount, metadata },
      store: createOrderFulfillmentStore(),
      gateway: getPaymentGateway(),
    });
    if (result.refunded.length > 0) {
      console.warn(
        `payment_intent ${pi.id}: refunded ${result.refunded.length} unavailable line(s)`,
        result.refunded,
      );
    }
    return;
  }

  if (!metadata.listing_id || !metadata.buyer_email || !metadata.seller_id) {
    console.error('payment_intent.succeeded missing required metadata:', pi.id, metadata);
    return;
  }

  let shippingAddress;
  try {
    shippingAddress = JSON.parse(metadata.shipping_address);
  } catch {
    console.error('payment_intent.succeeded: invalid shipping_address JSON:', pi.id);
    return;
  }

  const admin = createAdminClient();
  const { error } = await admin.rpc('create_checkout_order', {
    p_checkout_id: null as unknown as string,
    p_listing_id: metadata.listing_id,
    p_buyer_id: (metadata.buyer_id || null) as unknown as string,
    p_buyer_email: metadata.buyer_email,
    p_seller_id: metadata.seller_id,
    p_stripe_payment_intent_id: pi.id,
    p_amount_cents: pi.amount,
    p_nessi_fee_cents: parseInt(metadata.nessi_fee_cents, 10),
    p_shipping_cost_cents: parseInt(metadata.shipping_cost_cents || '0', 10),
    p_quantity: 1,
    p_shipping_address: shippingAddress,
  });

  if (error) {
    throw new Error(`Failed to create order from payment_intent ${pi.id}: ${error.message}`);
  }
}

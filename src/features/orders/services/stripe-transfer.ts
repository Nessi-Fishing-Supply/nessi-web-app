import { getStripe } from '@/libs/stripe/client';
import type Stripe from 'stripe';

interface TransferParams {
  orderId: string;
  stripePaymentIntentId: string;
  /** What the seller receives: the order amount less Nessi's fee. */
  transferAmountCents: number;
  sellerStripeAccountId: string;
  /** Required: the same order's release must never create two Transfers. */
  idempotencyKey: string;
}

/**
 * Pay a seller from the charge that funded their order. Call only through `releaseOrderEscrow`
 * (`release-escrow.ts`), which claims the order first.
 */
export async function executeStripeTransfer({
  orderId,
  stripePaymentIntentId,
  transferAmountCents,
  sellerStripeAccountId,
  idempotencyKey,
}: TransferParams): Promise<Stripe.Transfer> {
  const stripe = getStripe();

  const pi = await stripe.paymentIntents.retrieve(stripePaymentIntentId, {
    expand: ['latest_charge'],
  });

  const charge = pi.latest_charge as Stripe.Charge;
  if (!charge?.id) {
    throw new Error('Could not retrieve payment charge');
  }

  return stripe.transfers.create(
    {
      amount: transferAmountCents,
      currency: 'usd',
      destination: sellerStripeAccountId,
      source_transaction: charge.id,
      metadata: { order_id: orderId },
    },
    { idempotencyKey },
  );
}

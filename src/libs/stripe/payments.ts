import type Stripe from 'stripe';
import { getStripe, isStripeConfigured } from '@/libs/stripe/client';
import { isTestPaymentsEnabled } from '@/libs/stripe/test-mode';
import { createTestPaymentGateway } from '@/libs/stripe/test-payments';
import { createTestPaymentLedger } from '@/libs/stripe/test-payments-store';

/**
 * The only door between Nessi's checkout and Stripe's payments API.
 *
 * Checkout and the webhook take a `PaymentGateway` instead of calling the SDK, so tests hand them a
 * fake and an environment without keys hands them `null`. That `null` is the "payments are not
 * configured here" state: the address and review steps still work, and the pay step says so.
 */

export interface PaymentIntentSnapshot {
  id: string;
  clientSecret: string | null;
  /** Stripe's status: requires_payment_method, requires_action, processing, succeeded, canceled… */
  status: string;
  amountCents: number;
}

export interface CreatePaymentIntentInput {
  amountCents: number;
  metadata: Record<string, string>;
  /** Same key, same PaymentIntent: a double-clicked Pay never creates two. */
  idempotencyKey: string;
  receiptEmail?: string;
  description?: string;
  transferGroup?: string;
}

export interface RefundInput {
  paymentIntentId: string;
  amountCents: number;
  idempotencyKey: string;
  metadata?: Record<string, string>;
}

export interface PaymentGateway {
  createPaymentIntent(input: CreatePaymentIntentInput): Promise<PaymentIntentSnapshot>;
  retrievePaymentIntent(id: string): Promise<PaymentIntentSnapshot>;
  /** Best effort: a PaymentIntent that already succeeded or is processing cannot be canceled. */
  cancelPaymentIntent(id: string): Promise<void>;
  refund(input: RefundInput): Promise<{ id: string }>;
}

function snapshot(pi: Stripe.PaymentIntent): PaymentIntentSnapshot {
  return {
    id: pi.id,
    clientSecret: pi.client_secret,
    status: pi.status,
    amountCents: pi.amount,
  };
}

const CANCELABLE = new Set([
  'requires_payment_method',
  'requires_confirmation',
  'requires_action',
  'requires_capture',
]);

export function createStripePaymentGateway(stripe: Stripe): PaymentGateway {
  return {
    async createPaymentIntent(input) {
      const pi = await stripe.paymentIntents.create(
        {
          amount: input.amountCents,
          currency: 'usd',
          // Card only, per the checkout decision. Charged to the platform and held: the seller is
          // paid later by a Transfer (src/features/orders/services/stripe-transfer.ts).
          payment_method_types: ['card'],
          metadata: input.metadata,
          receipt_email: input.receiptEmail,
          description: input.description,
          transfer_group: input.transferGroup,
        },
        { idempotencyKey: input.idempotencyKey },
      );
      return snapshot(pi);
    },

    async retrievePaymentIntent(id) {
      return snapshot(await stripe.paymentIntents.retrieve(id));
    },

    async cancelPaymentIntent(id) {
      const pi = await stripe.paymentIntents.retrieve(id);
      if (!CANCELABLE.has(pi.status)) return;
      await stripe.paymentIntents.cancel(id);
    },

    async refund(input) {
      const refund = await stripe.refunds.create(
        {
          payment_intent: input.paymentIntentId,
          amount: input.amountCents,
          metadata: input.metadata,
        },
        { idempotencyKey: input.idempotencyKey },
      );
      return { id: refund.id };
    },
  };
}

/**
 * The gateway for this environment:
 * - the local test provider while `NESSI_TEST_PAYMENTS=1` is honored (`test-mode.ts` refuses it on
 *   Vercel production and beside a live key) — nothing is sent to Stripe;
 * - otherwise the real Stripe gateway, or `null` when `STRIPE_SECRET_KEY` is not set.
 */
export function getPaymentGateway(): PaymentGateway | null {
  if (isTestPaymentsEnabled()) return createTestPaymentGateway(createTestPaymentLedger());
  if (!isStripeConfigured()) return null;
  return createStripePaymentGateway(getStripe());
}

'use client';

import { useState } from 'react';
import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
// The `pure` entry. The default entry injects Stripe.js as a side effect of being imported, so
// /checkout loaded Stripe's script (and its own requests and console errors) with no key set and
// no payment step open. Here it loads only when `getStripePromise` is called with a key.
import { loadStripe } from '@stripe/stripe-js/pure';
import type { Appearance, Stripe } from '@stripe/stripe-js';
import { HiOutlineLockClosed } from 'react-icons/hi';
import Button from '@/components/controls/button';
import InlineBanner from '@/components/indicators/inline-banner';
import BuyerProtection from '@/components/indicators/buyer-protection';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import RadioButton from '@/components/controls/radio-button';
import type { TestPaymentOutcome } from '@/features/checkout/types/checkout';
import { formatPriceExact } from '@/features/shared/utils/format';
import { isStripeConfiguredInBrowser } from '@/features/checkout/utils/stripe-config';
import styles from './pay-step.module.scss';

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

/*
 * This module is the checkout's one Stripe chunk: `@stripe/react-stripe-js` (the Payment
 * Element, `Elements`) and `@stripe/stripe-js`'s loader. `CheckoutFlow` imports it dynamically
 * once the buyer reaches the review step, so no other page, and no earlier step, downloads it.
 */
export { Elements } from '@stripe/react-stripe-js';
export { isStripeConfiguredInBrowser };

let stripePromise: Promise<Stripe | null> | null = null;
export function getStripePromise(): Promise<Stripe | null> | null {
  if (!isStripeConfiguredInBrowser) return null;
  stripePromise ??= loadStripe(PUBLISHABLE_KEY);
  return stripePromise;
}

/**
 * The Payment Element renders in Stripe's iframe, which cannot see our custom properties, so the
 * DS tokens are resolved from the document at runtime and handed over — no color is restated here.
 */
export function stripeAppearance(): Appearance {
  const css = typeof window === 'undefined' ? null : getComputedStyle(document.documentElement);
  const token = (name: string) => css?.getPropertyValue(name).trim() || undefined;
  return {
    theme: 'stripe',
    variables: {
      colorPrimary: token('--color-primary-500'),
      colorText: token('--color-neutral-900'),
      colorTextSecondary: token('--color-neutral-700'),
      colorDanger: token('--color-error-700'),
      colorBackground: token('--surface-overlay'),
      fontFamily: token('--font-family-sans'),
      borderRadius: token('--radius-300'),
    },
  };
}

interface PayButtonProps {
  checkoutId: string;
  amountCents: number;
  disabled?: boolean;
  submitting: boolean;
  onSubmitting: (submitting: boolean) => void;
  onError: (message: string | null) => void;
  onPaid: () => void;
  fullWidth?: boolean;
}

/**
 * Confirms the card payment. Rendered in the summary card at lg and in the bottom bar below it;
 * both copies share one submitting/error state owned by the flow.
 *
 * `redirect: 'if_required'` keeps a plain card on the page; a 3D Secure challenge that needs a full
 * redirect comes back to `/checkout/complete?checkout=<id>`, which reads Stripe's `redirect_status`.
 */
export function PayButton({
  checkoutId,
  amountCents,
  disabled = false,
  submitting,
  onSubmitting,
  onError,
  onPaid,
  fullWidth = false,
}: PayButtonProps) {
  const stripe = useStripe();
  const elements = useElements();

  async function pay() {
    if (!stripe || !elements || submitting) return;
    onSubmitting(true);
    onError(null);
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/checkout/complete?checkout=${checkoutId}`,
      },
      redirect: 'if_required',
    });

    if (error) {
      // Card declines and validation errors carry a message written for the shopper.
      onError(
        error.type === 'card_error' || error.type === 'validation_error'
          ? (error.message ?? 'Your card was declined.')
          : 'The payment didn’t go through. Nothing was charged — try again or use another card.',
      );
      onSubmitting(false);
      return;
    }

    if (
      paymentIntent &&
      ['succeeded', 'processing', 'requires_capture'].includes(paymentIntent.status)
    ) {
      onPaid();
      return;
    }

    onSubmitting(false);
  }

  return (
    <Button
      variant="primary"
      size="lg"
      fullWidth={fullWidth}
      onClick={pay}
      loading={submitting}
      disabled={disabled || !stripe || !elements}
      icon={<HiOutlineLockClosed aria-hidden="true" />}
      iconPosition="left"
    >
      Pay {formatPriceExact(amountCents)}
    </Button>
  );
}

/** The outcome the shopper picks for a local test payment (authentication is a second step). */
export type TestPaymentChoice = Exclude<TestPaymentOutcome, 'complete_authentication'>;

const TEST_OUTCOME_OPTIONS: { value: TestPaymentChoice; label: string }[] = [
  { value: 'succeed', label: 'Payment succeeds' },
  { value: 'decline', label: 'Card is declined' },
  { value: 'authenticate', label: 'Bank asks to confirm, then it succeeds' },
];

interface TestPaymentProps {
  outcome: TestPaymentChoice;
  onOutcome: (outcome: TestPaymentChoice) => void;
  /** The "bank" asked for confirmation: the pay action now completes it. */
  awaitingAuthentication: boolean;
  disabled?: boolean;
}

interface PayStepProps {
  state: 'loading' | 'ready' | 'not_configured' | 'error' | 'test';
  error: string | null;
  holdEnded: boolean;
  /** Required when `state` is `test`. */
  test?: TestPaymentProps;
}

/**
 * Local test payments (the server runs with `NESSI_TEST_PAYMENTS=1` and said so). No card form:
 * the shopper picks how the payment should go, and the pay action sends that choice.
 */
function TestPayment({ outcome, onOutcome, awaitingAuthentication, disabled }: TestPaymentProps) {
  return (
    <div className={styles.card}>
      <InlineBanner
        variant="info"
        title="Test payment. No card is charged."
        description="This copy of Nessi runs with test payments. Orders, holds and payouts behave as with a real card, but no money moves and everything is marked as test data."
      />
      {awaitingAuthentication ? (
        <InlineBanner
          variant="warning"
          title="Your bank wants to confirm this payment"
          description="Test step: confirm below to finish paying, as you would in your bank’s app."
        />
      ) : (
        <RadioButton
          name="test-payment-outcome"
          label="How should this test payment go?"
          options={TEST_OUTCOME_OPTIONS}
          value={outcome}
          onChange={(value) => onOutcome(value as TestPaymentChoice)}
          disabled={disabled}
        />
      )}
    </div>
  );
}

interface TestPayButtonProps {
  amountCents: number;
  awaitingAuthentication: boolean;
  submitting: boolean;
  disabled?: boolean;
  onPay: () => void;
  fullWidth?: boolean;
}

/** The pay action for a test payment, in the same two places as `PayButton`. */
export function TestPayButton({
  amountCents,
  awaitingAuthentication,
  submitting,
  disabled = false,
  onPay,
  fullWidth = false,
}: TestPayButtonProps) {
  return (
    <Button
      variant="primary"
      size="lg"
      fullWidth={fullWidth}
      onClick={onPay}
      loading={submitting}
      disabled={disabled}
      icon={<HiOutlineLockClosed aria-hidden="true" />}
      iconPosition="left"
    >
      {awaitingAuthentication ? 'Confirm payment' : `Pay ${formatPriceExact(amountCents)} (test)`}
    </Button>
  );
}

/** Step 3 — the card form, or a clear statement of why it is not here. */
export default function PayStep({ state, error, holdEnded, test }: PayStepProps) {
  const [elementReady, setElementReady] = useState(false);

  return (
    <div className={styles.pay}>
      <h2 className={styles.title}>{state === 'test' ? 'Test payment' : 'Pay by card'}</h2>

      {state === 'not_configured' && (
        <InlineBanner
          variant="warning"
          title="Payments aren’t set up in this environment"
          description="This copy of Nessi has no Stripe keys, so the card form can’t load. Nothing has been charged, and your items stay held until the timer runs out."
        />
      )}

      {error && (
        <InlineBanner variant="error" title="Payment didn’t go through" description={error} />
      )}

      {state === 'test' && test && <TestPayment {...test} disabled={test.disabled || holdEnded} />}

      {state === 'loading' && (
        <SkeletonGroup label="Loading the card form" className={styles.card}>
          <Skeleton height="button" />
          <Skeleton height="button" />
        </SkeletonGroup>
      )}

      {state === 'ready' && (
        <div className={styles.card} aria-busy={!elementReady}>
          {!elementReady && (
            <SkeletonGroup label="Loading the card form">
              <Skeleton height="button" />
            </SkeletonGroup>
          )}
          <PaymentElement
            options={{ layout: 'tabs', readOnly: holdEnded }}
            onReady={() => setElementReady(true)}
          />
        </div>
      )}

      {state !== 'test' && (
        <p className={styles.secure}>
          <HiOutlineLockClosed aria-hidden="true" />
          Card details go straight to Stripe. Nessi never sees or stores your card number.
        </p>
      )}

      <BuyerProtection variant="compact" />
    </div>
  );
}

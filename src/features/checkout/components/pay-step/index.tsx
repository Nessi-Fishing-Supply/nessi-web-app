'use client';

import { useState } from 'react';
import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { loadStripe, type Appearance, type Stripe } from '@stripe/stripe-js';
import { HiOutlineLockClosed } from 'react-icons/hi';
import Button from '@/components/controls/button';
import InlineBanner from '@/components/indicators/inline-banner';
import BuyerProtection from '@/components/indicators/buyer-protection';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import { formatPriceExact } from '@/features/shared/utils/format';
import styles from './pay-step.module.scss';

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

/** True when the browser half of Stripe is configured. The server half is reported by the API. */
export const isStripeConfiguredInBrowser = PUBLISHABLE_KEY.length > 0;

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

interface PayStepProps {
  state: 'loading' | 'ready' | 'not_configured' | 'error';
  error: string | null;
  holdEnded: boolean;
}

/** Step 3 — the card form, or a clear statement of why it is not here. */
export default function PayStep({ state, error, holdEnded }: PayStepProps) {
  const [elementReady, setElementReady] = useState(false);

  return (
    <div className={styles.pay}>
      <h2 className={styles.title}>Pay by card</h2>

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

      {state === 'loading' && (
        <SkeletonGroup label="Loading the card form" className={styles.card}>
          <Skeleton height={44} />
          <Skeleton height={44} />
        </SkeletonGroup>
      )}

      {state === 'ready' && (
        <div className={styles.card} aria-busy={!elementReady}>
          {!elementReady && (
            <SkeletonGroup label="Loading the card form">
              <Skeleton height={44} />
            </SkeletonGroup>
          )}
          <PaymentElement
            options={{ layout: 'tabs', readOnly: holdEnded }}
            onReady={() => setElementReady(true)}
          />
        </div>
      )}

      <p className={styles.secure}>
        <HiOutlineLockClosed aria-hidden="true" />
        Card details go straight to Stripe. Nessi never sees or stores your card number.
      </p>

      <BuyerProtection variant="compact" />
    </div>
  );
}

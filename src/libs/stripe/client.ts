import Stripe from 'stripe';

let _stripe: Stripe | null = null;

/** True when this environment has a Stripe secret key. Local development often does not. */
export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function getStripe(): Stripe {
  if (!_stripe) {
    if (!isStripeConfigured()) {
      throw new Error('Stripe is not configured: STRIPE_SECRET_KEY is not set');
    }
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      appInfo: {
        name: 'nessi-web-app',
        url: process.env.NEXT_PUBLIC_APP_URL,
      },
    });
  }
  return _stripe;
}

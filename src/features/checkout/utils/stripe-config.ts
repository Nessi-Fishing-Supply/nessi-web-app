/** True when the browser half of Stripe is configured. The server half is reported by the API. */
export const isStripeConfiguredInBrowser =
  (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '').length > 0;

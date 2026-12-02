export const OFFER_MIN_PERCENTAGE = 0.7;
export const OFFER_EXPIRY_HOURS = 24;
export const OFFER_CHECKOUT_WINDOW_HOURS = 4;
export const OFFER_DEFAULT_PREFILL_PERCENTAGE = 0.8;

export function validateOfferAmount(
  amountCents: number,
  listingPriceCents: number,
): { valid: boolean; error?: string } {
  if (amountCents <= 0) {
    return { valid: false, error: 'Offer amount must be greater than zero' };
  }

  const minCents = Math.ceil(listingPriceCents * OFFER_MIN_PERCENTAGE);
  if (amountCents < minCents) {
    return { valid: false, error: 'Offer must be at least 70% of the listing price' };
  }

  if (amountCents >= listingPriceCents) {
    return {
      valid: false,
      error:
        'Offers have to be below the asking price. At the asking price, add it to your cart and buy it now.',
    };
  }

  return { valid: true };
}

/** The highest offer that still makes sense: one cent under the asking price. */
export function calculateMaxOffer(listingPriceCents: number): number {
  return Math.max(0, listingPriceCents - 1);
}

export function calculateMinOffer(listingPriceCents: number): number {
  return Math.ceil(listingPriceCents * OFFER_MIN_PERCENTAGE);
}

export function calculateDefaultOffer(listingPriceCents: number): number {
  return Math.ceil(listingPriceCents * OFFER_DEFAULT_PREFILL_PERCENTAGE);
}

export function isOfferExpired(expiresAt: string): boolean {
  return new Date(expiresAt).getTime() < Date.now();
}

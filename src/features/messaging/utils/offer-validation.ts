import { formatPriceExact } from '@/features/shared/utils/format';

export const OFFER_MIN_PERCENTAGE = 0.7;
export const OFFER_EXPIRY_HOURS = 24;
export const OFFER_CHECKOUT_WINDOW_HOURS = 4;
export const OFFER_DEFAULT_PREFILL_PERCENTAGE = 0.8;

/**
 * The thread's line when an offer is accepted. Both people read it, so it names neither: it once
 * told the buyer "The buyer has 4 hours". The hours are the constant that sets the accepted
 * offer's `expires_at`, which the offer bubble counts down, so the two always agree. Accepting
 * does not reserve the item, so the line does not say it is held.
 */
export function acceptedOfferMessage(amountCents: number): string {
  return `Offer of ${formatPriceExact(amountCents)} accepted. This price is good for ${OFFER_CHECKOUT_WINDOW_HOURS} hours. The item stays for sale until someone checks out.`;
}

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

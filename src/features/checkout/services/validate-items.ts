import { buildCheckoutLine } from '@/features/checkout/services/totals';
import { resolveFulfillment } from '@/features/listings/utils/fulfillment';
import type {
  CheckoutCandidate,
  CheckoutLine,
  CheckoutProblem,
  CheckoutProblemReason,
} from '@/features/checkout/types/checkout';

function problem(
  candidate: CheckoutCandidate,
  reason: CheckoutProblemReason,
  extra: Partial<CheckoutProblem> = {},
): CheckoutProblem {
  return {
    cartItemId: candidate.cartItemId,
    listingId: candidate.listing?.id ?? '',
    title: candidate.listing?.title ?? 'An item in your cart',
    reason,
    ...extra,
  };
}

/**
 * Decide which cart rows can be bought right now, and price the ones that can.
 *
 * Every rule reads the listing row the server just fetched. Each failing row is reported with its
 * reason, all at once, so the shopper fixes the cart in one pass rather than one error at a time.
 *
 * Expects the buyer's own earlier holds to have been released already: a listing still `reserved`
 * here is being held by someone else.
 */
export function validateCheckoutCandidates(
  buyerId: string,
  candidates: CheckoutCandidate[],
): { lines: CheckoutLine[]; problems: CheckoutProblem[] } {
  const lines: CheckoutLine[] = [];
  const problems: CheckoutProblem[] = [];

  for (const candidate of candidates) {
    const { listing } = candidate;
    const requested = Math.max(1, Math.floor(candidate.quantity) || 1);

    // A block either way is reported like any listing that went away: it names no one.
    if (
      !listing ||
      listing.deleted_at ||
      (!listing.seller_id && !listing.shop_id) ||
      candidate.tradeBlocked
    ) {
      problems.push(problem(candidate, 'unavailable'));
      continue;
    }
    if (listing.seller_id === buyerId) {
      problems.push(problem(candidate, 'own_listing'));
      continue;
    }
    if (listing.status === 'sold') {
      problems.push(problem(candidate, 'sold'));
      continue;
    }
    if (listing.status === 'reserved') {
      problems.push(problem(candidate, 'reserved'));
      continue;
    }
    if (listing.status !== 'active') {
      problems.push(problem(candidate, 'unavailable'));
      continue;
    }
    if (listing.quantity < requested) {
      problems.push(problem(candidate, 'insufficient_quantity', { available: listing.quantity }));
      continue;
    }
    const method = resolveFulfillment(listing, candidate.fulfillmentChoice);
    if (!method) {
      problems.push(problem(candidate, 'no_delivery'));
      continue;
    }
    // The buyer pays shipping but the seller never set a price. Charging nothing would make the
    // seller cover it; guessing would overcharge the buyer. Say so instead. (A pickup line has
    // nothing to price, so the same listing is fine when the buyer collects it.)
    if (
      method === 'shipping' &&
      listing.shipping_paid_by !== 'seller' &&
      !(listing.shipping_price_cents! > 0)
    ) {
      problems.push(problem(candidate, 'shipping_unquoted'));
      continue;
    }

    lines.push(buildCheckoutLine({ ...candidate, quantity: requested }));
  }

  return { lines, problems };
}

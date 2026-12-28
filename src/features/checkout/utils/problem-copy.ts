import type { CheckoutProblem } from '@/features/checkout/types/checkout';

/** Why one item cannot be bought, in words the shopper can act on (voice: specific, no codes). */
export function describeProblem(problem: CheckoutProblem): string {
  switch (problem.reason) {
    case 'sold':
      return 'Sold — someone else got to it first.';
    case 'own_listing':
      return 'This is your own listing.';
    case 'reserved':
      return 'Someone else is checking out with it right now. It comes back if they don’t finish within 10 minutes.';
    case 'insufficient_quantity':
      return problem.available === 1
        ? 'Only 1 left — lower the quantity in your cart.'
        : `Only ${problem.available ?? 0} left — lower the quantity in your cart.`;
    case 'no_delivery':
      return 'The seller hasn’t set up shipping or pickup. Message them to arrange it.';
    case 'shipping_unquoted':
      return 'The seller hasn’t set a shipping price. Choose local pickup if it’s offered, or message them for a quote.';
    case 'unavailable':
    default:
      return 'No longer for sale — the seller took it down.';
  }
}

/** A problem the shopper fixes by removing the item, rather than by waiting or editing it. */
export function isRemovable(problem: CheckoutProblem): boolean {
  return problem.reason !== 'reserved' && problem.reason !== 'insufficient_quantity';
}

/** "9:05" — minutes and seconds left on a hold, never negative. */
export function formatHoldRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

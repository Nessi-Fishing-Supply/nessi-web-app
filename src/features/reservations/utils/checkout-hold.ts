/**
 * A buyer's checkout hold against the seller's own actions. While a hold is live the seller cannot
 * mark the listing sold, deactivate or delete it: the buyer may be paying for it at that moment.
 * A lapsed hold is no hold, the same rule `try_reserve_listing()` and checkout apply.
 */

export const CHECKOUT_HOLD_MESSAGE =
  'A buyer is checking out with this right now. Try again in a few minutes.';

/** The machine-readable reason sent with a 409 alongside `CHECKOUT_HOLD_MESSAGE`. */
export const CHECKOUT_HOLD_CODE = 'checkout_hold';

export function isHoldLive(reservedUntil: string | null, now: Date = new Date()): boolean {
  return reservedUntil !== null && new Date(reservedUntil).getTime() > now.getTime();
}

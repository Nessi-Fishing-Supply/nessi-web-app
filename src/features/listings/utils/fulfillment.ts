import { formatPrice } from '@/features/shared/utils/format';

/**
 * How a listing reaches its buyer (audit finding M4).
 *
 * Two columns express every offer: `shipping_paid_by` set means the seller ships it; `local_pickup`
 * means the seller will hand it over in person at `location_city, location_state`. Both may be
 * true. "Pickup only" is `local_pickup` with `shipping_paid_by` NULL. Neither is a legacy row that
 * cannot be bought. See `src/features/listings/CLAUDE.md` → Fulfillment.
 *
 * The cart (`src/features/cart`) and checkout (`src/features/checkout`) both resolve a line's
 * method through `resolveFulfillment`, so they can never disagree about it.
 */

export type FulfillmentMethod = 'shipping' | 'pickup';

export interface FulfillmentFields {
  shipping_paid_by: string | null;
  /** Optional so partial selects that predate pickup still type-check; missing means false. */
  local_pickup?: boolean | null;
}

export interface LocationFields {
  location_city: string | null;
  location_state: string | null;
}

export function getFulfillmentOptions(listing: FulfillmentFields): {
  ships: boolean;
  pickup: boolean;
} {
  return { ships: listing.shipping_paid_by != null, pickup: listing.local_pickup === true };
}

/**
 * The method a cart line will use: the buyer's choice when the listing offers it, otherwise
 * shipping when the listing ships, otherwise pickup. `null` when the listing offers neither.
 */
export function resolveFulfillment(
  listing: FulfillmentFields,
  choice: string | null | undefined,
): FulfillmentMethod | null {
  const { ships, pickup } = getFulfillmentOptions(listing);
  if (choice === 'pickup' && pickup) return 'pickup';
  if (choice === 'shipping' && ships) return 'shipping';
  if (ships) return 'shipping';
  if (pickup) return 'pickup';
  return null;
}

/** "City, ST" — the only place a listing names for pickup. Never a street address. */
export function pickupLocationLabel(listing: LocationFields): string | null {
  const parts = [listing.location_city, listing.location_state]
    .map((p) => (p ?? '').trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}

/**
 * The shipping line under a listing's price, as its parts: "Shipping $18", "or local pickup in
 * Duluth, MN". Render with `MetaLine`, which joins them with a middot that never starts a line.
 */
export function describeListingFulfillmentParts(
  listing: FulfillmentFields & LocationFields & { shipping_price_cents: number | null },
): string[] {
  const { ships, pickup } = getFulfillmentOptions(listing);
  const place = pickupLocationLabel(listing);

  if (!ships) {
    if (!pickup) return ['Message the seller about delivery'];
    return [place ? `Local pickup in ${place}` : 'Local pickup only'];
  }

  const shipping =
    listing.shipping_paid_by === 'seller'
      ? 'Free shipping'
      : listing.shipping_price_cents && listing.shipping_price_cents > 0
        ? `Shipping ${formatPrice(listing.shipping_price_cents)}`
        : 'Shipping quoted by the seller';

  if (pickup) {
    return [shipping, place ? `or local pickup in ${place}` : 'or local pickup'];
  }
  return place ? [shipping, `Ships from ${place}`] : [shipping];
}

/** The shipping line under a listing's price, as one string. */
export function describeListingFulfillment(
  listing: FulfillmentFields & LocationFields & { shipping_price_cents: number | null },
): string {
  return describeListingFulfillmentParts(listing).join(' · ');
}

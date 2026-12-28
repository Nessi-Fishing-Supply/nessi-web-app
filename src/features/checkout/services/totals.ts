import { calculateFee } from '@/features/shared/utils/format';
import { pickupLocationLabel, resolveFulfillment } from '@/features/listings/utils/fulfillment';
import { coverFocus } from '@/features/listings/utils/photo-focus';
import type {
  CheckoutFulfillment,
  FulfillmentMethod,
  CheckoutCandidate,
  CheckoutLine,
  CheckoutListingRow,
  CheckoutSellerGroup,
  CheckoutTotals,
} from '@/features/checkout/types/checkout';

/**
 * What the buyer pays to have one line delivered.
 *
 * - `pickup`: nothing — the buyer collects it from the seller.
 * - `seller` pays: nothing.
 * - `buyer` pays: the listing's flat shipping price. A buyer-paid listing with no price never
 *   reaches here — `validateCheckoutCandidates` rejects it as `shipping_unquoted`, because there
 *   is no rate calculator and charging zero would make the seller pay.
 * - `split`: the listed rate, the same as the cart's estimate (`src/features/cart/utils/cart-totals.ts`)
 *   so the two never disagree. What "split" should mean is an open owner decision; the sell wizard
 *   never writes it, and one seeded listing carries it.
 *
 * Charged once per line, not per unit: several units of one listing go in one parcel.
 */
export function computeLineShippingCents(
  listing: CheckoutListingRow,
  method: FulfillmentMethod = 'shipping',
): number {
  if (method === 'pickup') return 0;
  const price = Math.max(0, listing.shipping_price_cents ?? 0);
  switch (listing.shipping_paid_by) {
    case 'seller':
      return 0;
    case 'split':
    case 'buyer':
      return price;
    default:
      return 0;
  }
}

/** Price one validated candidate. The caller guarantees `listing` is present. */
export function buildCheckoutLine(candidate: CheckoutCandidate): CheckoutLine {
  const listing = candidate.listing!;
  const quantity = Math.max(1, Math.floor(candidate.quantity) || 1);
  // An accepted offer prices one unit, and only ever downward.
  const agreed =
    candidate.agreedPriceCents != null && candidate.agreedPriceCents < listing.price_cents
      ? candidate.agreedPriceCents
      : null;
  const subtotalCents =
    agreed != null ? agreed + listing.price_cents * (quantity - 1) : listing.price_cents * quantity;
  // `validateCheckoutCandidates` rejects a listing that offers neither before it gets here.
  const method = resolveFulfillment(listing, candidate.fulfillmentChoice) ?? 'shipping';
  const shippingCents = computeLineShippingCents(listing, method);

  return {
    cartItemId: candidate.cartItemId,
    listingId: listing.id,
    sellerId: listing.seller_id ?? null,
    shopId: listing.shop_id,
    seller: candidate.seller ?? {
      key: listing.shop_id ? `shop:${listing.shop_id}` : `member:${listing.seller_id}`,
      name: 'Seller',
      href: null,
      avatarUrl: null,
    },
    title: listing.title,
    coverPhotoUrl: listing.cover_photo_url,
    coverFocus: coverFocus(listing),
    unitPriceCents: agreed ?? listing.price_cents,
    priceAtAddCents: candidate.priceAtAddCents,
    quantity,
    subtotalCents,
    shippingCents,
    feeCents: calculateFee(subtotalCents),
    totalCents: subtotalCents + shippingCents,
    fulfillmentMethod: method,
    pickupLocation:
      method === 'pickup'
        ? pickupLocationLabel({
            location_city: listing.location_city ?? null,
            location_state: listing.location_state ?? null,
          })
        : null,
    ...(agreed != null
      ? { agreedPriceCents: agreed, offerId: candidate.agreedOfferId ?? null }
      : {}),
  };
}

/** The checkout-level method: all shipped, all collected, or some of each. */
export function checkoutFulfillment(lines: CheckoutLine[]): CheckoutFulfillment {
  const methods = new Set(lines.map((line) => line.fulfillmentMethod));
  if (methods.size === 1 && methods.has('pickup')) return 'pickup';
  if (methods.has('pickup')) return 'mixed';
  return 'shipping';
}

export function computeCheckoutTotals(lines: CheckoutLine[]): CheckoutTotals {
  return lines.reduce<CheckoutTotals>(
    (totals, line) => ({
      itemCount: totals.itemCount + line.quantity,
      subtotalCents: totals.subtotalCents + line.subtotalCents,
      shippingCents: totals.shippingCents + line.shippingCents,
      totalCents: totals.totalCents + line.totalCents,
    }),
    { itemCount: 0, subtotalCents: 0, shippingCents: 0, totalCents: 0 },
  );
}

/** Lines grouped by seller (shop or member), in first-seen order — the same grouping as the cart. */
export function groupLinesBySeller(lines: CheckoutLine[]): CheckoutSellerGroup[] {
  const groups = new Map<string, CheckoutSellerGroup>();

  for (const line of lines) {
    const existing = groups.get(line.seller.key);
    if (existing) {
      existing.lines.push(line);
      existing.subtotalCents += line.subtotalCents;
      existing.shippingCents += line.shippingCents;
      existing.totalCents += line.totalCents;
    } else {
      groups.set(line.seller.key, {
        seller: line.seller,
        lines: [line],
        subtotalCents: line.subtotalCents,
        shippingCents: line.shippingCents,
        totalCents: line.totalCents,
      });
    }
  }

  return Array.from(groups.values());
}

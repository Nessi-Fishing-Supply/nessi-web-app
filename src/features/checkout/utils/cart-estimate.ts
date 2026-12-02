import { calculateCartTotals } from '@/features/cart/utils/cart-totals';
import { sellerKeyFor } from '@/features/cart/utils/group-cart';
import { resolveFulfillment } from '@/features/listings/utils/fulfillment';
import type { CartItemWithListing } from '@/features/cart/types/cart';

export type CartEstimate = {
  itemCount: number;
  subtotalCents: number;
  /** `null` only when a shipped line has no rate (the cart blocks checkout on that). */
  shippingCents: number | null;
  totalCents: number | null;
};

/**
 * What the address step shows before checkout has started: the totals the cart already showed,
 * from the same arithmetic (`calculateCartTotals`, `resolveFulfillment`). The server recomputes
 * them when checkout starts and the review step shows its numbers, which agree.
 */
export function cartEstimate(items: CartItemWithListing[]): CartEstimate {
  const totals = calculateCartTotals(
    items.map((item) => ({
      sellerKey: sellerKeyFor(item),
      priceCents: item.listing.price_cents,
      offerPriceCents: item.offer_price_cents ?? null,
      quantity: item.quantity ?? 1,
      shippingPaidBy: item.listing.shipping_paid_by,
      shippingPriceCents: item.listing.shipping_price_cents,
      fulfillment: resolveFulfillment(item.listing, item.fulfillment_method),
    })),
  );
  const itemCount = items.reduce((sum, item) => sum + (item.quantity ?? 1), 0);
  if (totals.hasUnknownShipping) {
    return { itemCount, subtotalCents: totals.itemsCents, shippingCents: null, totalCents: null };
  }
  return {
    itemCount,
    subtotalCents: totals.itemsCents,
    shippingCents: totals.shippingCents,
    totalCents: totals.totalCents,
  };
}

/**
 * Whether an open checkout still prices the cart the buyer is looking at. Signing in can merge
 * the account's saved lines into the cart after a checkout was started; resuming that checkout
 * would show (and charge) a different set than the cart now holds, so the page starts afresh.
 */
export function checkoutMatchesCart(
  lines: { listingId: string; quantity: number }[],
  cart: Pick<CartItemWithListing, 'listing_id' | 'quantity'>[],
): boolean {
  if (lines.length !== cart.length) return false;
  const wanted = new Map(cart.map((item) => [item.listing_id, item.quantity ?? 1]));
  return lines.every((line) => wanted.get(line.listingId) === line.quantity);
}

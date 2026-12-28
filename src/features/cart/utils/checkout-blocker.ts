import type { CartItemWithListing } from '@/features/cart/types/cart';
import { getFulfillmentOptions, resolveFulfillment } from '@/features/listings/utils/fulfillment';
import {
  heldByOtherMessage,
  isOnSaleForCart,
  splitHeldLines,
} from '@/features/cart/utils/hold-state';

/**
 * Why the cart cannot go to checkout right now, in words the shopper can act on, or null.
 * Checkout is disabled only for a real reason, and the reason is shown beside the button.
 */
export function getCheckoutBlocker(items: CartItemWithListing[]): string | null {
  if (items.length === 0) return 'Your cart is empty.';
  if (items.some((item) => !isOnSaleForCart(item.listing.status))) {
    return 'An item in your cart is no longer available. Remove it to check out.';
  }
  // Someone else's live checkout hold leaves that line out of the checkout (it stays in the cart);
  // it blocks only when nothing else is left to buy. The shopper's own hold, or a lapsed one, is
  // no hold at all.
  const { buyable, held } = splitHeldLines(items);
  if (buyable.length === 0) {
    return held.length === 1
      ? heldByOtherMessage(held[0].listing.title)
      : 'Every item in your cart is held by another shopper right now. They may come back.';
  }
  if (buyable.some((item) => item.quantity > item.listing.quantity)) {
    return 'An item has fewer available than you chose. Lower its quantity to check out.';
  }
  // Delivery: the same rules checkout applies (`validateCheckoutCandidates`), said before the
  // shopper taps Checkout rather than after.
  for (const item of buyable) {
    const method = resolveFulfillment(item.listing, item.fulfillment_method);
    const title = item.listing.title;
    if (!method) {
      return `${title} isn’t set up for shipping or pickup yet. Message the seller to arrange it.`;
    }
    if (
      method === 'shipping' &&
      item.listing.shipping_paid_by !== 'seller' &&
      !(item.listing.shipping_price_cents && item.listing.shipping_price_cents > 0)
    ) {
      return getFulfillmentOptions(item.listing).pickup
        ? `${title} has no shipping price. Choose local pickup, or message the seller for a quote.`
        : `${title} has no shipping price yet. Message the seller for a quote before checking out.`;
    }
  }
  return null;
}

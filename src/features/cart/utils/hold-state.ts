import { endSentence } from '@/features/shared/utils/sentence';
import type { CartHold } from '@/features/cart/types/cart';

/**
 * Checkout holds, as the cart sees them.
 *
 * A listing in a checkout is `reserved` for 10 minutes. That is not a departure from sale: the
 * shopper whose checkout it is keeps it as a normal line (they may press Back to cart), someone
 * else's live hold shows the line as temporarily held, and a hold whose time is up is no hold at
 * all (the same rule as checkout and the webhook — `src/features/reservations/CLAUDE.md`).
 */

export interface HoldRow {
  reserved_by: string;
  reserved_until: string;
}

/** `viewerId` is null for a guest, who cannot own a checkout: any live hold is someone else's. */
export function cartHoldFor(
  hold: HoldRow | null | undefined,
  viewerId: string | null,
  now: Date = new Date(),
): CartHold {
  if (!hold) return null;
  if (viewerId && hold.reserved_by === viewerId) return 'own';
  return new Date(hold.reserved_until).getTime() > now.getTime() ? 'other' : null;
}

/** Still for sale as far as the cart is concerned: on sale, or held in a checkout. */
export function isOnSaleForCart(status: string): boolean {
  return status === 'active' || status === 'reserved';
}

/** The words for a line someone else is checking out with. */
export const heldByOtherMessage = (title: string) =>
  `${endSentence(`Someone is checking out with ${title}`)} It may come back.`;

/**
 * Another shopper's hold never blocks the rest of the cart: checkout buys the other lines and the
 * held ones stay in the cart (`startCheckout` leaves them out on the server too).
 */
export function splitHeldLines<T extends { hold?: CartHold }>(
  items: T[],
): { buyable: T[]; held: T[] } {
  const buyable: T[] = [];
  const held: T[] = [];
  for (const item of items) (item.hold === 'other' ? held : buyable).push(item);
  return { buyable, held };
}

/** Said beside the Checkout button when some lines will be left out of the checkout. */
export function heldLinesNotice(heldCount: number): string | null {
  if (heldCount <= 0) return null;
  return heldCount === 1
    ? '1 item is held by another shopper and will stay in your cart.'
    : `${heldCount} items are held by another shopper and will stay in your cart.`;
}

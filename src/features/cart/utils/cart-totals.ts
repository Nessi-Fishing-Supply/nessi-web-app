/**
 * The cart's money arithmetic: cents in, cents out.
 *
 * These are estimates. Checkout recomputes authoritative totals on the server from the same
 * listing fields, so this only has to agree with it, not replace it.
 *
 * Rules:
 * - Items cost `priceCents * quantity`, except that an accepted offer (`offerPriceCents`, below the
 *   asking price) prices one unit of its line, as checkout's `buildCheckoutLine` does.
 * - Shipping comes from the listing itself and is charged once per cart line, not once per unit:
 *   a seller ships three of the same lure in one parcel.
 * - `shippingPaidBy === 'seller'` is free, whatever rate is stored.
 * - Any other value (`buyer`, `split`) charges the listed rate. A missing or zero rate means the
 *   seller never set one, so it is unknown rather than free, and is left out of the sum.
 * - A line the buyer collects (`fulfillment: 'pickup'`, resolved by the listings feature's
 *   `resolveFulfillment`) costs nothing to ship and is neither free nor unknown shipping: it is
 *   left out of the shipping state, which is `pickup` only when every line is collected.
 */

export interface CartTotalsLine {
  /** Identifies the seller (or shop) the line ships from; lines sharing it are grouped. */
  sellerKey: string;
  priceCents: number;
  /** One unit's price under the buyer's accepted offer, when one applies. */
  offerPriceCents?: number | null;
  quantity: number;
  shippingPaidBy: string | null;
  shippingPriceCents: number | null;
  /** How the line reaches the buyer; absent means shipped. */
  fulfillment?: 'shipping' | 'pickup' | null;
}

/**
 * - `free`: every line ships free.
 * - `paid`: every line has a known rate, at least one nonzero.
 * - `partial`: some lines have a known rate, some have none.
 * - `unknown`: no line has a rate we can show.
 * - `pickup`: every line is collected in person; nothing ships.
 */
export type ShippingState = 'free' | 'paid' | 'partial' | 'unknown' | 'pickup';

export interface SellerTotals {
  sellerKey: string;
  itemsCents: number;
  shippingCents: number;
  shippingState: ShippingState;
  totalCents: number;
}

export interface CartTotals {
  sellers: SellerTotals[];
  itemsCents: number;
  shippingCents: number;
  /** The whole cart's shipping, in the same terms as a single seller's. */
  shippingState: ShippingState;
  hasUnknownShipping: boolean;
  totalCents: number;
}

/** What a line's items cost: one unit at the offer price when an offer applies, the rest listed. */
export function lineItemsCents(
  line: Pick<CartTotalsLine, 'priceCents' | 'offerPriceCents' | 'quantity'>,
) {
  const offer =
    line.offerPriceCents != null && line.offerPriceCents < line.priceCents
      ? line.offerPriceCents
      : null;
  return offer != null
    ? offer + line.priceCents * (line.quantity - 1)
    : line.priceCents * line.quantity;
}

type LineShipping =
  | { kind: 'free' }
  | { kind: 'rate'; cents: number }
  | { kind: 'unknown' }
  | { kind: 'pickup' };

function lineShipping(line: CartTotalsLine): LineShipping {
  if (line.fulfillment === 'pickup') return { kind: 'pickup' };
  if (line.shippingPaidBy === 'seller') return { kind: 'free' };
  if (line.shippingPriceCents && line.shippingPriceCents > 0) {
    return { kind: 'rate', cents: line.shippingPriceCents };
  }
  return { kind: 'unknown' };
}

export function calculateCartTotals(lines: CartTotalsLine[]): CartTotals {
  const bySeller = new Map<
    string,
    {
      itemsCents: number;
      shippingCents: number;
      free: number;
      rated: number;
      unknown: number;
      pickup: number;
    }
  >();

  for (const line of lines) {
    const acc = bySeller.get(line.sellerKey) ?? {
      itemsCents: 0,
      shippingCents: 0,
      free: 0,
      rated: 0,
      unknown: 0,
      pickup: 0,
    };
    acc.itemsCents += lineItemsCents(line);
    const shipping = lineShipping(line);
    if (shipping.kind === 'free') acc.free += 1;
    else if (shipping.kind === 'rate') {
      acc.rated += 1;
      acc.shippingCents += shipping.cents;
    } else if (shipping.kind === 'pickup') acc.pickup += 1;
    else acc.unknown += 1;
    bySeller.set(line.sellerKey, acc);
  }

  const sellers: SellerTotals[] = [];
  for (const [sellerKey, acc] of bySeller) {
    let shippingState: ShippingState;
    if (acc.pickup > 0 && acc.unknown + acc.rated + acc.free === 0) shippingState = 'pickup';
    else if (acc.unknown > 0 && acc.rated === 0 && acc.free === 0) shippingState = 'unknown';
    else if (acc.unknown > 0) shippingState = 'partial';
    else if (acc.rated > 0) shippingState = 'paid';
    else shippingState = 'free';

    sellers.push({
      sellerKey,
      itemsCents: acc.itemsCents,
      shippingCents: acc.shippingCents,
      shippingState,
      totalCents: acc.itemsCents + acc.shippingCents,
    });
  }

  const itemsCents = sellers.reduce((sum, s) => sum + s.itemsCents, 0);
  const shippingCents = sellers.reduce((sum, s) => sum + s.shippingCents, 0);

  // Sellers whose every line is collected say nothing about the cart's shipping.
  const allStates = sellers.map((s) => s.shippingState);
  const states = allStates.filter((s) => s !== 'pickup');
  const hasUnknownShipping = states.some((s) => s === 'unknown' || s === 'partial');
  let shippingState: ShippingState;
  if (allStates.length > 0 && states.length === 0) shippingState = 'pickup';
  else if (states.every((s) => s === 'free')) shippingState = 'free';
  else if (states.every((s) => s === 'unknown')) shippingState = 'unknown';
  else if (hasUnknownShipping) shippingState = 'partial';
  else shippingState = 'paid';

  return {
    sellers,
    itemsCents,
    shippingCents,
    shippingState,
    hasUnknownShipping,
    totalCents: itemsCents + shippingCents,
  };
}

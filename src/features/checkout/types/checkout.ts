import type { Database } from '@/types/database';
import type { FulfillmentMethod } from '@/features/listings/utils/fulfillment';

/**
 * How a line reaches the buyer: `shipping` or `pickup`. Resolved per line by the listings
 * feature's `resolveFulfillment` (the buyer's cart choice, else the listing's default), so the
 * cart's estimate and these server totals can never disagree about it.
 */
export type { FulfillmentMethod };

/** A whole checkout's method: every line shipped, every line collected, or some of each. */
export type CheckoutFulfillment = FulfillmentMethod | 'mixed';

/** `refunded`: paid, but the payment could not become orders and went back in full. */
export type CheckoutStatus = 'open' | 'completed' | 'expired' | 'canceled' | 'refunded';

/** The listing columns the server prices a checkout from. Read fresh, never from the browser. */
export interface CheckoutListingRow {
  id: string;
  title: string;
  cover_photo_url: string | null;
  /** The cover's focal point; absent on rows read before the columns existed. */
  cover_focal_x?: number | null;
  cover_focal_y?: number | null;
  price_cents: number;
  quantity: number;
  status: Database['public']['Enums']['listing_status'];
  seller_id: string | null;
  shop_id: string | null;
  shipping_paid_by: Database['public']['Enums']['shipping_paid_by'] | null;
  shipping_price_cents: number | null;
  /** Optional so rows read before pickup existed still type-check; missing means no pickup. */
  local_pickup?: boolean;
  location_city?: string | null;
  location_state?: string | null;
  deleted_at: string | null;
}

/** Who a line is bought from, as the review step shows it. */
export interface CheckoutSeller {
  /** `shop:<id>` or `member:<id>` — the grouping key, matching the cart's grouping. */
  key: string;
  name: string;
  href: string | null;
  avatarUrl: string | null;
}

/** One cart row about to be checked out, joined to its current listing row. */
export interface CheckoutCandidate {
  cartItemId: string;
  quantity: number;
  priceAtAddCents: number;
  listing: CheckoutListingRow | null;
  seller: CheckoutSeller | null;
  /** The buyer's per-line choice from the cart (`cart_items.fulfillment_method`); null = default. */
  fulfillmentChoice?: string | null;
  /** An accepted, unexpired, unconsumed offer's amount for one unit (read from `offers`). */
  agreedPriceCents?: number | null;
  /** That offer's id: the order that pays for the line consumes it. */
  agreedOfferId?: string | null;
  /** A block either way between the buyer and the seller (a shop's owner): reported unavailable. */
  tradeBlocked?: boolean;
}

export type CheckoutProblemReason =
  | 'sold'
  | 'unavailable'
  | 'own_listing'
  | 'insufficient_quantity'
  | 'reserved'
  | 'no_delivery'
  | 'shipping_unquoted';

export interface CheckoutProblem {
  cartItemId: string;
  listingId: string;
  title: string;
  reason: CheckoutProblemReason;
  /** For `insufficient_quantity`: how many the seller still has. */
  available?: number;
}

/** A priced line. Every number here was computed on the server from the listing row. */
export interface CheckoutLine {
  cartItemId: string;
  listingId: string;
  /** The member who listed it (recorded on the order); null once they deleted their account. */
  sellerId: string | null;
  /** The seller of record when a shop sold it. */
  shopId: string | null;
  seller: CheckoutSeller;
  title: string;
  coverPhotoUrl: string | null;
  /** Where the cover is framed (percent from the left / top); absent when it is the center. */
  coverFocus?: { x: number; y: number };
  unitPriceCents: number;
  /** What the cart recorded when the item was added, so the review can say a price moved. */
  priceAtAddCents: number;
  quantity: number;
  subtotalCents: number;
  shippingCents: number;
  /** Nessi's fee on this line, taken from the seller's payout — never added to the buyer's total. */
  feeCents: number;
  /** What the buyer pays for this line: subtotal + shipping. Becomes the order's `amount_cents`. */
  totalCents: number;
  fulfillmentMethod: FulfillmentMethod;
  /** For a pickup line: "City, ST" where the seller hands it over. Never a street. */
  pickupLocation?: string | null;
  /** Set when an accepted offer priced one unit of this line below the asking price. */
  agreedPriceCents?: number | null;
  /** The offer that set `agreedPriceCents`; `create_checkout_order()` consumes it. */
  offerId?: string | null;
}

export interface CheckoutTotals {
  itemCount: number;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

export interface CheckoutSellerGroup {
  seller: CheckoutSeller;
  lines: CheckoutLine[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

/** Snapshot of where the order ships. Also the shape stored on every order row. */
export interface ShippingAddressSnapshot {
  name: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  zip: string;
  country: 'US';
  /** For the carrier. Optional; absent on snapshots taken before 2026-12-03. */
  phone?: string | null;
}

/** A checkout as the API returns it to the buyer. */
export interface CheckoutSummary {
  id: string;
  status: CheckoutStatus;
  addressId: string | null;
  /** Null when every line is collected in person — no address is asked for. */
  shippingAddress: ShippingAddressSnapshot | null;
  fulfillmentMethod: CheckoutFulfillment;
  lines: CheckoutLine[];
  groups: CheckoutSellerGroup[];
  totals: CheckoutTotals;
  /** When the inventory hold lapses (ISO). */
  expiresAt: string;
  createdAt: string;
  /**
   * Cart lines left out of this checkout because another shopper holds them (only on the response
   * that started it). They stay in the cart.
   */
  heldBack?: CheckoutProblem[];
}

/** A refunded line: sold to someone else between the hold lapsing and the payment landing. */
export interface RefundedLine {
  listingId: string;
  title: string;
  amountCents: number;
}

export interface CheckoutStatusResponse {
  id: string;
  status: CheckoutStatus;
  /** Stripe's PaymentIntent status when known — `processing`, `succeeded`, `requires_payment_method`… */
  paymentStatus: string | null;
  orders: ConfirmedOrder[];
  refundedLines: RefundedLine[];
  totalCents: number;
  /** What the card was actually charged for: the total less any line refunded at fulfillment. */
  chargedCents: number;
  /** Where the shipped lines go; null when every line is collected. */
  shippingAddress: ShippingAddressSnapshot | null;
}

/** An order the confirmation page lists, filled in from the checkout line it came from. */
export interface ConfirmedOrder {
  id: string;
  listingId: string;
  title: string;
  coverPhotoUrl?: string | null;
  coverFocus?: { x: number; y: number };
  /** The shop's name when a shop sold it, otherwise the member's. */
  sellerName?: string | null;
  sellerHref?: string | null;
  amountCents?: number;
  quantity?: number;
  fulfillmentMethod?: FulfillmentMethod;
  /** "City, ST" for a pickup line; never a street. */
  pickupLocation?: string | null;
}

export interface PaymentStartResponse {
  /** `ready`: confirm with `clientSecret`. `paid`: the payment already went through. */
  state: 'ready' | 'paid';
  clientSecret: string | null;
  amountCents: number;
  expiresAt: string;
  /**
   * `card`: the Stripe Payment Element. `test`: the server runs with `NESSI_TEST_PAYMENTS=1`, so the
   * pay step offers a labeled test payment instead (`POST /api/checkout/[id]/test-payment`). The
   * browser learns the mode only from here — it is never a public env variable.
   */
  mode: 'card' | 'test';
}

/** The outcomes a test payment can be told to have. */
export type { TestPaymentOutcome } from '@/libs/stripe/test-payments';

export interface TestPaymentResponse {
  /** `paid`: orders are made (go to the confirmation). `declined`: try again.
   * `requires_action`: the "bank" wants confirmation — send `complete_authentication`. */
  state: 'paid' | 'declined' | 'requires_action';
  message?: string;
}

export type CheckoutErrorCode =
  | 'unauthorized'
  | 'invalid_request'
  | 'address_required'
  | 'address_not_found'
  | 'empty_cart'
  | 'items_unavailable'
  | 'checkout_not_found'
  | 'checkout_expired'
  | 'checkout_closed'
  | 'payments_not_configured'
  | 'test_payments_off'
  | 'payment_failed'
  | 'server_error';

/** The body of every non-2xx checkout API response. */
export interface CheckoutErrorBody {
  error: string;
  code: CheckoutErrorCode;
  problems?: CheckoutProblem[];
}

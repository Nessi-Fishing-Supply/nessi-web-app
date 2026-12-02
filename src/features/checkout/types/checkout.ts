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
  sellerId: string;
  shopId: string | null;
  seller: CheckoutSeller;
  title: string;
  coverPhotoUrl: string | null;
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
  orders: { id: string; listingId: string; title: string }[];
  refundedLines: RefundedLine[];
  totalCents: number;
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

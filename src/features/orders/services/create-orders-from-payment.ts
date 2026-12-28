import type { PaymentGateway } from '@/libs/stripe/payments';
import type {
  CheckoutLine,
  FulfillmentMethod,
  RefundedLine,
  ShippingAddressSnapshot,
} from '@/features/checkout/types/checkout';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { resolveNotificationsServer } from '@/features/notifications/services/resolve-notifications';
import { settleListingOffersServer } from '@/features/messaging/services/settle-listing-offers';
import { notificationLinks } from '@/features/notifications/utils/notification-links';
import { formatPriceExact } from '@/features/shared/utils/format';
import { soldNextStep } from '@/features/orders/utils/seller-order-status';

/**
 * Turn one succeeded payment into its orders: one order per listing, each with its own amount,
 * fee, shipping and address snapshot.
 *
 * The lines come from the server's `checkouts` row (the PaymentIntent's metadata carries only
 * `checkout_id`), so nothing the browser sent is trusted here either.
 *
 * Idempotent. The `orders` table is UNIQUE on (payment intent, listing), and `createOrder` inserts
 * and settles the listing in one transaction that does nothing on a duplicate, so a replayed or
 * concurrently-delivered webhook can neither duplicate an order nor sell a unit twice. Refunds use a
 * Stripe idempotency key per (payment intent, listing) for the same reason.
 *
 * Failures come in two kinds. A *transient* one (the database or Stripe did not answer) is thrown,
 * so the webhook answers non-2xx and Stripe delivers the event again; processing is idempotent, so
 * the retry finishes the job. A *permanent* one — the charged amount does not match the server's
 * total, or the checkout row is gone — can never succeed on retry: the whole payment is refunded
 * and the checkout closed as `refunded`, which the confirmation page shows.
 */

/** The database refused to sell this listing (sold, removed, short of stock, held by someone else). */
export class ListingUnavailableError extends Error {
  constructor(listingId: string) {
    super(`listing_unavailable: ${listingId}`);
    this.name = 'ListingUnavailableError';
  }
}

export interface FulfillmentCheckout {
  id: string;
  buyerId: string;
  buyerEmail: string;
  /** Null when every line was collected in person. */
  shippingAddress: ShippingAddressSnapshot | null;
  lines: CheckoutLine[];
  totalCents: number;
  status: string;
}

export interface FulfillmentListingState {
  id: string;
  status: string;
  quantity: number;
  deletedAt: string | null;
  /** Who holds a reservation on it, if anyone. */
  reservedBy: string | null;
  /** The reservation's time is up but the sweep has not removed it yet: it holds nothing. */
  holdExpired?: boolean;
}

export interface CreateOrderInput {
  checkoutId: string | null;
  listingId: string;
  buyerId: string;
  buyerEmail: string;
  /** The member who listed it; null when a shop listing outlived their account. */
  sellerId: string | null;
  stripePaymentIntentId: string;
  amountCents: number;
  nessiFeeCents: number;
  shippingCostCents: number;
  quantity: number;
  /** Null on a pickup order: nothing ships, so no address is stored with it. */
  shippingAddress: ShippingAddressSnapshot | null;
  fulfillmentMethod: FulfillmentMethod;
  /** The accepted offer that priced one unit; consumed with the order, refused if already used. */
  offerId?: string | null;
}

export interface OrderFulfillmentStore {
  getCheckout(id: string): Promise<FulfillmentCheckout | null>;
  getOrderListingIds(paymentIntentId: string): Promise<string[]>;
  getListingState(listingId: string): Promise<FulfillmentListingState | null>;
  /**
   * Insert the order and settle the listing atomically. `null` when it already existed. Throws
   * `ListingUnavailableError` when the database refuses the sale.
   */
  createOrder(input: CreateOrderInput): Promise<string | null>;
  /**
   * True when the buyer and the seller (a shop's owner) have blocked each other, either way, since
   * the checkout started. The line is refused and refunded like a line that can no longer be sold.
   */
  isTradeBlocked?(buyerId: string, line: CheckoutLine): Promise<boolean>;
  /** Who to tell about a sale: the shop's Orders staff for a shop listing, else the member. */
  getSellerRecipients?(sellerId: string | null, shopId: string | null): Promise<string[]>;
  completeCheckout(
    id: string,
    result: { paymentIntentId: string; refundedLines: RefundedLine[] },
  ): Promise<void>;
  /** Close a checkout whose payment was refunded in full (status `refunded`). */
  refundCheckout(
    id: string,
    result: { paymentIntentId: string; refundedLines: RefundedLine[] },
  ): Promise<void>;
}

export interface PaidIntent {
  id: string;
  amount: number;
  metadata: Record<string, string | undefined>;
}

export interface FulfillmentResult {
  created: string[];
  alreadyCreated: string[];
  refunded: RefundedLine[];
  /** The whole payment went back: a permanent failure (see the header). */
  refundedInFull?: boolean;
}

/**
 * A line can still be sold when the listing is on sale — `active`, or `reserved` by this buyer or
 * by a hold that has lapsed — with the stock, and no one else holds it live. Holding it is not
 * enough: the seller can sell, archive or delete a held listing, and then it is refunded.
 * `create_checkout_order()` applies the same rule under a row lock, so a change between this read
 * and the insert is refused there (`ListingUnavailableError`).
 */
export function canStillSell(
  state: FulfillmentListingState | null,
  buyerId: string,
  quantity: number,
): boolean {
  if (!state || state.deletedAt) return false;
  if (state.status !== 'active' && state.status !== 'reserved') return false;
  if (state.quantity < quantity) return false;
  const otherLiveHold =
    state.reservedBy !== null && state.reservedBy !== buyerId && !state.holdExpired;
  return !otherLiveHold;
}

async function refundInFull(
  paymentIntent: PaidIntent,
  gateway: PaymentGateway | null,
  reason: string,
): Promise<void> {
  if (!gateway) {
    throw new Error(`Cannot refund ${paymentIntent.id}: payments are not configured`);
  }
  console.error(`payment_intent ${paymentIntent.id}: refunding in full — ${reason}`);
  await gateway.refund({
    paymentIntentId: paymentIntent.id,
    amountCents: paymentIntent.amount,
    idempotencyKey: `refund:${paymentIntent.id}:full`,
    metadata: {
      checkout_id: paymentIntent.metadata.checkout_id ?? '',
      reason: 'fulfillment_failed',
    },
  });
}

export async function fulfillCheckoutPayment({
  paymentIntent,
  store,
  gateway,
}: {
  paymentIntent: PaidIntent;
  store: OrderFulfillmentStore;
  gateway: PaymentGateway | null;
}): Promise<FulfillmentResult> {
  const checkoutId = paymentIntent.metadata.checkout_id;
  if (!checkoutId) {
    throw new Error(`payment_intent ${paymentIntent.id} has no checkout_id`);
  }

  const checkout = await store.getCheckout(checkoutId);
  if (!checkout) {
    // Permanent: there is nothing to make orders from (the buyer's account, and with it the
    // checkout, may have been deleted). The money goes back.
    await refundInFull(paymentIntent, gateway, `checkout ${checkoutId} not found`);
    return { created: [], alreadyCreated: [], refunded: [], refundedInFull: true };
  }

  if (checkout.status === 'refunded') {
    return { created: [], alreadyCreated: [], refunded: [], refundedInFull: true };
  }

  if (paymentIntent.amount !== checkout.totalCents) {
    // Permanent: never invent orders for money that does not match the server's own total.
    await refundInFull(
      paymentIntent,
      gateway,
      `amount ${paymentIntent.amount} does not match checkout total ${checkout.totalCents}`,
    );
    await store.refundCheckout(checkout.id, {
      paymentIntentId: paymentIntent.id,
      refundedLines: checkout.lines.map((line) => ({
        listingId: line.listingId,
        title: line.title,
        amountCents: line.totalCents,
      })),
    });
    return { created: [], alreadyCreated: [], refunded: [], refundedInFull: true };
  }

  const existing = new Set(await store.getOrderListingIds(paymentIntent.id));
  const result: FulfillmentResult = { created: [], alreadyCreated: [], refunded: [] };

  for (const line of checkout.lines) {
    if (existing.has(line.listingId)) {
      result.alreadyCreated.push(line.listingId);
      continue;
    }

    const state = await store.getListingState(line.listingId);
    let orderId: string | null = null;
    let sellable = canStillSell(state, checkout.buyerId, line.quantity);
    // The last line of defense: a block made while the buyer was paying refuses the line.
    if (sellable && store.isTradeBlocked && (await store.isTradeBlocked(checkout.buyerId, line))) {
      sellable = false;
    }

    if (sellable) {
      try {
        orderId = await store.createOrder({
          checkoutId: checkout.id,
          listingId: line.listingId,
          buyerId: checkout.buyerId,
          buyerEmail: checkout.buyerEmail,
          sellerId: line.sellerId,
          stripePaymentIntentId: paymentIntent.id,
          amountCents: line.totalCents,
          nessiFeeCents: line.feeCents,
          shippingCostCents: line.shippingCents,
          quantity: line.quantity,
          // Lines stored before pickup existed carry no method: they were all shipped.
          fulfillmentMethod: line.fulfillmentMethod ?? 'shipping',
          shippingAddress: line.fulfillmentMethod === 'pickup' ? null : checkout.shippingAddress,
          offerId: line.offerId ?? null,
        });
      } catch (error) {
        if (!(error instanceof ListingUnavailableError)) throw error;
        sellable = false;
      }
    }

    if (!sellable) {
      if (!gateway) {
        throw new Error(`Cannot refund ${line.listingId}: payments are not configured`);
      }
      await gateway.refund({
        paymentIntentId: paymentIntent.id,
        amountCents: line.totalCents,
        idempotencyKey: `refund:${paymentIntent.id}:${line.listingId}`,
        metadata: { checkout_id: checkout.id, listing_id: line.listingId, reason: 'unavailable' },
      });
      result.refunded.push({
        listingId: line.listingId,
        title: line.title,
        amountCents: line.totalCents,
      });
      continue;
    }

    if (orderId) {
      result.created.push(line.listingId);
      if (line.offerId && line.agreedPriceCents != null) {
        await settleOfferNotifications({
          offerId: line.offerId,
          buyerId: checkout.buyerId,
          orderId,
          title: line.title,
          amountCents: line.agreedPriceCents,
        });
      }
      // Sold out: every other open offer on it (another buyer's accepted price, a pending offer)
      // can no longer happen, and its notifications stop promising a checkout.
      const after = await store.getListingState(line.listingId).catch(() => null);
      if (after?.status === 'sold') {
        await settleListingOffersServer(line.listingId, 'sold', { buyerId: checkout.buyerId });
      }
      const recipients = store.getSellerRecipients
        ? await store.getSellerRecipients(line.sellerId, line.shopId ?? null)
        : line.sellerId
          ? [line.sellerId]
          : [];
      for (const userId of recipients) {
        dispatchNotification({
          userId,
          type: 'item_sold',
          title: line.shopId ? `${line.seller.name} Made a Sale` : 'You Made a Sale',
          body: `${line.title} sold for ${formatPriceExact(line.subtotalCents)}. ${soldNextStep(line.fulfillmentMethod ?? 'shipping')}`,
          data: { order_id: orderId, listing_id: line.listingId },
          link: notificationLinks.sellerOrder(orderId),
        });
      }
    } else result.alreadyCreated.push(line.listingId);
  }

  await store.completeCheckout(checkout.id, {
    paymentIntentId: paymentIntent.id,
    refundedLines: result.refunded,
  });

  return result;
}

/** Every notification an offer can leave behind, on either side. */
const OFFER_NOTIFICATION_TYPES = ['offer_received', 'offer_countered', 'offer_accepted'] as const;

/**
 * An order placed at an accepted offer ends the offer: its notifications stop saying "accepted"
 * (with a checkout clock) and say what happened, each linking to its side of the order. The buyer's
 * read "Bought at $X"; the seller's, or the shop staff's, "Sold at $X". Never throws.
 */
async function settleOfferNotifications(input: {
  offerId: string;
  buyerId: string;
  orderId: string;
  title: string;
  amountCents: number;
}) {
  const amount = formatPriceExact(input.amountCents);
  const types = [...OFFER_NOTIFICATION_TYPES];
  await resolveNotificationsServer(
    { types, offerId: input.offerId, userId: input.buyerId },
    {
      body: `${input.title}. Bought at ${amount}.`,
      link: notificationLinks.buyerOrder(input.orderId),
    },
  );
  await resolveNotificationsServer(
    { types, offerId: input.offerId, excludeUserId: input.buyerId },
    {
      body: `${input.title}. Sold at ${amount}.`,
      link: notificationLinks.sellerOrder(input.orderId),
    },
  );
}

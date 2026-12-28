import type { PaymentGateway, PaymentIntentSnapshot } from '@/libs/stripe/payments';
import { isTestPaymentGateway, type TestPaymentOutcome } from '@/libs/stripe/test-payments';
import type { ReservationResult } from '@/features/reservations/types/reservation';
import { CheckoutError } from '@/features/checkout/services/errors';
import {
  checkoutFulfillment,
  computeCheckoutTotals,
  groupLinesBySeller,
} from '@/features/checkout/services/totals';
import { validateCheckoutCandidates } from '@/features/checkout/services/validate-items';
import { countLabel } from '@/features/shared/utils/format';
import type {
  CheckoutCandidate,
  CheckoutFulfillment,
  CheckoutLine,
  CheckoutListingRow,
  CheckoutProblem,
  CheckoutStatus,
  CheckoutStatusResponse,
  CheckoutSummary,
  PaymentStartResponse,
  RefundedLine,
  TestPaymentResponse,
  ShippingAddressSnapshot,
} from '@/features/checkout/types/checkout';

/**
 * Checkout orchestration. Every dependency — the database, inventory holds and Stripe — comes in
 * through `CheckoutDeps`, so the rules here are tested against fakes and the API routes wire the
 * real ones (`createCheckoutDeps` in `checkout-deps.ts`).
 *
 * Money: the browser sends an address id (none when every line is collected) and nothing else;
 * each line's shipping-or-pickup choice was saved on its cart row. Lines and totals are computed here from
 * the listing rows at the moment the checkout starts, stored on the `checkouts` row, and the
 * PaymentIntent is created for exactly that stored total.
 */

export interface CheckoutRecord {
  id: string;
  buyerId: string;
  buyerEmail: string;
  status: CheckoutStatus;
  addressId: string | null;
  shippingAddress: ShippingAddressSnapshot | null;
  fulfillmentMethod: CheckoutFulfillment;
  lines: CheckoutLine[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  paymentIntentId: string | null;
  expiresAt: string;
  createdAt: string;
  refundedLines: RefundedLine[];
}

export type NewCheckoutRecord = Omit<
  CheckoutRecord,
  'id' | 'paymentIntentId' | 'createdAt' | 'refundedLines'
>;

export interface SavedAddress {
  id: string;
  recipient_name?: string | null;
  phone?: string | null;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  zip: string;
}

export interface CheckoutRepository {
  getAddress(buyerId: string, addressId: string): Promise<SavedAddress | null>;
  getBuyerName(buyerId: string): Promise<string>;
  loadCandidates(buyerId: string): Promise<CheckoutCandidate[]>;
  insertCheckout(row: NewCheckoutRecord): Promise<CheckoutRecord>;
  getCheckout(buyerId: string, id: string): Promise<CheckoutRecord | null>;
  listOpenCheckouts(buyerId: string): Promise<CheckoutRecord[]>;
  updateCheckout(
    id: string,
    patch: Partial<Pick<CheckoutRecord, 'status' | 'paymentIntentId' | 'expiresAt'>>,
  ): Promise<void>;
  getOrdersForCheckout(id: string): Promise<{ id: string; listingId: string; title: string }[]>;
  getListingRows(ids: string[]): Promise<CheckoutListingRow[]>;
  /** The listings this buyer may not buy: a block either way with the seller (a shop's owner). */
  blockedListingIds?(buyerId: string, rows: CheckoutListingRow[]): Promise<Set<string>>;
}

export interface InventoryHolds {
  reserve(buyerId: string, listingIds: string[]): Promise<ReservationResult>;
  release(buyerId: string, listingIds: string[]): Promise<void>;
  /** Extends every hold once; returns the new earliest expiry, or null when none could be. */
  extend(buyerId: string, listingIds: string[]): Promise<string | null>;
  /** Release every lapsed hold, everyone's (best effort; the sweep also runs on a schedule). */
  sweepExpired?(): Promise<void>;
}

export interface CheckoutDeps {
  repo: CheckoutRepository;
  holds: InventoryHolds;
  gateway: PaymentGateway | null;
  /**
   * Turn a succeeded payment into its orders now — the same idempotent work as the
   * `payment_intent.succeeded` webhook. Sets `record.status` to where it ended (`completed`, or
   * `refunded` on a permanent failure); throws on a transient one.
   */
  fulfillPayment?: (record: CheckoutRecord, intent: PaymentIntentSnapshot) => Promise<void>;
  now?: () => Date;
}

/** PaymentIntent states where money has moved or is moving — a checkout in one is never undone. */
const PAYMENT_IN_FLIGHT = new Set(['processing', 'succeeded', 'requires_capture']);

const now = (deps: CheckoutDeps) => (deps.now ? deps.now() : new Date());

/** What the browser sees of a checkout (`GET /api/checkout`, and the page's prefetch). */
export function toSummary(record: CheckoutRecord): CheckoutSummary {
  return {
    id: record.id,
    status: record.status,
    addressId: record.addressId,
    shippingAddress: record.shippingAddress,
    fulfillmentMethod: record.fulfillmentMethod,
    lines: record.lines,
    groups: groupLinesBySeller(record.lines),
    totals: computeCheckoutTotals(record.lines),
    expiresAt: record.expiresAt,
    createdAt: record.createdAt,
  };
}

const listingIdsOf = (record: CheckoutRecord) => record.lines.map((line) => line.listingId);

async function paymentIntentOf(
  deps: CheckoutDeps,
  record: CheckoutRecord,
): Promise<PaymentIntentSnapshot | null> {
  if (!record.paymentIntentId || !deps.gateway) return null;
  try {
    return await deps.gateway.retrievePaymentIntent(record.paymentIntentId);
  } catch {
    return null;
  }
}

async function paymentStatus(deps: CheckoutDeps, record: CheckoutRecord): Promise<string | null> {
  return (await paymentIntentOf(deps, record))?.status ?? null;
}

/** End an open checkout: cancel its PaymentIntent (when still cancelable) and drop its holds. */
async function closeCheckout(
  deps: CheckoutDeps,
  record: CheckoutRecord,
  status: 'expired' | 'canceled',
): Promise<void> {
  if (record.paymentIntentId && deps.gateway) {
    try {
      await deps.gateway.cancelPaymentIntent(record.paymentIntentId);
    } catch (error) {
      console.error(`[checkout] could not cancel ${record.paymentIntentId}:`, error);
    }
  }
  await deps.holds.release(record.buyerId, listingIdsOf(record));
  await deps.repo.updateCheckout(record.id, { status });
  record.status = status;
}

/**
 * Expire an open checkout whose hold has lapsed — unless its payment is already in flight, in
 * which case the webhook owns it from here.
 */
async function settleIfLapsed(deps: CheckoutDeps, record: CheckoutRecord): Promise<void> {
  if (record.status !== 'open') return;
  if (new Date(record.expiresAt).getTime() > now(deps).getTime()) return;
  const status = await paymentStatus(deps, record);
  if (status && PAYMENT_IN_FLIGHT.has(status)) return;
  await closeCheckout(deps, record, 'expired');
}

async function requireCheckout(
  deps: CheckoutDeps,
  buyerId: string,
  id: string,
): Promise<CheckoutRecord> {
  const record = await deps.repo.getCheckout(buyerId, id);
  if (!record) {
    throw new CheckoutError('checkout_not_found', 404, 'That checkout was not found.');
  }
  return record;
}

const RESERVATION_REASON: Record<
  ReservationResult['failed'][number]['reason'],
  CheckoutProblem['reason']
> = {
  already_reserved: 'reserved',
  sold: 'sold',
  not_active: 'unavailable',
};

// ---------- Start ----------

export async function startCheckout(
  deps: CheckoutDeps,
  input: { buyerId: string; buyerEmail: string; addressId: string | null },
): Promise<CheckoutSummary> {
  const { buyerId, buyerEmail, addressId } = input;

  const address = addressId ? await deps.repo.getAddress(buyerId, addressId) : null;
  if (addressId && !address) {
    throw new CheckoutError('address_not_found', 400, 'Choose one of your saved addresses.');
  }

  // One checkout at a time. An earlier one is replaced — unless its payment is already moving.
  for (const open of await deps.repo.listOpenCheckouts(buyerId)) {
    const intent = await paymentIntentOf(deps, open);
    const status = intent?.status ?? null;
    // Paid, but its orders never arrived (the webhook failed, or has not landed yet): finish it
    // here, idempotently, rather than refusing every new checkout until someone notices.
    if (intent && status === 'succeeded' && deps.fulfillPayment) {
      try {
        await deps.fulfillPayment(open, intent);
      } catch (error) {
        console.error(`[checkout] could not fulfill paid checkout ${open.id}:`, error);
      }
      if ((open.status as CheckoutStatus) !== 'open') continue;
    }
    if (status && PAYMENT_IN_FLIGHT.has(status)) {
      throw new CheckoutError(
        'checkout_closed',
        409,
        'Your last payment is still going through. Give it a minute, then check your orders.',
      );
    }
    await closeCheckout(deps, open, 'canceled');
  }

  // Lapsed holds go back on sale before the cart is checked and held — validation reads listing
  // status, and the scheduled sweep may lag. (`try_reserve_listing` also ignores a lapsed hold.)
  if (deps.holds.sweepExpired) {
    try {
      await deps.holds.sweepExpired();
    } catch (error) {
      console.error('[checkout] could not sweep lapsed holds:', error);
    }
  }

  const candidates = await deps.repo.loadCandidates(buyerId);
  if (candidates.length === 0) {
    throw new CheckoutError('empty_cart', 400, 'Your cart is empty.');
  }

  const validated = validateCheckoutCandidates(buyerId, candidates);
  // Another shopper's live hold leaves that line out of this checkout — it stays in the cart and
  // may come back — rather than blocking everything else. Any other problem still rejects.
  const heldBack = validated.problems.filter((p) => p.reason === 'reserved');
  const problems = validated.problems.filter((p) => p.reason !== 'reserved');
  if (problems.length > 0) {
    throw new CheckoutError(
      'items_unavailable',
      409,
      'Some items in your cart cannot be bought right now.',
      problems,
    );
  }
  if (validated.lines.length === 0) {
    throw new CheckoutError(
      'items_unavailable',
      409,
      'Everything in your cart is held by another shopper right now.',
      heldBack,
    );
  }

  // Pickup lines need no address; one shipped line does. Checked before anything is held.
  if (!address && validated.lines.some((line) => line.fulfillmentMethod === 'shipping')) {
    throw new CheckoutError('address_required', 400, 'Choose where to ship your order.');
  }

  const reservation = await deps.holds.reserve(
    buyerId,
    validated.lines.map((line) => line.listingId),
  );
  const byId = new Map(validated.lines.map((line) => [line.listingId, line]));
  const toProblem = (failure: ReservationResult['failed'][number]): CheckoutProblem => ({
    cartItemId: byId.get(failure.listingId)?.cartItemId ?? '',
    listingId: failure.listingId,
    title: byId.get(failure.listingId)?.title ?? 'An item in your cart',
    reason: RESERVATION_REASON[failure.reason],
  });

  // Lost a race for a hold: the same as a hold seen above — leave the line out. A line that sold
  // or went off sale in the meantime still rejects the checkout.
  const lostRace = reservation.failed.filter((f) => f.reason === 'already_reserved');
  const gone = reservation.failed.filter((f) => f.reason !== 'already_reserved');
  if (gone.length > 0 || reservation.reserved.length === 0) {
    await deps.holds.release(
      buyerId,
      reservation.reserved.map((r) => r.listingId),
    );
    throw new CheckoutError(
      'items_unavailable',
      409,
      'Some items in your cart cannot be bought right now.',
      (gone.length > 0 ? gone : reservation.failed).map(toProblem),
    );
  }
  heldBack.push(...lostRace.map(toProblem));
  const heldIds = new Set(lostRace.map((f) => f.listingId));
  const lines = validated.lines.filter((line) => !heldIds.has(line.listingId));

  const expiresAt = reservation.reserved.map((r) => r.reservedUntil).sort()[0];
  const totals = computeCheckoutTotals(lines);

  const record = await deps.repo.insertCheckout({
    buyerId,
    buyerEmail,
    status: 'open',
    addressId: address?.id ?? null,
    shippingAddress: address
      ? {
          // The address's recipient; older rows have none and ship to the account holder.
          name: address.recipient_name?.trim() || (await deps.repo.getBuyerName(buyerId)),
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          zip: address.zip,
          country: 'US',
          phone: address.phone ?? null,
        }
      : null,
    fulfillmentMethod: checkoutFulfillment(lines),
    lines,
    subtotalCents: totals.subtotalCents,
    shippingCents: totals.shippingCents,
    totalCents: totals.totalCents,
    expiresAt,
  });

  return heldBack.length > 0 ? { ...toSummary(record), heldBack } : toSummary(record);
}

// ---------- Read ----------

/** The buyer's open checkout, so a reload resumes it. A lapsed one comes back `expired`, once. */
export async function getCurrentCheckout(
  deps: CheckoutDeps,
  buyerId: string,
): Promise<CheckoutSummary | null> {
  const open = await deps.repo.listOpenCheckouts(buyerId);
  const latest = open[open.length - 1];
  if (!latest) return null;
  await settleIfLapsed(deps, latest);
  return toSummary(latest);
}

// ---------- Abandon ----------

export async function abandonCheckout(
  deps: CheckoutDeps,
  buyerId: string,
  id: string,
): Promise<void> {
  const record = await requireCheckout(deps, buyerId, id);
  if (record.status !== 'open') return;
  const status = await paymentStatus(deps, record);
  if (status && PAYMENT_IN_FLIGHT.has(status)) {
    throw new CheckoutError('checkout_closed', 409, 'This payment is already going through.');
  }
  await closeCheckout(deps, record, 'canceled');
}

// ---------- Pay ----------

/**
 * A hold stops other buyers, not the seller: a held listing can still be marked sold, archived or
 * deleted, and either side can block the other. Before the card form appears, every line is
 * checked against its listing row again.
 */
async function findLapsedLines(
  deps: CheckoutDeps,
  record: CheckoutRecord,
): Promise<CheckoutProblem[]> {
  const rows = await deps.repo.getListingRows(listingIdsOf(record));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const problems: CheckoutProblem[] = [];
  // A block made after the checkout started (either way) ends it like a listing that went away.
  const blocked = (await deps.repo.blockedListingIds?.(record.buyerId, rows)) ?? new Set();

  for (const line of record.lines) {
    const row = byId.get(line.listingId);
    const base = { cartItemId: line.cartItemId, listingId: line.listingId, title: line.title };
    if (!row || row.deleted_at || blocked.has(line.listingId)) {
      problems.push({ ...base, reason: 'unavailable' });
    } else if (row.status === 'sold') {
      problems.push({ ...base, reason: 'sold' });
    } else if (row.status !== 'reserved' && row.status !== 'active') {
      problems.push({ ...base, reason: 'unavailable' });
    } else if (row.quantity < line.quantity) {
      problems.push({ ...base, reason: 'insufficient_quantity', available: row.quantity });
    }
  }
  return problems;
}

export async function startPayment(
  deps: CheckoutDeps,
  buyerId: string,
  id: string,
): Promise<PaymentStartResponse> {
  const record = await requireCheckout(deps, buyerId, id);
  const { gateway } = deps;
  const mode: PaymentStartResponse['mode'] = isTestPaymentGateway(gateway) ? 'test' : 'card';

  if (record.status === 'completed') {
    return {
      state: 'paid',
      clientSecret: null,
      amountCents: record.totalCents,
      expiresAt: record.expiresAt,
      mode,
    };
  }
  if (record.status !== 'open') {
    throw new CheckoutError(
      record.status === 'expired' ? 'checkout_expired' : 'checkout_closed',
      410,
      'This checkout has ended. Start again from your cart.',
    );
  }

  const lapsedLines = await findLapsedLines(deps, record);
  if (lapsedLines.length > 0) {
    await closeCheckout(deps, record, 'canceled');
    throw new CheckoutError(
      'items_unavailable',
      409,
      'Something in your order changed. Nothing was charged.',
      lapsedLines,
    );
  }

  if (!gateway) {
    throw new CheckoutError(
      'payments_not_configured',
      503,
      'Card payments are not set up in this environment.',
    );
  }

  await settleIfLapsed(deps, record);
  if ((record.status as CheckoutStatus) === 'expired') {
    throw new CheckoutError(
      'checkout_expired',
      410,
      'Your hold on these items ended, so they went back on sale. Start again to check out.',
    );
  }

  if (record.paymentIntentId) {
    const existing = await gateway.retrievePaymentIntent(record.paymentIntentId);
    if (PAYMENT_IN_FLIGHT.has(existing.status)) {
      return {
        state: 'paid',
        clientSecret: null,
        amountCents: record.totalCents,
        expiresAt: record.expiresAt,
        mode,
      };
    }
    if (existing.status !== 'canceled' && existing.amountCents === record.totalCents) {
      return {
        state: 'ready',
        clientSecret: existing.clientSecret,
        amountCents: record.totalCents,
        expiresAt: record.expiresAt,
        mode,
      };
    }
  }

  const intent = await gateway.createPaymentIntent({
    amountCents: record.totalCents,
    // Replacing a canceled intent needs a fresh key, or Stripe hands the canceled one back.
    idempotencyKey: `checkout:${record.id}:payment-intent${
      record.paymentIntentId ? `:after:${record.paymentIntentId}` : ''
    }`,
    metadata: {
      checkout_id: record.id,
      buyer_id: record.buyerId,
      listing_count: String(record.lines.length),
    },
    receiptEmail: record.buyerEmail,
    description: `Nessi order — ${countLabel(record.lines.length, 'item')}`,
    transferGroup: `checkout_${record.id}`,
  });

  // Typing a card takes time: give the hold its one extension now.
  const extended = await deps.holds.extend(buyerId, listingIdsOf(record));
  const expiresAt = extended ?? record.expiresAt;

  await deps.repo.updateCheckout(record.id, { paymentIntentId: intent.id, expiresAt });

  return {
    state: 'ready',
    clientSecret: intent.clientSecret,
    amountCents: record.totalCents,
    expiresAt,
    mode,
  };
}

// ---------- Test payment (NESSI_TEST_PAYMENTS=1 only) ----------

/**
 * Pay a checkout with the local test provider. Only reachable when `deps.gateway` is the test
 * gateway, which `getPaymentGateway()` returns only while the switch is honored.
 *
 * A success runs `deps.fulfillPayment` — the same idempotent work the `payment_intent.succeeded`
 * webhook does (orders, stock, cart cleanup, refunds for lines that can no longer be sold) — so
 * the confirmation page and the orders behave exactly as after a real card payment.
 */
export async function confirmTestPayment(
  deps: CheckoutDeps,
  buyerId: string,
  id: string,
  outcome: TestPaymentOutcome,
): Promise<TestPaymentResponse> {
  const { gateway } = deps;
  if (!isTestPaymentGateway(gateway)) {
    throw new CheckoutError('test_payments_off', 404, 'Test payments are not available here.');
  }
  const record = await requireCheckout(deps, buyerId, id);
  if (record.status === 'completed') return { state: 'paid' };
  if (record.status !== 'open') {
    throw new CheckoutError(
      record.status === 'expired' ? 'checkout_expired' : 'checkout_closed',
      410,
      'This checkout has ended. Start again from your cart.',
    );
  }
  if (!record.paymentIntentId) {
    throw new CheckoutError('invalid_request', 409, 'Open the payment step first.');
  }

  await settleIfLapsed(deps, record);
  if ((record.status as CheckoutStatus) === 'expired') {
    throw new CheckoutError(
      'checkout_expired',
      410,
      'Your hold on these items ended, so they went back on sale. Start again to check out.',
    );
  }

  let intent;
  try {
    intent = await gateway.confirm(record.paymentIntentId, outcome);
  } catch {
    throw new CheckoutError(
      'payment_failed',
      409,
      'That test payment step does not apply right now. Start the payment again.',
    );
  }

  if (intent.status === 'requires_action') return { state: 'requires_action' };
  if (intent.status !== 'succeeded') {
    return { state: 'declined', message: intent.declineMessage ?? 'The test payment failed.' };
  }

  if (!deps.fulfillPayment) throw new Error('Checkout deps have no fulfillPayment');
  await deps.fulfillPayment(record, intent);
  return { state: 'paid' };
}

// ---------- Status (confirmation page) ----------

export async function getCheckoutStatus(
  deps: CheckoutDeps,
  buyerId: string,
  id: string,
): Promise<CheckoutStatusResponse> {
  const record = await requireCheckout(deps, buyerId, id);
  const [orders, status] = await Promise.all([
    deps.repo.getOrdersForCheckout(record.id),
    record.status === 'completed' ? Promise.resolve('succeeded') : paymentStatus(deps, record),
  ]);
  // The confirmation names what was bought, from whom, for how much and how it arrives: all of it
  // is on the checkout line the order was created from.
  const lineFor = new Map(record.lines.map((line) => [line.listingId, line]));
  const refundedCents = record.refundedLines.reduce((sum, line) => sum + line.amountCents, 0);
  return {
    id: record.id,
    status: record.status,
    paymentStatus: status,
    orders: orders.map((order) => {
      const line = lineFor.get(order.listingId);
      if (!line) return order;
      return {
        ...order,
        coverPhotoUrl: line.coverPhotoUrl,
        coverFocus: line.coverFocus,
        sellerName: line.seller?.name ?? null,
        sellerHref: line.seller?.href ?? null,
        amountCents: line.totalCents,
        quantity: line.quantity,
        fulfillmentMethod: line.fulfillmentMethod,
        pickupLocation: line.pickupLocation ?? null,
      };
    }),
    refundedLines: record.refundedLines,
    totalCents: record.totalCents,
    chargedCents: record.totalCents - refundedCents,
    shippingAddress: record.shippingAddress,
  };
}

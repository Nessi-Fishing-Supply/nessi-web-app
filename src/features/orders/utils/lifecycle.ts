import type { OrderStatus } from '@/features/orders/types/order';

/**
 * The escrow lifecycle's rules in one place — what `/buying`, the buyer-protection block and the
 * delivered email promise: the payment is held until the gear arrives; the buyer has 3 days after
 * delivery to check it; accepting releases at once; silence releases when the 3 days are up.
 *
 * `delivered` IS the check window: it starts when the buyer says it arrived, or — with no carrier
 * tracking yet — when the auto-deliver cron assumes so 30 days after shipping. `verification` is
 * kept as a releasable status for any row that carries it, but nothing writes it.
 */

export const VERIFICATION_WINDOW_DAYS = 3;
export const AUTO_DELIVER_AFTER_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export const RELEASABLE_STATUSES: OrderStatus[] = ['delivered', 'verification'];

/** The update that marks an order delivered and opens the check window. */
export function deliveredUpdate(now: Date = new Date()) {
  return {
    status: 'delivered' as const,
    delivered_at: now.toISOString(),
    verification_deadline: new Date(
      now.getTime() + VERIFICATION_WINDOW_DAYS * DAY_MS,
    ).toISOString(),
  };
}

/**
 * The buyer can say "it arrived" once the seller has shipped — or, for a local-pickup order
 * (nothing ships), as soon as it is paid: the handover is arranged by message and the buyer
 * confirms receipt with the same action.
 */
export function canBuyerConfirmDelivery(status: string, method: string = 'shipping'): boolean {
  if (method === 'pickup') return status === 'paid' || status === 'shipped';
  return status === 'shipped';
}

/** The statuses a buyer can accept from — what the escrow claim's conditional UPDATE allows. */
export function buyerAcceptStatuses(method: string = 'shipping'): string[] {
  const statuses = ['shipped', 'delivered', 'verification'];
  return method === 'pickup' ? ['paid', ...statuses] : statuses;
}

/** The buyer can accept ("arrived as described", releasing payment) from shipment onward. */
export function canBuyerAccept(status: string, method: string = 'shipping'): boolean {
  return buyerAcceptStatuses(method).includes(status);
}

/**
 * The seller can say a pickup order was handed over ("Mark as picked up") while it is paid. It
 * applies `deliveredUpdate()`: the buyer gets the same 3-day window to raise a problem, and the
 * auto-release cron pays the seller when it ends. Without it, a pickup order whose buyer never
 * confirms has nothing to move it.
 */
export function canSellerMarkPickedUp(status: string, method: string): boolean {
  return method === 'pickup' && status === 'paid';
}

/**
 * Whether the auto-deliver cron assumes the gear arrived: a shipped order 30 days after shipping,
 * and — so a pickup order neither party advanced is never held forever — a pickup order still
 * `paid` 30 days after payment. Both then get the 3-day window and the "delivered" email.
 */
export function isAutoDeliverable(
  order: {
    status: string;
    fulfillment_method: string | null;
    shipped_at: string | null;
    created_at: string;
  },
  now: Date = new Date(),
): boolean {
  const cutoff = now.getTime() - AUTO_DELIVER_AFTER_DAYS * DAY_MS;
  if (order.status === 'shipped') {
    return order.shipped_at !== null && new Date(order.shipped_at).getTime() < cutoff;
  }
  return (
    order.status === 'paid' &&
    order.fulfillment_method === 'pickup' &&
    new Date(order.created_at).getTime() < cutoff
  );
}

/** The update for an accepted order. Accepting from `shipped` also records the delivery. */
export function acceptUpdate(order: { delivered_at: string | null }, now: Date = new Date()) {
  const at = now.toISOString();
  return {
    status: 'released' as const,
    escrow_status: 'released' as const,
    buyer_accepted_at: at,
    released_at: at,
    ...(order.delivered_at ? {} : { delivered_at: at }),
  };
}

/** Whether the auto-release cron should pay the seller now. */
export function isReleasable(
  order: {
    status: string;
    escrow_status: string;
    buyer_accepted_at: string | null;
    verification_deadline: string | null;
  },
  now: Date = new Date(),
): boolean {
  return (
    (RELEASABLE_STATUSES as string[]).includes(order.status) &&
    order.escrow_status === 'held' &&
    order.buyer_accepted_at === null &&
    order.verification_deadline !== null &&
    new Date(order.verification_deadline).getTime() < now.getTime()
  );
}

/**
 * Reporting a problem ("Report a problem" on the buyer's order). It is the 3-day promise made
 * real: from shipment (or, for pickup, payment) until the check window closes, never once the
 * money has moved. A report freezes the order (`disputed` / `disputed`), which every release path
 * refuses, and the team resolves it by hand — there is no admin UI, so no code refunds or
 * releases a reported order.
 */
export const PROBLEM_REASONS = [
  { value: 'not_as_described', label: 'Not as described' },
  { value: 'damaged', label: 'Arrived damaged' },
  { value: 'wrong_item', label: 'Wrong item' },
  { value: 'never_arrived', label: 'Never arrived' },
  { value: 'not_shipped', label: 'Seller hasn’t shipped' },
  { value: 'other', label: 'Something else' },
] as const;

export type ProblemReason = (typeof PROBLEM_REASONS)[number]['value'];

export function isProblemReason(value: unknown): value is ProblemReason {
  return PROBLEM_REASONS.some((reason) => reason.value === value);
}

/** The description the buyer must give: enough to act on, short enough to read. */
export const PROBLEM_DESCRIPTION_MIN = 10;
export const PROBLEM_DESCRIPTION_MAX = 2000;

/**
 * The statuses an item report ("not as described", "damaged", …) may freeze: once the buyer could
 * have the item. A shipped order from shipment; a pickup order only after the handover (the buyer
 * confirmed collecting it, or the seller marked it picked up), never while it is still awaiting
 * pickup. `open_order_dispute()` applies the same rule itself (migration 20261203000800); the
 * caller passes nothing but the reason.
 */
export function problemReportStatuses(method: string = 'shipping'): string[] {
  return method === 'pickup'
    ? ['delivered', 'verification']
    : ['shipped', 'delivered', 'verification'];
}

export function canBuyerReportProblem(
  order: {
    status: string;
    escrow_status: string;
    fulfillment_method: string | null;
    verification_deadline: string | null;
  },
  now: Date = new Date(),
): boolean {
  if (order.escrow_status !== 'held') return false;
  if (!problemReportStatuses(order.fulfillment_method ?? 'shipping').includes(order.status)) {
    return false;
  }
  if (order.status === 'shipped') return true;
  return (
    order.verification_deadline !== null &&
    new Date(order.verification_deadline).getTime() > now.getTime()
  );
}

/** The update a report applies: order and escrow frozen together, as a card dispute does. */
export function disputeUpdate() {
  return { status: 'disputed' as const, escrow_status: 'disputed' as const };
}

/**
 * The seller never ships. Without this a paid order whose seller goes quiet is a dead end: the
 * item reasons open only once it ships, and the auto-deliver cron counts from shipment. After a
 * fair wait (5 days for a shipped order, 7 for a pickup, which needs two diaries to line up) the
 * buyer can report it; that freezes the order like any other report and the team refunds it.
 */
export const NOT_SHIPPED_REPORT_AFTER_DAYS = { shipping: 5, pickup: 7 } as const;

/** The moment "Seller hasn't shipped" becomes reportable. The order page states it from day one. */
export function notShippedReportOpensAt(order: {
  created_at: string;
  fulfillment_method: string | null;
}): Date {
  const wait =
    order.fulfillment_method === 'pickup'
      ? NOT_SHIPPED_REPORT_AFTER_DAYS.pickup
      : NOT_SHIPPED_REPORT_AFTER_DAYS.shipping;
  return new Date(new Date(order.created_at).getTime() + wait * DAY_MS);
}

export function canBuyerReportNotShipped(
  order: {
    status: string;
    escrow_status: string;
    fulfillment_method: string | null;
    created_at: string;
  },
  now: Date = new Date(),
): boolean {
  return (
    order.status === 'paid' &&
    order.escrow_status === 'held' &&
    notShippedReportOpensAt(order).getTime() <= now.getTime()
  );
}

export type ProblemReasonOption = { value: ProblemReason; label: string };

/**
 * The reasons the report form offers for this order right now. Item reasons follow
 * `canBuyerReportProblem`; "not shipped" follows `canBuyerReportNotShipped`, and on a pickup order
 * reads as the pickup it is ("never arrived" means nothing there).
 */
export function availableProblemReasons(
  order: {
    status: string;
    escrow_status: string;
    fulfillment_method: string | null;
    verification_deadline: string | null;
    created_at: string;
  },
  now: Date = new Date(),
): ProblemReasonOption[] {
  const isPickup = order.fulfillment_method === 'pickup';
  const itemReasons = canBuyerReportProblem(order, now);
  const notShipped = canBuyerReportNotShipped(order, now);
  const options: ProblemReasonOption[] = [];
  for (const reason of PROBLEM_REASONS) {
    if (reason.value === 'not_shipped') {
      if (notShipped) {
        options.push({
          value: reason.value,
          label: isPickup ? 'Seller hasn’t arranged the pickup' : reason.label,
        });
      }
      continue;
    }
    if (!itemReasons) continue;
    if (isPickup && reason.value === 'never_arrived') continue;
    options.push({ value: reason.value, label: reason.label });
  }
  return options;
}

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

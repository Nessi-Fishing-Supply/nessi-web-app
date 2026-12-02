/**
 * Paying a seller out of escrow, exactly once.
 *
 * One checkout payment can fund several sellers' orders, so a second Transfer for the same order
 * is paid out of *other* sellers' escrow. Two buyer accepts, or an accept racing the auto-release
 * cron, used to read the order, transfer, then update unconditionally — and both transferred.
 *
 * The design (the smallest that is correct):
 *
 * 1. **Claim** — a conditional UPDATE sets `orders.release_claimed_at` only while
 *    `escrow_status = 'held'`, the status is one the caller may release from, and no claim exists.
 *    Only the caller whose UPDATE returned the row goes on. `escrow_status` stays `held` while the
 *    transfer is in flight, so balances and the dispute handler keep seeing held money.
 * 2. **Transfer** with the Stripe idempotency key `order-release:<order id>`: any retry of the same
 *    order's release gets the same Transfer back instead of a second one (Stripe keeps keys for at
 *    least 24 hours).
 * 3. **Complete** — mark the order released, conditional on still holding this claim.
 *    **On transfer failure** the claim is cleared (back to plain `held`), so the next accept or cron
 *    run claims it again and retries with the same key.
 * 4. **Crash recovery** — a claim older than `RELEASE_CLAIM_STALE_MS` (the process died between
 *    transfer and update) is re-claimed by the cron alone, compare-and-set on the old timestamp, and
 *    retried with the same key.
 */

import { isTestPaymentsEnabled } from '@/libs/stripe/test-mode';

export const RELEASE_CLAIM_STALE_MS = 60 * 60 * 1000;

/**
 * Under test payments (`NESSI_TEST_PAYMENTS=1`) the transfer is only recorded, so a seller who
 * never connected Stripe must not block the journey: the recorded transfer names this instead.
 */
export const TEST_UNCONNECTED_DESTINATION = 'test_acct_not_connected';

export interface ReleasableOrder {
  id: string;
  status: string;
  stripe_payment_intent_id: string;
  amount_cents: number;
  nessi_fee_cents: number;
  delivered_at: string | null;
  /**
   * The payout account of the seller of record, as the store reads it at claim time: the shop's
   * for a shop's sale, the member's otherwise. Null: not connected yet. Callers may omit it.
   */
  seller_stripe_account_id: string | null;
  release_claimed_at?: string | null;
}

export interface EscrowReleaseStore {
  /** Claim a held, unclaimed order in one of `statuses`. The claimed row, or null if not claimable. */
  claim(id: string, statuses: string[], at: string): Promise<ReleasableOrder | null>;
  /** Re-claim a held order whose claim is older than `staleBefore`. */
  reclaimStale(id: string, staleBefore: string, at: string): Promise<ReleasableOrder | null>;
  /** Apply the release update if the claim is still `claimedAt`; clears the claim. */
  complete(id: string, claimedAt: string, update: Record<string, unknown>): Promise<boolean>;
  /** Drop the claim `claimedAt`, leaving the order held. */
  unclaim(id: string, claimedAt: string): Promise<void>;
}

export interface SellerTransferInput {
  orderId: string;
  paymentIntentId: string;
  amountCents: number;
  destination: string;
  idempotencyKey: string;
}

export type SellerTransfer = (input: SellerTransferInput) => Promise<{ id: string }>;

export type ReleaseResult =
  | { outcome: 'released'; transferId: string; amountCents: number }
  | { outcome: 'not_claimable' }
  | { outcome: 'no_seller_account' }
  | { outcome: 'transfer_failed'; error: unknown }
  /** The money moved but the row could not be marked; the claim stays for crash recovery. */
  | { outcome: 'transferred_not_recorded'; transferId: string };

export const releaseIdempotencyKey = (orderId: string) => `order-release:${orderId}`;

export async function releaseOrderEscrow({
  order,
  fromStatuses,
  update,
  store,
  transfer,
  now = () => new Date(),
  retryStaleClaim = false,
}: {
  order: ReleasableOrder;
  fromStatuses: string[];
  /** The release update (`acceptUpdate(order)` or the cron's); `release_claimed_at` is cleared. */
  update: Record<string, unknown>;
  store: EscrowReleaseStore;
  transfer: SellerTransfer;
  now?: () => Date;
  /** The cron only: also take over a claim abandoned by a crash. */
  retryStaleClaim?: boolean;
}): Promise<ReleaseResult> {
  const testPayments = isTestPaymentsEnabled();

  const at = now().toISOString();
  let claimed = await store.claim(order.id, fromStatuses, at);
  if (!claimed && retryStaleClaim && order.release_claimed_at) {
    const staleBefore = new Date(now().getTime() - RELEASE_CLAIM_STALE_MS).toISOString();
    claimed = await store.reclaimStale(order.id, staleBefore, at);
  }
  if (!claimed) return { outcome: 'not_claimable' };

  // Money and destination come from the claimed row, never the caller's earlier read: the store
  // resolves the seller of record's account (a shop's sale pays the shop).
  const amountCents = claimed.amount_cents - claimed.nessi_fee_cents;
  const destination =
    claimed.seller_stripe_account_id ?? (testPayments ? TEST_UNCONNECTED_DESTINATION : null);
  if (!destination) {
    await store.unclaim(claimed.id, at);
    return { outcome: 'no_seller_account' };
  }

  let transferId: string;
  try {
    const result = await transfer({
      orderId: claimed.id,
      paymentIntentId: claimed.stripe_payment_intent_id,
      amountCents,
      destination,
      idempotencyKey: releaseIdempotencyKey(claimed.id),
    });
    transferId = result.id;
  } catch (error) {
    await store.unclaim(claimed.id, at);
    return { outcome: 'transfer_failed', error };
  }

  const recorded = await store.complete(claimed.id, at, update);
  if (!recorded) {
    console.error(
      `[release-escrow] transfer ${transferId} for order ${claimed.id} succeeded but the order could not be marked released`,
    );
    return { outcome: 'transferred_not_recorded', transferId };
  }
  return { outcome: 'released', transferId, amountCents };
}

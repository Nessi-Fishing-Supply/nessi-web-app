import { createAdminClient } from '@/libs/supabase/admin';
import { executeStripeTransfer } from '@/features/orders/services/stripe-transfer';
import type {
  EscrowReleaseStore,
  ReleasableOrder,
  SellerTransfer,
} from '@/features/orders/services/release-escrow';

/** The database behind `releaseOrderEscrow`: every write is a conditional UPDATE (compare-and-set). */

const CLAIM_SELECT =
  'id, status, stripe_payment_intent_id, amount_cents, nessi_fee_cents, delivered_at, release_claimed_at, seller:members!orders_seller_id_fkey(stripe_account_id)';

type ClaimRow = Omit<ReleasableOrder, 'seller_stripe_account_id'> & {
  seller: { stripe_account_id: string | null } | { stripe_account_id: string | null }[] | null;
};

function toReleasable(row: ClaimRow | null): ReleasableOrder | null {
  if (!row) return null;
  const seller = Array.isArray(row.seller) ? row.seller[0] : row.seller;
  const { seller: _seller, ...order } = row;
  return { ...order, seller_stripe_account_id: seller?.stripe_account_id ?? null };
}

export function createEscrowReleaseStore(
  admin: ReturnType<typeof createAdminClient> = createAdminClient(),
): EscrowReleaseStore {
  return {
    async claim(id, statuses, at) {
      const { data, error } = await admin
        .from('orders')
        .update({ release_claimed_at: at })
        .eq('id', id)
        .eq('escrow_status', 'held')
        .is('release_claimed_at', null)
        .in('status', statuses)
        .select(CLAIM_SELECT)
        .maybeSingle();
      if (error) throw new Error(`Failed to claim order ${id}: ${error.message}`);
      return toReleasable(data as unknown as ClaimRow | null);
    },

    async reclaimStale(id, staleBefore, at) {
      const { data, error } = await admin
        .from('orders')
        .update({ release_claimed_at: at })
        .eq('id', id)
        .eq('escrow_status', 'held')
        .lt('release_claimed_at', staleBefore)
        .select(CLAIM_SELECT)
        .maybeSingle();
      if (error) throw new Error(`Failed to re-claim order ${id}: ${error.message}`);
      return toReleasable(data as unknown as ClaimRow | null);
    },

    async complete(id, claimedAt, update) {
      const { data, error } = await admin
        .from('orders')
        .update({ ...update, release_claimed_at: null })
        .eq('id', id)
        .eq('release_claimed_at', claimedAt)
        .select('id');
      if (error) {
        console.error(`[release-escrow] could not mark order ${id} released:`, error.message);
        return false;
      }
      return (data?.length ?? 0) > 0;
    },

    async unclaim(id, claimedAt) {
      const { error } = await admin
        .from('orders')
        .update({ release_claimed_at: null })
        .eq('id', id)
        .eq('release_claimed_at', claimedAt);
      if (error) console.error(`[release-escrow] could not clear claim on ${id}:`, error.message);
    },
  };
}

/** The real transfer: Stripe, through `executeStripeTransfer`, with the order's idempotency key. */
export const stripeSellerTransfer: SellerTransfer = async (input) =>
  executeStripeTransfer({
    orderId: input.orderId,
    stripePaymentIntentId: input.paymentIntentId,
    transferAmountCents: input.amountCents,
    sellerStripeAccountId: input.destination,
    idempotencyKey: input.idempotencyKey,
  });

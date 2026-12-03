import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { isStripeConfigured } from '@/libs/stripe/client';
import { isTestPaymentsEnabled } from '@/libs/stripe/test-mode';
import { getOrdersBySellerServer } from '@/features/orders/services/order-server';
import {
  countSellerWork,
  describeSellerMoney,
  sellerNetCents,
  summarizeSellerEarnings,
  toSellerOrderInput,
} from '@/features/orders/utils/seller-order-status';
import type {
  EarningsOrder,
  PayoutMode,
  SellerEarningsResponse,
  TransferItem,
} from '@/features/orders/types/payout';

/**
 * Where the seller's money is, from the database alone: held, releasing, under review and
 * released, each with the orders behind it. It needs no payment processor, so Payouts shows real
 * figures on a machine with no Stripe keys and for a seller who has not connected payouts.
 *
 * `mode` says what stands behind "released":
 * - `live`: Stripe is configured (not test payments) and the seller is connected; the real
 *   balance comes from `/api/stripe/balance`.
 * - `test`: local test payments are on; released money is a recorded `test_tr_` transfer.
 * - `not_connected`: anything else. Released money waits with Nessi until payouts exist.
 */
export async function getSellerEarningsServer(
  scope: { type: 'member' } | { type: 'shop'; shopId: string } = { type: 'member' },
): Promise<SellerEarningsResponse | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // A shop's sales are the shop's money, paid to the shop's account: in shop context (the route
  // has checked the Orders permission) they count here; a member's personal earnings never
  // include them (getOrdersBySellerServer's member scope excludes every shop order).
  const [{ data: payee }, orders] = await Promise.all([
    scope.type === 'shop'
      ? supabase.from('shops').select('is_stripe_connected').eq('id', scope.shopId).maybeSingle()
      : supabase.from('members').select('is_stripe_connected').eq('id', user.id).maybeSingle(),
    getOrdersBySellerServer(undefined, scope),
  ]);

  const connected = !!payee?.is_stripe_connected;
  const testMode = isTestPaymentsEnabled();
  const mode: PayoutMode = testMode
    ? 'test'
    : connected && isStripeConfigured()
      ? 'live'
      : 'not_connected';
  const payoutsReady = connected && mode !== 'not_connected';

  const toEarningsOrder = (order: (typeof orders)[number]): EarningsOrder => {
    const input = toSellerOrderInput(order);
    return {
      id: order.id,
      title: order.listing?.title ?? 'Item',
      buyerName: input.buyerName,
      netCents: sellerNetCents(order),
      moneyLabel: describeSellerMoney(input, { payoutsReady }).label,
      createdAt: order.created_at,
      releasedAt: order.released_at,
    };
  };

  const summary = summarizeSellerEarnings(orders.map(toSellerOrderInput), { payoutsReady });
  const byId = new Map(orders.map((o) => [o.id, o]));
  const bucket = (b: { cents: number; orders: { id: string }[] }) => ({
    cents: b.cents,
    orders: b.orders.map((o) => toEarningsOrder(byId.get(o.id)!)),
  });

  let transfers: TransferItem[] = [];
  if (testMode && orders.length > 0) {
    // test_payments is service-role only; the seller's own order ids scope what is read.
    const ids = orders.map((o) => o.id);
    const { data } = await createAdminClient()
      .from('test_payments')
      .select('id, amount_cents, created_at, metadata')
      .eq('kind', 'transfer')
      .in('metadata->>order_id', ids)
      .order('created_at', { ascending: false });
    transfers = (data ?? []).map((row) => {
      const orderId = (row.metadata as { order_id?: string } | null)?.order_id ?? null;
      const order = orderId ? byId.get(orderId) : undefined;
      const fee = order?.nessi_fee_cents ?? 0;
      return {
        id: row.id,
        amount: row.amount_cents + fee,
        nessiFeeCents: fee,
        netAmount: row.amount_cents,
        createdAt: row.created_at,
        orderId,
      };
    });
  }

  return {
    mode,
    payoutsReady,
    held: bucket(summary.held),
    releasing: bucket(summary.releasing),
    review: bucket(summary.review),
    released: { ...bucket(summary.released), state: summary.released.state },
    work: countSellerWork(orders),
    transfers,
  };
}

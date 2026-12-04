import 'server-only';
import { createClient } from '@/libs/supabase/server';
import {
  checkoutRecordFromRow,
  type CheckoutRow,
} from '@/features/checkout/services/checkout-deps';
import { toSummary } from '@/features/checkout/services/checkout-server';
import type { CheckoutSummary } from '@/features/checkout/types/checkout';

/**
 * The buyer's checkout in progress for the page's first paint, read with the request's session
 * (RLS `checkouts_buyer_select`: a buyer reads only their own rows), never the admin client.
 *
 * `GET /api/checkout` does one thing a read cannot: it closes a checkout whose hold has lapsed.
 * So this answers only when the answer cannot change by asking the API: no open checkout (null),
 * or one still inside its hold (its summary). A lapsed one returns `undefined`, the page does not
 * prefetch, and the browser's request settles it as before.
 */
export async function readCurrentCheckoutForPrefetch(
  buyerId: string,
  now: Date = new Date(),
): Promise<CheckoutSummary | null | undefined> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('checkouts')
    .select('*')
    .eq('buyer_id', buyerId)
    .eq('status', 'open')
    .order('created_at', { ascending: true });
  if (error) return undefined;
  const latest = data?.[data.length - 1];
  if (!latest) return null;
  if (new Date(latest.expires_at).getTime() <= now.getTime()) return undefined;
  return toSummary(checkoutRecordFromRow(latest as unknown as CheckoutRow));
}

import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import type { OrderWithListing } from '@/features/orders/types/order';
import {
  AUTO_DELIVER_AFTER_DAYS,
  RELEASABLE_STATUSES,
  isAutoDeliverable,
  isReleasable,
} from '@/features/orders/utils/lifecycle';
import { RELEASE_CLAIM_STALE_MS } from '@/features/orders/services/release-escrow';
import { canActAsOrderSeller } from '@/libs/shop-permissions';

const ORDER_WITH_LISTING_SELECT = `
  *,
  listing:listings(title, cover_photo_url, location_city, location_state, shop:shops(shop_name, slug)),
  buyer:members!orders_buyer_id_fkey(first_name, last_name, avatar_url),
  seller:members!orders_seller_id_fkey(first_name, last_name, avatar_url, slug, stripe_account_id),
  disputes:order_disputes(id, reason, description, status, created_at)
`;

export async function getOrdersByBuyerServer(): Promise<OrderWithListing[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_WITH_LISTING_SELECT)
    .eq('buyer_id', user.id)
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data as unknown as OrderWithListing[];
}

/**
 * Sales for the identity being acted as (audit SS-S17): a shop's orders in shop context (the
 * caller has checked the Orders permission; RLS `orders_shop_staff_select` agrees), and in member
 * context only the member's own sales that were not made as a shop.
 */
export async function getOrdersBySellerServer(
  status?: string,
  scope: { type: 'member' } | { type: 'shop'; shopId: string } = { type: 'member' },
): Promise<OrderWithListing[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  let query =
    scope.type === 'shop'
      ? supabase.from('orders').select(ORDER_WITH_LISTING_SELECT).eq('shop_id', scope.shopId)
      : supabase
          .from('orders')
          .select(ORDER_WITH_LISTING_SELECT)
          .eq('seller_id', user.id)
          .is('shop_id', null);

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error || !data) return [];
  return data as unknown as OrderWithListing[];
}

export async function getOrderByIdServer(orderId: string): Promise<OrderWithListing | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_WITH_LISTING_SELECT)
    .eq('id', orderId)
    .single();

  if (error || !data) return null;

  const order = data as unknown as OrderWithListing;
  // The buyer, the member who listed it, or staff of the shop it was sold by.
  if (order.buyer_id !== user.id && !(await canActAsOrderSeller(user.id, order, 'view'))) {
    return null;
  }

  return order;
}

/**
 * Move an order forward, compare-and-set: the write applies only while the order is still in one
 * of `fromStatuses`, its escrow is still `held` and no release has claimed it. A route checks the
 * status it read, then writes; a dispute, a release or another tab landing in between leaves the
 * row as it is and this returns null (the route answers 409), instead of overwriting a frozen
 * order to `shipped` while its escrow stays `disputed`.
 */
export async function transitionOrderServer(
  orderId: string,
  fromStatuses: readonly string[],
  updates: Record<string, unknown>,
): Promise<OrderWithListing | null> {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from('orders')
    .update(updates)
    .eq('id', orderId)
    .in('status', [...fromStatuses])
    .eq('escrow_status', 'held')
    .is('release_claimed_at', null)
    .select(ORDER_WITH_LISTING_SELECT)
    .maybeSingle();

  if (error || !data) return null;
  return data as unknown as OrderWithListing;
}

export async function getOrdersForAutoReleaseServer(
  adminClient: ReturnType<typeof createAdminClient>,
): Promise<OrderWithListing[]> {
  const { data, error } = await adminClient
    .from('orders')
    .select(ORDER_WITH_LISTING_SELECT)
    // `delivered` is the 3-day check window (src/features/orders/utils/lifecycle.ts). This used to
    // ask for `verification` only, a status nothing writes, so no order was ever auto-released.
    .in('status', RELEASABLE_STATUSES)
    .eq('escrow_status', 'held')
    .lt('verification_deadline', new Date().toISOString())
    .is('buyer_accepted_at', null)
    // A release already in flight is not due again; a stale one comes back below.
    .is('release_claimed_at', null);

  if (error || !data) return [];
  return (data as unknown as OrderWithListing[]).filter((order) => isReleasable(order));
}

/**
 * Held orders whose escrow-release claim is older than `RELEASE_CLAIM_STALE_MS`: the process died
 * between the Stripe Transfer and the update. The cron resumes them with the same idempotency key.
 */
export async function getOrdersWithStaleReleaseClaimServer(
  adminClient: ReturnType<typeof createAdminClient>,
): Promise<OrderWithListing[]> {
  const staleBefore = new Date(Date.now() - RELEASE_CLAIM_STALE_MS).toISOString();
  const { data, error } = await adminClient
    .from('orders')
    .select(ORDER_WITH_LISTING_SELECT)
    .eq('escrow_status', 'held')
    .lt('release_claimed_at', staleBefore);

  if (error || !data) return [];
  return data as unknown as OrderWithListing[];
}

export async function getOrdersForAutoDeliverServer(
  adminClient: ReturnType<typeof createAdminClient>,
): Promise<OrderWithListing[]> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - AUTO_DELIVER_AFTER_DAYS);
  const before = cutoff.toISOString();

  // Shipped 30+ days ago, or a pickup order nobody advanced in 30 days (`isAutoDeliverable`).
  const { data, error } = await adminClient
    .from('orders')
    .select(ORDER_WITH_LISTING_SELECT)
    .or(
      `and(status.eq.shipped,shipped_at.lt.${before}),and(status.eq.paid,fulfillment_method.eq.pickup,created_at.lt.${before})`,
    );

  if (error || !data) return [];
  return (data as unknown as OrderWithListing[]).filter((order) => isAutoDeliverable(order));
}

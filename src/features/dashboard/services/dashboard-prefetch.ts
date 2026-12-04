import 'server-only';
import type { QueryClient } from '@tanstack/react-query';
import { createClient } from '@/libs/supabase/server';
import type { Member } from '@/features/members/types/member';
import type { Shop } from '@/features/shops/types/shop';
import {
  getBuyerOrdersForClient,
  getSellerOrdersForClient,
} from '@/features/orders/services/order-server';
import {
  dashboardSummaryKey,
  getDashboardSummaryServer,
} from '@/features/dashboard/services/dashboard-summary-server';

/**
 * Server-side reads for the signed-in pages' first paint (audit P-2), each put into the query
 * cache under the exact key the browser hook reads, with the exact shape it would have fetched.
 *
 * Rules every function here keeps:
 * - User-scoped Supabase client (the request's cookies), never the admin client: RLS decides what
 *   comes back, as it does for the browser's own read.
 * - Member context only. A shop context lives in the browser's localStorage, so the server cannot
 *   know it; the context-dependent keys carry `'member'`, and a browser acting as a shop computes
 *   another key and fetches its own.
 * - A per-request `QueryClient` (`makeServerQueryClient`); nothing enters a shared cache.
 * - A failed read is left out of the dehydrated state and the browser fetches as before.
 */

/** `useMember(userId)`: the member row, as `getMember` reads it in the browser. */
export async function readMemberRow(userId: string): Promise<Member | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('members').select('*').eq('id', userId).single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Couldn’t fetch member: ${error.message}`);
  }
  return data as Member;
}

/** `useShopsByMember(userId)`: every live shop the member belongs to, as `getShopsByMember`. */
export async function readShopsByMember(userId: string): Promise<Shop[]> {
  const supabase = await createClient();
  const { data: memberships, error: membershipError } = await supabase
    .from('shop_members')
    .select('shop_id')
    .eq('member_id', userId);
  if (membershipError) {
    throw new Error(`Couldn’t fetch shop memberships: ${membershipError.message}`);
  }
  if (!memberships || memberships.length === 0) return [];

  const { data, error } = await supabase
    .from('shops')
    .select('*')
    .in(
      'id',
      memberships.map((m) => m.shop_id),
    )
    .is('deleted_at', null);
  if (error) throw new Error(`Couldn’t fetch shops by member: ${error.message}`);
  return (data ?? []) as Shop[];
}

/**
 * Who the member is: their row and their shops. The shell's account control, the context
 * switcher and every dashboard header read these, so the dashboard layout prefetches them once.
 * Returns the member row so a page can decide what else to prefetch (seller-only reads).
 */
export async function prefetchIdentity(
  queryClient: QueryClient,
  userId: string,
): Promise<Member | null | undefined> {
  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: ['members', userId],
      queryFn: () => readMemberRow(userId),
    }),
    queryClient.prefetchQuery({
      queryKey: ['shops', 'member', userId],
      queryFn: () => readShopsByMember(userId),
    }),
  ]);
  return queryClient.getQueryData<Member | null>(['members', userId]);
}

/** `useOrders()`: the member's purchases, as `GET /api/orders` returns them. */
export function prefetchBuyerOrders(queryClient: QueryClient): Promise<void> {
  return queryClient.prefetchQuery({ queryKey: ['orders'], queryFn: getBuyerOrdersForClient });
}

/** `useSellerOrders()` in member context: the member's own sales, as `GET /api/orders/seller`. */
export function prefetchMemberSales(queryClient: QueryClient): Promise<void> {
  return queryClient.prefetchQuery({
    queryKey: ['orders', 'seller', 'member', undefined],
    queryFn: () => getSellerOrdersForClient(undefined, { type: 'member' }),
  });
}

/**
 * The hub's summary in member context, under the key `useDashboardSummary('member')` reads:
 * one `get_dashboard_summary` call with the request's session (RLS), never a shared cache.
 */
export function prefetchDashboardSummary(queryClient: QueryClient, userId: string): Promise<void> {
  return queryClient.prefetchQuery({
    queryKey: dashboardSummaryKey({ type: 'member' }),
    queryFn: () => getDashboardSummaryServer(userId, { type: 'member' }),
  });
}

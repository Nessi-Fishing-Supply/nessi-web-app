import type { SupabaseClient } from '@supabase/supabase-js';
import { IN_FLIGHT_ORDER_STATUSES } from '@/features/auth/services/account-deletion';
import { describeSellerDisable } from '@/features/members/utils/seller-disable';
import type { SellerPreconditions } from '@/features/members/types/seller';

/**
 * What stands between a member and turning profile selling off: their active profile listings
 * (archived, with a warning) and their profile sales still in flight (which block it). Shop
 * listings and shop sales belong to the shop and are not counted.
 */
export async function getSellerPreconditionsServer(
  supabase: SupabaseClient,
  userId: string,
): Promise<SellerPreconditions> {
  const [listings, orders] = await Promise.all([
    supabase
      .from('listings')
      .select('*', { count: 'exact', head: true })
      .eq('seller_id', userId)
      .is('shop_id', null)
      .eq('status', 'active')
      .is('deleted_at', null),
    supabase
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('seller_id', userId)
      .is('shop_id', null)
      .in('status', [...IN_FLIGHT_ORDER_STATUSES]),
  ]);
  if (listings.error) throw new Error(listings.error.message);
  if (orders.error) throw new Error(orders.error.message);

  const activeListingsCount = listings.count ?? 0;
  const activeOrdersCount = orders.count ?? 0;
  const check = describeSellerDisable({ activeListingsCount, activeOrdersCount });
  return {
    canDisable: check.canDisable,
    activeListingsCount,
    activeOrdersCount,
  };
}

import { createAdminClient } from '@/libs/supabase/admin';
import { MAX_SHOPS_PER_MEMBER } from '@/features/shops/constants/limits';

export interface MemberShopLimitResult {
  withinLimit: boolean;
  currentCount: number;
  maxCount: number;
}

/**
 * Check whether a member is within the shop membership limit.
 * Counts the member's memberships of live shops (owned + member-of); a deleted shop's
 * membership rows stay behind but no longer count.
 * Uses admin client with head-only count for efficiency.
 */
export async function checkMemberShopLimit(memberId: string): Promise<MemberShopLimitResult> {
  const admin = createAdminClient();

  const { count, error } = await admin
    .from('shop_members')
    .select('shop_id, shops!inner(deleted_at)', { count: 'exact', head: true })
    .eq('member_id', memberId)
    .is('shops.deleted_at', null);

  if (error) {
    throw new Error(`Failed to check shop membership count: ${error.message}`);
  }

  const currentCount = count ?? 0;

  return {
    withinLimit: currentCount < MAX_SHOPS_PER_MEMBER,
    currentCount,
    maxCount: MAX_SHOPS_PER_MEMBER,
  };
}

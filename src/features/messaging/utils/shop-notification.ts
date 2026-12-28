import { createAdminClient } from '@/libs/supabase/admin';
import type {
  ShopPermissionFeature,
  ShopPermissionLevel,
  ShopPermissions,
} from '@/features/shops/types/permissions';
import { meetsLevel } from '@/features/shops/utils/check-permission';

/** Staff of a shop whose role grants `feature` at `level` (the Owner always does). */
export async function getShopMembersWithPermission(
  shopId: string,
  feature: ShopPermissionFeature,
  level: ShopPermissionLevel,
): Promise<{ member_id: string }[]> {
  const supabase = createAdminClient();

  const { data: members, error } = await supabase
    .from('shop_members')
    .select('member_id, shop_roles(permissions, slug, is_system)')
    .eq('shop_id', shopId);

  if (error || !members) return [];

  return members.filter((m) => {
    const role = m.shop_roles as {
      permissions: ShopPermissions;
      slug: string;
      is_system: boolean;
    } | null;
    if (!role) return false;
    // The Owner always holds every permission, as requireShopPermission reads it.
    if (role.is_system && role.slug === 'owner') return true;
    if (!role.permissions) return false;
    return meetsLevel(role.permissions, feature, level);
  });
}

import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { meetsLevel } from '@/features/shops/utils/check-permission';
import type { ShopMemberRow } from '@/features/shops/types/shop';
import type {
  ShopPermissionFeature,
  ShopPermissionLevel,
  ShopPermissions,
  ShopRole,
} from '@/features/shops/types/permissions';

export type ShopPermissionResult = {
  user: User;
  shopId: string;
  member: ShopMemberRow & { shop_roles: ShopRole };
};

export type RequireShopPermissionOptions = {
  expectedShopId?: string;
};

/**
 * Why a shop request was refused. The client revokes the shop context ONLY on
 * `SHOP_ACCESS_REVOKED` (no membership in the context shop any more); every other 403 is an
 * answer about one action, and the member stays in the shop (audit SS-B6).
 */
export type ShopDenialCode =
  | 'SHOP_CONTEXT_REQUIRED'
  | 'SHOP_CONTEXT_MISMATCH'
  | 'SHOP_ACCESS_REVOKED'
  | 'SHOP_PERMISSION_DENIED';

const DENIAL_MESSAGES: Record<ShopDenialCode, string> = {
  SHOP_CONTEXT_REQUIRED: 'Switch to the shop to do this.',
  SHOP_CONTEXT_MISMATCH: 'You are acting as a different shop.',
  SHOP_ACCESS_REVOKED: 'You no longer have access to this shop.',
  SHOP_PERMISSION_DENIED: "Your role in this shop doesn't allow this.",
};

export function shopDenial(code: ShopDenialCode): NextResponse {
  return NextResponse.json(
    { error: DENIAL_MESSAGES[code], code },
    { status: 403, headers: AUTH_CACHE_HEADERS },
  );
}

export async function getShopMemberWithRole(
  userId: string,
  shopId: string,
): Promise<(ShopMemberRow & { shop_roles: ShopRole }) | null> {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from('shop_members')
    .select('*, shop_roles(*)')
    .eq('member_id', userId)
    .eq('shop_id', shopId)
    .single();

  if (error || !data || !data.shop_roles) {
    return null;
  }

  const rawRole = data.shop_roles as Omit<typeof data.shop_roles, 'permissions'> & {
    permissions: unknown;
  };

  const member = {
    ...data,
    shop_roles: {
      ...rawRole,
      permissions: rawRole.permissions as ShopPermissions,
    } as ShopRole,
  };

  return member;
}

export async function requireShopPermission(
  request: Request,
  feature: ShopPermissionFeature,
  level: ShopPermissionLevel,
  options?: RequireShopPermissionOptions,
): Promise<NextResponse | ShopPermissionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: AUTH_CACHE_HEADERS },
    );
  }

  const contextHeader = request.headers.get('X-Nessi-Context');
  if (!contextHeader || !contextHeader.startsWith('shop:')) {
    return shopDenial('SHOP_CONTEXT_REQUIRED');
  }

  const shopId = contextHeader.slice('shop:'.length);
  if (!shopId) {
    return shopDenial('SHOP_CONTEXT_REQUIRED');
  }

  if (options?.expectedShopId && shopId !== options.expectedShopId) {
    return shopDenial('SHOP_CONTEXT_MISMATCH');
  }

  const member = await getShopMemberWithRole(user.id, shopId);
  if (!member) {
    return shopDenial('SHOP_ACCESS_REVOKED');
  }

  if (member.shop_roles.is_system === true && member.shop_roles.slug === 'owner') {
    return { user, shopId, member };
  }

  if (!meetsLevel(member.shop_roles.permissions, feature, level)) {
    return shopDenial('SHOP_PERMISSION_DENIED');
  }

  return { user, shopId, member };
}

/**
 * Whether a member's role in a shop grants `feature` at `level` (Owner always does). The same
 * reading of the matrix as requireShopPermission, for code that already knows which shop an
 * object belongs to (an order's shop_id) rather than reading it from the context header.
 */
export async function hasShopPermission(
  userId: string,
  shopId: string,
  feature: ShopPermissionFeature,
  level: ShopPermissionLevel,
): Promise<boolean> {
  const member = await getShopMemberWithRole(userId, shopId);
  if (!member) return false;
  if (member.shop_roles.is_system === true && member.shop_roles.slug === 'owner') return true;
  return meetsLevel(member.shop_roles.permissions, feature, level);
}

/**
 * Whether this member may act as the seller of an order. A shop's order belongs to the shop:
 * only current staff whose role grants Orders at `level` act on it — having listed the item
 * grants nothing, so a Contributor who leaves loses the order and its ship-to address. A member's
 * own sale is theirs.
 */
export async function canActAsOrderSeller(
  userId: string,
  order: { seller_id: string | null; shop_id: string | null },
  level: ShopPermissionLevel = 'full',
): Promise<boolean> {
  if (order.shop_id) return hasShopPermission(userId, order.shop_id, 'orders', level);
  return order.seller_id === userId;
}

/**
 * Whether this member may manage (edit, publish, archive, delete, re-photo) a listing. A shop
 * listing is managed by current staff whose role grants Listings, whoever listed it; a member's
 * own listing by that member. Mirrors `can_manage_listing()` in the database.
 */
export async function canManageListing(
  userId: string,
  listing: { seller_id: string | null; shop_id: string | null },
): Promise<boolean> {
  if (listing.shop_id) return hasShopPermission(userId, listing.shop_id, 'listings', 'full');
  return listing.seller_id === userId;
}

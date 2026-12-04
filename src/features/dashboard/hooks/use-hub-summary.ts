'use client';

import { useCallback, useMemo } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { useAuth } from '@/features/auth/context';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import useContextStore, { type ActiveContext } from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import type { Member } from '@/features/members/types/member';
import { useShop, useShopMembers, useShopsByMember } from '@/features/shops/hooks/use-shops';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { useOwnershipTransfer } from '@/features/shops/hooks/use-ownership-transfer';
import { hasAccess } from '@/features/shops/utils/check-permission';
import type { ShopPermissionFeature, ShopPermissions } from '@/features/shops/types/permissions';
import type { OwnershipTransfer, Shop, ShopMember } from '@/features/shops/types/shop';
import { useDashboardSummary } from '@/features/dashboard/hooks/use-dashboard-summary';
import type { DashboardSummary } from '@/features/dashboard/types/summary';
import type { HubSectionOrder } from '@/features/dashboard/utils/hub-section-order';
import {
  deriveHubStats,
  isShopUpgradeSnoozed,
  type HubStats,
} from '@/features/dashboard/utils/derive-hub-stats';
import {
  SHOP_UPGRADE_MIN_ACTIVE_LISTINGS,
  SHOP_UPGRADE_MIN_SALES,
} from '@/features/dashboard/constants';

const MEMBER_CONTEXT: ActiveContext = { type: 'member' };
const EMPTY_STATS = deriveHubStats({});
const EMPTY_ORDER: HubSectionOrder = { first: 'buying', selling: 0, buying: 0 };

export interface HubSummary {
  mounted: boolean;
  isAuthenticated: boolean;
  authLoading: boolean;
  /** The context the hub can lay out for on this render (see `useHubSummary`). */
  contextReady: boolean;
  isMemberCtx: boolean;
  isShopCtx: boolean;
  permsReady: boolean;
  can: (feature: ShopPermissionFeature) => boolean;
  isSeller: boolean;
  hasShops: boolean;
  user: User | null;
  member: Member | null | undefined;
  memberLoading: boolean;
  shops: Shop[];
  shopsLoading: boolean;
  shop: Shop | null | undefined;
  permissions: ShopPermissions;
  /** Everything the first paint shows: tiles, badges, section order, activity. One request. */
  summary: UseQueryResult<DashboardSummary>;
  /** Shop context, `members` only: the Team action's subtitle (an interaction-level detail). */
  ownershipTransfer: UseQueryResult<OwnershipTransfer | null>;
  shopMembers: UseQueryResult<ShopMember[]>;
  stats: HubStats;
  /** Which half comes first in member context: whichever has more waiting on the member. */
  sectionOrder: HubSectionOrder;
  /**
   * True until the hub can lay out once and for good: who the member is, their shops, the
   * summary, and in shop context the caller's permissions. The hub shows `HubSkeleton` (its own
   * geometry) until then, instead of growing section by section (audit P-4: CLS 0.69).
   */
  layoutPending: boolean;
  showShopUpgrade: boolean;
}

/**
 * The hub's data: identity (prefetched by the dashboard layout) plus one summary request
 * (`useDashboardSummary`; prefetched by the page in member context). The hub's tiles, badges,
 * section order and activity all read from the summary; the only other queries are the shop
 * Team action's two details, for staff with Members.
 *
 * `serverContext`: the server's reading of the context cookie. Before mount the store's
 * localStorage value is unknown to the server, so the hub renders for `serverContext` (when it is
 * `'member'`) on the server and during hydration, which puts the member's hub in the HTML; after
 * mount it follows the store. Without it the hub waits for mount, as before.
 */
export function useHubSummary(serverContext?: 'member'): HubSummary {
  const mounted = useIsMounted();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const storeContext = useContextStore.use.activeContext();
  const activeContext: ActiveContext | null = mounted
    ? storeContext
    : serverContext === 'member'
      ? MEMBER_CONTEXT
      : null;

  const contextReady = activeContext !== null;
  const isMemberCtx = isAuthenticated && activeContext?.type === 'member';
  const isShopCtx = isAuthenticated && activeContext?.type === 'shop';
  const shopId = activeContext?.type === 'shop' ? activeContext.shopId : '';

  const memberQuery = useMember(user?.id ?? '', !!user); // enabled: !!user
  const shopsQuery = useShopsByMember(user?.id ?? '', !!user); // enabled: !!user
  const shopQuery = useShop(shopId, isShopCtx); // enabled: isShopCtx
  const { permissions, isPending } = useShopPermissions(shopId); // internal enabled: !!shopId

  const permsReady = !isPending;
  const can = useCallback(
    (feature: ShopPermissionFeature) => isShopCtx && permsReady && hasAccess(permissions, feature),
    [isShopCtx, permsReady, permissions],
  );

  const member = memberQuery.data;
  const isSeller = member?.is_seller === true;
  const shops = useMemo(() => shopsQuery.data ?? [], [shopsQuery.data]);
  const hasShops = shopsQuery.isLoading || shops.length > 0;

  // One request for the whole first paint; the database decides what a shop role may see.
  const summary = useDashboardSummary(
    isShopCtx ? `shop:${shopId}` : 'member',
    isMemberCtx || isShopCtx,
  );
  const membersScopedShopId = can('members') ? shopId : undefined; // the hook's own enabled is !!shopId
  const ownershipTransfer = useOwnershipTransfer(membersScopedShopId);
  const shopMembers = useShopMembers(shopId, can('members'));

  const stats = summary.data?.stats ?? EMPTY_STATS;
  const sectionOrder = summary.data?.sectionOrder ?? EMPTY_ORDER;

  const layoutPending =
    !contextReady ||
    memberQuery.isLoading ||
    shopsQuery.isLoading ||
    summary.isPending ||
    (isShopCtx && !permsReady);

  const showShopUpgrade =
    mounted &&
    isSeller &&
    !hasShops &&
    (stats.activeListings >= SHOP_UPGRADE_MIN_ACTIVE_LISTINGS ||
      stats.salesCount >= SHOP_UPGRADE_MIN_SALES) &&
    !isShopUpgradeSnoozed();

  return {
    mounted,
    isAuthenticated,
    authLoading,
    contextReady,
    isMemberCtx,
    isShopCtx,
    permsReady,
    can,
    isSeller,
    hasShops,
    user,
    member,
    memberLoading: memberQuery.isLoading,
    shops,
    shopsLoading: shopsQuery.isLoading,
    shop: shopQuery.data,
    permissions,
    summary,
    ownershipTransfer,
    shopMembers,
    stats,
    sectionOrder,
    layoutPending,
    showShopUpgrade,
  };
}

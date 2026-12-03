'use client';

import { useCallback, useMemo } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { useAuth } from '@/features/auth/context';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import type { Member } from '@/features/members/types/member';
import { useShop, useShopMembers, useShopsByMember } from '@/features/shops/hooks/use-shops';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { useShopInvites } from '@/features/shops/hooks/use-shop-invites';
import { useOwnershipTransfer } from '@/features/shops/hooks/use-ownership-transfer';
import { hasAccess } from '@/features/shops/utils/check-permission';
import type { ShopPermissionFeature, ShopPermissions } from '@/features/shops/types/permissions';
import type { OwnershipTransfer, Shop, ShopMember } from '@/features/shops/types/shop';
import type { ShopInviteWithInviter } from '@/features/shops/types/invite';
import { useSellerListings } from '@/features/listings/hooks/use-listings';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { useSellerOrders } from '@/features/orders/hooks/use-seller-orders';
import { useOrders } from '@/features/orders/hooks/use-orders';
import { useSellerBalance } from '@/features/orders/hooks/use-seller-balance';
import type { OrderWithListing } from '@/features/orders/types/order';
import type { SellerBalance } from '@/features/orders/types/payout';
import { useWatchlist } from '@/features/watchlist/hooks/use-watchlist';
import type { WatchedListing } from '@/features/watchlist/types/watcher';
import { useFollowing } from '@/features/follows/hooks/use-following';
import type { FollowingItem } from '@/features/follows/types/follow';
import { useMyLiveOffers } from '@/features/messaging/hooks/use-my-live-offers';
import {
  hubSectionOrder,
  type HubSectionOrder,
} from '@/features/dashboard/utils/hub-section-order';
import { useUnreadCount } from '@/features/messaging/hooks/use-unread-count';
import { useUnreadNotificationCount } from '@/features/notifications/hooks/use-unread-notification-count';
import { useNotifications } from '@/features/notifications/hooks/use-notifications';
import { NOTIFICATIONS_PAGE_SIZE } from '@/features/notifications/constants';
import type { NotificationsResponse } from '@/features/notifications/types/notification';
import {
  deriveHubStats,
  isShopUpgradeSnoozed,
  type HubStats,
} from '@/features/dashboard/utils/derive-hub-stats';
import {
  SHOP_UPGRADE_MIN_ACTIVE_LISTINGS,
  SHOP_UPGRADE_MIN_SALES,
} from '@/features/dashboard/constants';

export interface HubSummary {
  mounted: boolean;
  isAuthenticated: boolean;
  authLoading: boolean;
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
  listings: UseQueryResult<ListingWithPhotos[]>;
  sellerOrders: UseQueryResult<OrderWithListing[]>;
  orders: UseQueryResult<OrderWithListing[]>;
  watchlist: UseQueryResult<WatchedListing[]>;
  following: UseQueryResult<FollowingItem[]>;
  unreadMessages: UseQueryResult<{ count: number }>;
  unreadNotifications: UseQueryResult<{ count: number }>;
  notifications: UseQueryResult<NotificationsResponse>;
  balance: UseQueryResult<SellerBalance>;
  invites: UseQueryResult<ShopInviteWithInviter[]>;
  ownershipTransfer: UseQueryResult<OwnershipTransfer | null>;
  shopMembers: UseQueryResult<ShopMember[]>;
  stats: HubStats;
  /** Which half comes first in member context: whichever has more waiting on the member. */
  sectionOrder: HubSectionOrder;
  showShopUpgrade: boolean;
}

/**
 * Client-side composition of the hub's data with the §5 `enabled` matrix.
 * Every hook below carries its `enabled` expression inline; a hook not listed here is not called
 * from the hub. `isMemberCtx`/`isShopCtx` additionally require `isAuthenticated` so a guest or a
 * still-loading session never fires a request (the hub only renders for signed-in members).
 */
export function useHubSummary(): HubSummary {
  const mounted = useIsMounted();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const activeContext = useContextStore.use.activeContext();

  const isMemberCtx = mounted && isAuthenticated && activeContext.type === 'member';
  const isShopCtx = mounted && isAuthenticated && activeContext.type === 'shop';
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';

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

  const listings = useSellerListings(undefined, isMemberCtx ? isSeller : can('listings'));
  // Context-keyed: the member's own sales, or the shop's for staff with Orders (403 without it).
  const sellerOrders = useSellerOrders(undefined, isMemberCtx ? isSeller : can('orders'));
  const orders = useOrders(isMemberCtx);
  const watchlist = useWatchlist(isMemberCtx);
  const following = useFollowing(undefined, isMemberCtx);
  const unreadMessages = useUnreadCount(isMemberCtx || can('messaging')); // can 403 in shop ctx
  const unreadNotifications = useUnreadNotificationCount(isAuthenticated);
  const notifications = useNotifications(NOTIFICATIONS_PAGE_SIZE, isAuthenticated);
  const balance = useSellerBalance(isMemberCtx && isSeller && !!member?.is_stripe_connected); // 403 without Stripe
  const membersScopedShopId = can('members') ? shopId : undefined; // the hooks' own enabled is !!shopId
  const invites = useShopInvites(membersScopedShopId);
  const ownershipTransfer = useOwnershipTransfer(membersScopedShopId);
  const shopMembers = useShopMembers(shopId, can('members'));
  const liveOffers = useMyLiveOffers(isMemberCtx); // member-scoped, never 403s

  const stats = useMemo(
    () =>
      deriveHubStats({
        listings: listings.data,
        sellerOrders: sellerOrders.data,
        buyerOrders: orders.data,
        payoutsReady: isShopCtx
          ? !!shopQuery.data?.is_stripe_connected
          : !!member?.is_stripe_connected,
      }),
    [
      listings.data,
      sellerOrders.data,
      orders.data,
      isShopCtx,
      shopQuery.data?.is_stripe_connected,
      member?.is_stripe_connected,
    ],
  );

  const sectionOrder = useMemo(
    () =>
      hubSectionOrder({
        userId: user?.id ?? '',
        isSeller,
        sellerOrders: isMemberCtx ? (sellerOrders.data ?? []) : [],
        buyerOrders: orders.data ?? [],
        offers: liveOffers.data ?? [],
      }),
    [user?.id, isSeller, isMemberCtx, sellerOrders.data, orders.data, liveOffers.data],
  );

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
    listings,
    sellerOrders,
    orders,
    watchlist,
    following,
    unreadMessages,
    unreadNotifications,
    notifications,
    balance,
    invites,
    ownershipTransfer,
    shopMembers,
    stats,
    sectionOrder,
    showShopUpgrade,
  };
}

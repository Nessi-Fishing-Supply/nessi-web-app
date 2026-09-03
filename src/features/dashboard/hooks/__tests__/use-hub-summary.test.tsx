// src/features/dashboard/hooks/__tests__/use-hub-summary.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { snoozeShopUpgrade } from '@/features/dashboard/utils/derive-hub-stats';
import { useHubSummary } from '../use-hub-summary';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const svc = vi.hoisted(() => ({
  getMember: vi.fn(),
  getShop: vi.fn(),
  getShopsByMember: vi.fn(),
  getShopMembers: vi.fn(),
  getMyShopRole: vi.fn(),
  getShopInvites: vi.fn(),
  getOwnershipTransfer: vi.fn(),
  getSellerListings: vi.fn(),
  getSellerOrders: vi.fn(),
  getOrders: vi.fn(),
  getSellerBalance: vi.fn(),
  getWatchedListings: vi.fn(),
  getFollowing: vi.fn(),
  getMessagingUnreadCount: vi.fn(),
  getNotifications: vi.fn(),
  getNotificationUnreadCount: vi.fn(),
}));
vi.mock('@/features/members/services/member', () => ({ getMember: svc.getMember }));
vi.mock('@/features/shops/services/shop', () => ({
  getShop: svc.getShop,
  getShopsByMember: svc.getShopsByMember,
  getShopMembers: svc.getShopMembers,
  getMyShopRole: svc.getMyShopRole,
}));
vi.mock('@/features/shops/services/shop-invites', () => ({ getShopInvites: svc.getShopInvites }));
vi.mock('@/features/shops/services/shop-ownership-transfer', () => ({
  getOwnershipTransfer: svc.getOwnershipTransfer,
}));
vi.mock('@/features/listings/services/listing', () => ({
  getSellerListings: svc.getSellerListings,
}));
vi.mock('@/features/orders/services/order', () => ({
  getSellerOrders: svc.getSellerOrders,
  getOrders: svc.getOrders,
}));
vi.mock('@/features/orders/services/payout', () => ({ getSellerBalance: svc.getSellerBalance }));
vi.mock('@/features/watchlist/services/watchlist', () => ({
  getWatchedListings: svc.getWatchedListings,
}));
vi.mock('@/features/follows/services/follow', () => ({ getFollowing: svc.getFollowing }));
vi.mock('@/features/messaging/services/messaging', () => ({
  getUnreadCount: svc.getMessagingUnreadCount,
}));
vi.mock('@/features/notifications/services/notifications', () => ({
  getNotifications: svc.getNotifications,
  getUnreadCount: svc.getNotificationUnreadCount,
}));

const member = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  first_name: 'Ava',
  last_name: 'Stone',
  is_seller: false,
  is_stripe_connected: false,
  ...overrides,
});
const listing = (id: string, status = 'active') => ({
  id,
  status,
  view_count: 1,
  watcher_count: 0,
});
const role = (permissions: Record<string, string>) => ({
  shop_roles: { name: 'Role', slug: 'role', permissions },
});
const NONE = {
  listings: 'none',
  pricing: 'none',
  orders: 'none',
  messaging: 'none',
  shop_settings: 'none',
  members: 'none',
};

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  useContextStore.getState().reset();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  svc.getMember.mockResolvedValue(member());
  svc.getShop.mockResolvedValue({ id: 'shop-1', shop_name: 'Reel Deals', slug: 'reel-deals' });
  svc.getShopsByMember.mockResolvedValue([]);
  svc.getShopMembers.mockResolvedValue([]);
  svc.getMyShopRole.mockResolvedValue(role(NONE));
  svc.getShopInvites.mockResolvedValue([]);
  svc.getOwnershipTransfer.mockResolvedValue(null);
  svc.getSellerListings.mockResolvedValue([]);
  svc.getSellerOrders.mockResolvedValue([]);
  svc.getOrders.mockResolvedValue([]);
  svc.getSellerBalance.mockResolvedValue({ available: 0, pending: 0 });
  svc.getWatchedListings.mockResolvedValue([]);
  svc.getFollowing.mockResolvedValue([]);
  svc.getMessagingUnreadCount.mockResolvedValue({ count: 0 });
  svc.getNotifications.mockResolvedValue({ notifications: [], total: 0 });
  svc.getNotificationUnreadCount.mockResolvedValue({ count: 0 });
});

describe('useHubSummary', () => {
  it('calls no service for a guest', () => {
    authState.user = null;
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    for (const fn of Object.values(svc)) expect(fn).not.toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.orders.fetchStatus).toBe('idle');
  });

  it('member (non-seller): buyer queries run, seller queries stay idle', async () => {
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.member?.id).toBe('user-1'));
    await waitFor(() => expect(svc.getOrders).toHaveBeenCalledTimes(1));
    expect(svc.getWatchedListings).toHaveBeenCalledTimes(1);
    expect(svc.getFollowing).toHaveBeenCalledTimes(1);
    expect(svc.getMessagingUnreadCount).toHaveBeenCalledTimes(1);
    expect(svc.getNotificationUnreadCount).toHaveBeenCalledTimes(1);
    expect(svc.getNotifications).toHaveBeenCalledWith(20);
    expect(svc.getSellerListings).not.toHaveBeenCalled();
    expect(svc.getSellerOrders).not.toHaveBeenCalled();
    expect(svc.getSellerBalance).not.toHaveBeenCalled();
    expect(result.current.isMemberCtx).toBe(true);
    expect(result.current.isSeller).toBe(false);
    expect(result.current.listings.fetchStatus).toBe('idle');
  });

  it('member seller with Stripe: seller queries run and stats are derived', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true, is_stripe_connected: true }));
    svc.getSellerListings.mockResolvedValue([listing('a'), listing('b'), listing('c', 'draft')]);
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.stats.activeListings).toBe(2));
    expect(result.current.stats.draftListings).toBe(1);
    expect(svc.getSellerOrders).toHaveBeenCalledTimes(1);
    expect(svc.getSellerBalance).toHaveBeenCalledTimes(1);
    expect(result.current.isSeller).toBe(true);
  });

  it('seller without Stripe never requests the balance', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(svc.getSellerListings).toHaveBeenCalled());
    expect(svc.getSellerBalance).not.toHaveBeenCalled();
    expect(result.current.balance.fetchStatus).toBe('idle');
  });

  it('shop ctx with listings-only role: no members/messaging/balance/personal-order requests', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    svc.getMyShopRole.mockResolvedValue(role({ ...NONE, listings: 'view' }));
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.permsReady).toBe(true));
    await waitFor(() => expect(svc.getSellerListings).toHaveBeenCalledTimes(1));
    expect(result.current.isShopCtx).toBe(true);
    expect(result.current.can('listings')).toBe(true);
    expect(result.current.can('members')).toBe(false);
    expect(svc.getShopInvites).not.toHaveBeenCalled();
    expect(svc.getOwnershipTransfer).not.toHaveBeenCalled();
    expect(svc.getShopMembers).not.toHaveBeenCalled();
    expect(svc.getMessagingUnreadCount).not.toHaveBeenCalled();
    expect(svc.getSellerBalance).not.toHaveBeenCalled();
    expect(svc.getSellerOrders).not.toHaveBeenCalled();
    expect(svc.getOrders).not.toHaveBeenCalled();
    expect(svc.getWatchedListings).not.toHaveBeenCalled();
    expect(svc.getFollowing).not.toHaveBeenCalled();
    expect(svc.getNotifications).toHaveBeenCalledWith(20);
    expect(svc.getShop).toHaveBeenCalledWith('shop-1');
  });

  it('shop ctx: nothing permission-gated fires while permissions are pending; all fire once resolved with full access', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    let resolveRole: (value: unknown) => void = () => {};
    svc.getMyShopRole.mockReturnValue(new Promise((resolve) => (resolveRole = resolve)));
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(svc.getMyShopRole).toHaveBeenCalled());
    expect(result.current.permsReady).toBe(false);
    expect(svc.getSellerListings).not.toHaveBeenCalled();
    expect(svc.getShopInvites).not.toHaveBeenCalled();
    resolveRole(
      role({
        ...NONE,
        listings: 'full',
        messaging: 'full',
        members: 'full',
        shop_settings: 'full',
      }),
    );
    await waitFor(() => expect(result.current.permsReady).toBe(true));
    await waitFor(() => expect(svc.getShopInvites).toHaveBeenCalledWith('shop-1'));
    expect(svc.getOwnershipTransfer).toHaveBeenCalledWith('shop-1');
    expect(svc.getShopMembers).toHaveBeenCalledWith('shop-1');
    expect(svc.getMessagingUnreadCount).toHaveBeenCalledTimes(1);
    expect(svc.getSellerListings).toHaveBeenCalledTimes(1);
  });

  it('showShopUpgrade: seller, no shops, 3 active listings → true; snoozed → false', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    svc.getSellerListings.mockResolvedValue([listing('a'), listing('b'), listing('c')]);
    const first = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(first.result.current.showShopUpgrade).toBe(true));
    expect(first.result.current.hasShops).toBe(false);
    snoozeShopUpgrade();
    const second = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(second.result.current.stats.activeListings).toBe(3));
    expect(second.result.current.showShopUpgrade).toBe(false);
  });
});

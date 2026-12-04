// src/features/dashboard/hooks/__tests__/use-hub-summary.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { deriveHubStats, snoozeShopUpgrade } from '@/features/dashboard/utils/derive-hub-stats';
import type { DashboardSummary } from '@/features/dashboard/types/summary';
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
  getOwnershipTransfer: vi.fn(),
  getDashboardSummary: vi.fn(),
}));
vi.mock('@/features/members/services/member', () => ({ getMember: svc.getMember }));
vi.mock('@/features/shops/services/shop', () => ({
  getShop: svc.getShop,
  getShopsByMember: svc.getShopsByMember,
  getShopMembers: svc.getShopMembers,
  getMyShopRole: svc.getMyShopRole,
}));
vi.mock('@/features/shops/services/shop-ownership-transfer', () => ({
  getOwnershipTransfer: svc.getOwnershipTransfer,
}));
vi.mock('@/features/dashboard/services/dashboard-summary', () => ({
  getDashboardSummary: svc.getDashboardSummary,
}));

const member = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  first_name: 'Ava',
  last_name: 'Stone',
  is_seller: false,
  is_stripe_connected: false,
  ...overrides,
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

function summary(overrides: Partial<DashboardSummary['stats']> = {}): DashboardSummary {
  return {
    context: 'member',
    stats: { ...deriveHubStats({}), ...overrides },
    sectionOrder: { first: 'buying', selling: 0, buying: 0 },
    canSeeListings: true,
    canSeeSales: true,
    counts: {
      saved: 0,
      following: 0,
      unreadMessages: 0,
      unreadNotifications: 0,
      pendingInvites: null,
    },
    activity: [],
  };
}

function createWrapper(
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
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
  svc.getOwnershipTransfer.mockResolvedValue(null);
  svc.getDashboardSummary.mockResolvedValue(summary());
});

describe('useHubSummary', () => {
  it('calls no service for a guest', () => {
    authState.user = null;
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    for (const fn of Object.values(svc)) expect(fn).not.toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.summary.fetchStatus).toBe('idle');
  });

  it('member: the whole first paint is one summary request', async () => {
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.layoutPending).toBe(false));
    expect(svc.getDashboardSummary).toHaveBeenCalledTimes(1);
    expect(svc.getShop).not.toHaveBeenCalled();
    expect(svc.getShopMembers).not.toHaveBeenCalled();
    expect(svc.getOwnershipTransfer).not.toHaveBeenCalled();
    expect(result.current.isMemberCtx).toBe(true);
  });

  it('reads stats and section order from the summary', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    svc.getDashboardSummary.mockResolvedValue({
      ...summary({ activeListings: 2, draftListings: 1 }),
      sectionOrder: { first: 'selling', selling: 2, buying: 0 },
    });
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.stats.activeListings).toBe(2));
    expect(result.current.stats.draftListings).toBe(1);
    expect(result.current.sectionOrder.first).toBe('selling');
    expect(result.current.isSeller).toBe(true);
  });

  it('uses a summary already in the cache (the server prefetch) without fetching on mount', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
    });
    client.setQueryData(['members', 'user-1'], member());
    client.setQueryData(['shops', 'member', 'user-1'], []);
    client.setQueryData(['dashboard', 'summary', 'member'], summary({ activeListings: 5 }));
    const { result } = renderHook(() => useHubSummary('member'), {
      wrapper: createWrapper(client),
    });
    expect(result.current.layoutPending).toBe(false);
    expect(result.current.stats.activeListings).toBe(5);
    expect(svc.getDashboardSummary).not.toHaveBeenCalled();
  });

  it('shop ctx: the summary is keyed by the shop; the Team details wait for Members', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    svc.getMyShopRole.mockResolvedValue(role({ ...NONE, listings: 'view' }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper(client) });
    await waitFor(() => expect(result.current.layoutPending).toBe(false));
    expect(result.current.isShopCtx).toBe(true);
    expect(client.getQueryData(['dashboard', 'summary', 'shop:shop-1'])).toBeDefined();
    expect(client.getQueryData(['dashboard', 'summary', 'member'])).toBeUndefined();
    expect(result.current.can('members')).toBe(false);
    expect(svc.getOwnershipTransfer).not.toHaveBeenCalled();
    expect(svc.getShopMembers).not.toHaveBeenCalled();
  });

  it('shop ctx: stays pending until permissions resolve, then fetches the Team details for Members', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    let resolveRole: (value: unknown) => void = () => {};
    svc.getMyShopRole.mockReturnValue(new Promise((resolve) => (resolveRole = resolve)));
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(svc.getMyShopRole).toHaveBeenCalled());
    expect(result.current.layoutPending).toBe(true);
    resolveRole(role({ ...NONE, members: 'full' }));
    await waitFor(() => expect(result.current.layoutPending).toBe(false));
    await waitFor(() => expect(svc.getOwnershipTransfer).toHaveBeenCalledWith('shop-1'));
    expect(svc.getShopMembers).toHaveBeenCalledWith('shop-1');
  });

  it('showShopUpgrade: seller, no shops, 3 active listings → true; snoozed → false', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    svc.getDashboardSummary.mockResolvedValue(summary({ activeListings: 3 }));
    const first = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(first.result.current.showShopUpgrade).toBe(true));
    expect(first.result.current.hasShops).toBe(false);
    snoozeShopUpgrade();
    const second = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(second.result.current.stats.activeListings).toBe(3));
    expect(second.result.current.showShopUpgrade).toBe(false);
  });
});

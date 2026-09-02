/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { useShellBadges } from '../use-shell-badges';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const getMessagesUnread = vi.hoisted(() => vi.fn());
const getNotificationsUnread = vi.hoisted(() => vi.fn());
const getMyShopRole = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/services/messaging', () => ({ getUnreadCount: getMessagesUnread }));
vi.mock('@/features/notifications/services/notifications', () => ({
  getUnreadCount: getNotificationsUnread,
}));
vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole }));

const shopRole = (messaging: 'full' | 'view' | 'none') => ({
  shop_roles: {
    slug: 'staff',
    permissions: {
      listings: 'none',
      pricing: 'none',
      orders: 'none',
      messaging,
      shop_settings: 'none',
      members: 'none',
    },
  },
});

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

const asShop = () =>
  useContextStore.setState({
    activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
  });

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  getMessagesUnread.mockResolvedValue({ count: 0 });
  getNotificationsUnread.mockResolvedValue({ count: 0 });
});

describe('useShellBadges', () => {
  it('never calls the unread services for a guest', async () => {
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await Promise.resolve();
    expect(getMessagesUnread).not.toHaveBeenCalled();
    expect(getNotificationsUnread).not.toHaveBeenCalled();
    expect(result.current).toEqual({
      inboxDot: false,
      inboxCount: 0,
      accountDot: false,
      accountCount: 0,
    });
  });

  it('shows both dots for a member with unread messages and notifications', async () => {
    authState.user = { id: 'u1' };
    getMessagesUnread.mockResolvedValue({ count: 3 });
    getNotificationsUnread.mockResolvedValue({ count: 1 });
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.inboxDot).toBe(true));
    await waitFor(() => expect(result.current.accountDot).toBe(true));
    expect(result.current.inboxCount).toBe(3);
    expect(result.current.accountCount).toBe(1);
    expect(getMyShopRole).not.toHaveBeenCalled();
  });

  it('keeps the dots off at zero counts', async () => {
    authState.user = { id: 'u1' };
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(getMessagesUnread).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(getNotificationsUnread).toHaveBeenCalledTimes(1));
    expect(result.current.inboxDot).toBe(false);
    expect(result.current.accountDot).toBe(false);
  });

  it('does not call the messages unread service while shop permissions are pending', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockReturnValue(new Promise(() => {}));
    asShop();
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(getMyShopRole).toHaveBeenCalledWith('shop-1'));
    await waitFor(() => expect(getNotificationsUnread).toHaveBeenCalledTimes(1));
    expect(getMessagesUnread).not.toHaveBeenCalled();
    expect(result.current.inboxDot).toBe(false);
  });

  it('does not call the messages unread service in a shop without messaging access', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockResolvedValue(shopRole('none'));
    asShop();
    renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(getMyShopRole).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(getNotificationsUnread).toHaveBeenCalledTimes(1));
    expect(getMessagesUnread).not.toHaveBeenCalled();
  });

  it('calls the messages unread service in a shop with messaging access', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockResolvedValue(shopRole('view'));
    getMessagesUnread.mockResolvedValue({ count: 2 });
    asShop();
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.inboxDot).toBe(true));
    expect(result.current.inboxCount).toBe(2);
  });
});

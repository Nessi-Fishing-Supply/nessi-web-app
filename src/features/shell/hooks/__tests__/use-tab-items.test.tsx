/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { MouseEvent, ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { useTabItems } from '../use-tab-items';

const nav = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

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

const gateEvent = (button: HTMLButtonElement) =>
  ({ currentTarget: button }) as unknown as MouseEvent<HTMLButtonElement>;

const asShop = () =>
  useContextStore.setState({
    activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
  });

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  nav.pathname = '/';
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  getMessagesUnread.mockResolvedValue({ count: 0 });
  getNotificationsUnread.mockResolvedValue({ count: 0 });
  // happy-dom's real matchMedia matches (min-width: 1024px) and would short-circuit openGate.
  vi.stubGlobal(
    'matchMedia',
    vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useTabItems', () => {
  it('returns the four tabs in order with no gates while auth is resolving', () => {
    authState.isLoading = true;
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    expect(result.current.map((t) => t.id)).toEqual(['home', 'browse', 'inbox', 'saved']);
    expect(result.current.every((t) => t.gate === undefined && !t.busy)).toBe(true);
    expect(result.current[0].isActive).toBe(true);
  });

  it('gates Messages and Saved for a resolved guest, carrying the tab href as the continuation', () => {
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    const [home, browse, inbox, saved] = result.current;
    expect(home.gate).toBeUndefined();
    expect(browse.gate).toBeUndefined();
    const opener = document.createElement('button');
    inbox.gate!(gateEvent(opener));
    expect(useShellStore.getState().gate).toEqual({
      reason: 'inbox-guest',
      returnFocusTo: opener,
      continueWith: { kind: 'href', href: '/dashboard/messages' },
    });
    saved.gate!(gateEvent(opener));
    expect(useShellStore.getState().gate).toEqual({
      reason: 'saved-guest',
      returnFocusTo: opener,
      continueWith: { kind: 'href', href: '/dashboard/watchlist' },
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('renders plain links for a member and folds the unread count into the Messages dot', async () => {
    authState.user = { id: 'u1' };
    getMessagesUnread.mockResolvedValue({ count: 3 });
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current[2].dot).toBe(true));
    expect(result.current[2].dotLabel).toBe('3 unread');
    expect(result.current.every((t) => t.gate === undefined && !t.busy)).toBe(true);
  });

  it('marks the tab whose isActive matches the pathname', () => {
    nav.pathname = '/dashboard/following';
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    expect(result.current.map((t) => t.isActive)).toEqual([false, false, false, true]);
  });

  it('renders Messages as a busy link while shop permissions are pending', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockReturnValue(new Promise(() => {}));
    asShop();
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    await waitFor(() => expect(getMyShopRole).toHaveBeenCalledWith('shop-1'));
    expect(result.current[2].busy).toBe(true);
    expect(result.current[2].gate).toBeUndefined();
    expect(result.current[3].gate).toBeUndefined();
    expect(result.current[3].busy).toBeUndefined();
  });

  it('gates Messages with inbox-no-permission once a shop role without messaging resolves', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockResolvedValue(shopRole('none'));
    asShop();
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current[2].gate).toBeDefined());
    expect(result.current[2].busy).toBeUndefined();
    const opener = document.createElement('button');
    result.current[2].gate!(gateEvent(opener));
    expect(useShellStore.getState().gate).toEqual({
      reason: 'inbox-no-permission',
      returnFocusTo: opener,
      continueWith: null,
    });
  });

  it('decides every tab in shop context from the shop route table, as the side nav does', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockResolvedValue(shopRole('none'));
    asShop();
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current[2].gate).toBeDefined());
    const { canOpenInShop } = await import('@/features/shops/config/shop-route-access');
    const perms = shopRole('none').shop_roles.permissions;
    for (const tab of result.current.filter((t) => t.id !== 'home' && t.id !== 'browse')) {
      expect(!!tab.gate).toBe(!canOpenInShop(tab.href, perms as never));
      // A tab the role cannot open carries no unread dot for the shop's inbox.
      if (tab.gate) expect(tab.dot).toBeFalsy();
    }
  });

  it('renders Messages as a plain link in a shop with messaging access', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockResolvedValue(shopRole('view'));
    asShop();
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current[2].busy).toBeUndefined());
    expect(result.current[2].gate).toBeUndefined();
  });
});

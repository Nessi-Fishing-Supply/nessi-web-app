/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { useShellIdentity } from '../use-shell-identity';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

const getShop = vi.hoisted(() => vi.fn());
vi.mock('@/features/shops/services/shop', () => ({ getShop }));

const MEMBER = {
  id: 'user-1',
  first_name: 'Alex',
  last_name: 'Holloway',
  avatar_url: 'https://cdn.test/alex.webp',
  is_seller: false,
};

const SHOP = { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null, slug: 'reel-deals' };

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  getMember.mockResolvedValue(MEMBER);
  getShop.mockResolvedValue(SHOP);
});

describe('useShellIdentity', () => {
  it('is ready immediately for a guest with an empty identity', () => {
    const { result } = renderHook(() => useShellIdentity(), { wrapper: createWrapper() });

    expect(result.current.isReady).toBe(true);
    expect(result.current.displayName).toBe('');
    expect(result.current.avatarUrl).toBeNull();
    expect(result.current.isShop).toBe(false);
    expect(result.current.memberName).toBeNull();
    expect(result.current.shopName).toBeNull();
    expect(getMember).not.toHaveBeenCalled();
  });

  it('is not ready while auth is still loading', () => {
    authState.isLoading = true;

    const { result } = renderHook(() => useShellIdentity(), { wrapper: createWrapper() });

    expect(result.current.isReady).toBe(false);
    expect(result.current.displayName).toBe('');
  });

  it('uses the members-row name and avatar in member context', async () => {
    authState.user = { id: 'user-1' };

    const { result } = renderHook(() => useShellIdentity(), { wrapper: createWrapper() });

    expect(result.current.isReady).toBe(false);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    expect(result.current.displayName).toBe('Alex Holloway');
    expect(result.current.memberName).toBe('Alex Holloway');
    expect(result.current.avatarUrl).toBe('https://cdn.test/alex.webp');
    expect(result.current.isShop).toBe(false);
    expect(result.current.colorSeed).toBe('user-1');
    expect(result.current.shopName).toBeNull();
    expect(getShop).not.toHaveBeenCalled();
  });

  it('uses the active shop name in shop context and flags isShop', async () => {
    authState.user = { id: 'user-1' };
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });

    const { result } = renderHook(() => useShellIdentity(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isReady).toBe(true));

    expect(result.current.displayName).toBe('Reel Deals');
    expect(result.current.shopName).toBe('Reel Deals');
    expect(result.current.memberName).toBe('Alex Holloway');
    expect(result.current.isShop).toBe(true);
    expect(result.current.colorSeed).toBe('shop-1');
    expect(result.current.avatarUrl).toBeNull();
    expect(getShop).toHaveBeenCalledWith('shop-1');
  });
});

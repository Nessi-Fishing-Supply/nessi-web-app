/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { useSellEntry } from '../use-sell-entry';

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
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

const getMember = vi.hoisted(() => vi.fn());
const getMyShopRole = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));
vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole }));

const memberRow = (isSeller: boolean) =>
  ({ id: 'u1', first_name: 'Ada', last_name: 'Lovelace', is_seller: isSeller }) as any;
const shopRole = (listings: 'full' | 'none') => ({
  shop_roles: {
    slug: 'staff',
    permissions: {
      listings,
      pricing: 'none',
      orders: 'none',
      messaging: 'none',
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
  useShellStore.getState().reset();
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

describe('useSellEntry', () => {
  it('guest → opens the sell-guest gate with a sell continuation', () => {
    const opener = document.createElement('button');
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    expect(result.current.busy).toBe(false);
    result.current.onSell(opener);
    expect(useShellStore.getState().gate).toEqual({
      reason: 'sell-guest',
      returnFocusTo: opener,
      continueWith: { kind: 'sell' },
    });
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('auth loading → busy; the tap waits and does nothing yet', () => {
    authState.isLoading = true;
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    expect(result.current.busy).toBe(true);
    act(() => result.current.onSell(null));
    expect(useShellStore.getState().gate).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('a tap while the session resolves, for a signed-in seller → the wizard, never the guest gate', async () => {
    authState.isLoading = true;
    getMember.mockResolvedValue(memberRow(true));
    const { result, rerender } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    act(() => result.current.onSell(null));

    authState.isLoading = false;
    authState.user = { id: 'u1' };
    rerender();

    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new'));
    expect(nav.push).toHaveBeenCalledTimes(1);
    expect(useShellStore.getState().gate).toBeNull();
  });

  it('a tap while the session resolves, for a guest → the sell-guest gate once', () => {
    authState.isLoading = true;
    const opener = document.createElement('button');
    const { result, rerender } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    act(() => result.current.onSell(opener));

    authState.isLoading = false;
    rerender();
    expect(useShellStore.getState().gate).toEqual({
      reason: 'sell-guest',
      returnFocusTo: opener,
      continueWith: { kind: 'sell' },
    });
    useShellStore.getState().closeGate();
    rerender();
    expect(useShellStore.getState().gate).toBeNull();
  });

  it('member row loading → busy; the tap waits for it', async () => {
    authState.user = { id: 'u1' };
    let resolveMember: (row: unknown) => void = () => {};
    getMember.mockReturnValue(new Promise((resolve) => (resolveMember = resolve)));
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    expect(result.current.busy).toBe(true);
    act(() => result.current.onSell(null));
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    expect(nav.push).not.toHaveBeenCalled();

    resolveMember(memberRow(false));
    await waitFor(() => expect(useShellStore.getState().sellerOnboardingOpen).toBe(true));
  });

  it('non-seller → opens the shared SellerOnboardingModal', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(false));
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.busy).toBe(false));
    result.current.onSell(null);
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(true);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('seller → pushes the create-listing wizard', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(true));
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.busy).toBe(false));
    result.current.onSell(null);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new');
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
  });

  it('shop context with listings access → pushes the wizard (busy while permissions pend)', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(false));
    getMyShopRole.mockResolvedValue(shopRole('full'));
    asShop();
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    expect(result.current.busy).toBe(true);
    await waitFor(() => expect(result.current.busy).toBe(false));
    result.current.onSell(null);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new');
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
  });

  it('shop context without listings access → opens the sell-no-permission gate', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(true));
    getMyShopRole.mockResolvedValue(shopRole('none'));
    asShop();
    const opener = document.createElement('button');
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.busy).toBe(false));
    result.current.onSell(opener);
    expect(useShellStore.getState().gate).toEqual({
      reason: 'sell-no-permission',
      returnFocusTo: opener,
      continueWith: null,
    });
    expect(nav.push).not.toHaveBeenCalled();
  });
});

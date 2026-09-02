/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import SessionEffects from '../index';

const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: false,
}));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({
  pathname: '/',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

const subscribeToTable = vi.hoisted(() => vi.fn(() => () => {}));
vi.mock('@/libs/supabase/realtime', () => ({ subscribeToTable }));

// Hooks owned by other features: mounted once, behaviour tested in their own suites
const useCartMerge = vi.hoisted(() => vi.fn());
const useRecentlyViewedMerge = vi.hoisted(() => vi.fn());
const useOnlineStatus = vi.hoisted(() => vi.fn());
vi.mock('@/features/cart/hooks/use-cart-merge', () => ({ useCartMerge }));
vi.mock('@/features/recently-viewed/hooks/use-recently-viewed-merge', () => ({
  useRecentlyViewedMerge,
}));
vi.mock('@/features/messaging/hooks/use-online-status', () => ({ useOnlineStatus }));

let queryClient: QueryClient;

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function renderEffects() {
  return render(<SessionEffects />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  nav.pathname = '/';
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
});

describe('SessionEffects — session hooks', () => {
  it('mounts the merge and heartbeat hooks once', () => {
    renderEffects();
    expect(useCartMerge).toHaveBeenCalledTimes(1);
    expect(useRecentlyViewedMerge).toHaveBeenCalledTimes(1);
    expect(useOnlineStatus).toHaveBeenCalledTimes(1);
    expect(useOnlineStatus).toHaveBeenCalledWith(false);
  });

  it('never opens a realtime channel for a guest', () => {
    renderEffects();
    expect(subscribeToTable).not.toHaveBeenCalled();
  });

  it('opens exactly two realtime channels for a member', () => {
    authState.user = { id: 'user-1' };
    renderEffects();
    expect(subscribeToTable).toHaveBeenCalledTimes(2);
    const channels = subscribeToTable.mock.calls.map(
      (call) => (call as unknown as [{ channelName: string }])[0].channelName,
    );
    expect(channels).toEqual(['realtime-unread-user-1', 'realtime-notifications-user-1']);
    expect(useOnlineStatus).toHaveBeenCalledWith(true);
  });
});

describe('SessionEffects — context change subscription', () => {
  it('invalidates the messages and orders prefixes when the context changes', () => {
    renderEffects();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    act(() => {
      useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['messages'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders'] });
    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it('does not invalidate when the context is re-set to the same value', () => {
    renderEffects();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    act(() => {
      useContextStore.getState().switchToMember();
    });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('unsubscribes on unmount', () => {
    const { unmount } = renderEffects();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    unmount();
    act(() => {
      useContextStore.getState().switchToShop('shop-1');
    });
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('SessionEffects — sign-out watcher', () => {
  it('on /dashboard/*: resets context, replaces to /, toasts, clears pendingSell and the auth modal', () => {
    authState.user = { id: 'user-1' };
    nav.pathname = '/dashboard/orders';
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    useShellStore.getState().setPendingSell(true);
    useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } });
    const { rerender } = renderEffects();

    authState.user = null;
    rerender(<SessionEffects />);

    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(nav.replace).toHaveBeenCalledWith('/');
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: "You've been signed out",
      description: 'Sign in again to get back to your account.',
    });
    expect(useShellStore.getState().pendingSell).toBe(false);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(useAuthModalStore.getState().continueWith).toBeNull();
  });

  it('with signingOut set: no toast and no replace (useLogout owns the redirect)', () => {
    authState.user = { id: 'user-1' };
    nav.pathname = '/dashboard/account';
    useShellStore.getState().setPendingSell(true);
    const { rerender } = renderEffects();

    useShellStore.getState().setSigningOut(true);
    authState.user = null;
    rerender(<SessionEffects />);

    expect(nav.replace).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    expect(useShellStore.getState().pendingSell).toBe(false);
  });

  it('outside /dashboard: clears pendingSell and the modal but does not navigate or toast', () => {
    authState.user = { id: 'user-1' };
    nav.pathname = '/listing/abc';
    useShellStore.getState().setPendingSell(true);
    const { rerender } = renderEffects();

    authState.user = null;
    rerender(<SessionEffects />);

    expect(nav.replace).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    expect(useShellStore.getState().pendingSell).toBe(false);
  });

  it('null → user clears signingOut', () => {
    useShellStore.getState().setSigningOut(true);
    const { rerender } = renderEffects();

    authState.user = { id: 'user-1' };
    rerender(<SessionEffects />);

    expect(useShellStore.getState().signingOut).toBe(false);
  });

  it('a route change alone never triggers the watcher', () => {
    authState.user = { id: 'user-1' };
    nav.pathname = '/dashboard';
    const { rerender } = renderEffects();
    nav.pathname = '/dashboard/orders';
    rerender(<SessionEffects />);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });
});

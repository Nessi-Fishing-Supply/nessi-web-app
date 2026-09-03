/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import type { Continuation, NavGateReason } from '@/features/shell/types';
import NavGateSheet from '../index';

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

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const getMember = vi.hoisted(() => vi.fn());
const getShop = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));
vi.mock('@/features/shops/services/shop', () => ({ getShop }));

const memberRow = { id: 'u1', first_name: 'Ada', last_name: 'Lovelace' };

function renderSheet({ seedMember = true }: { seedMember?: boolean } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // In the app the signed-in member's row is already cached by the header, so seed the same
  // ['members', userId] key here instead of racing getMember before the click.
  if (seedMember) queryClient.setQueryData(['members', 'u1'], memberRow);
  return render(
    <QueryClientProvider client={queryClient}>
      <NavGateSheet />
    </QueryClientProvider>,
  );
}

const openGate = (
  reason: NavGateReason,
  returnFocusTo: HTMLElement | null = null,
  continueWith: Continuation | null = null,
) => act(() => useShellStore.setState({ gate: { reason, returnFocusTo, continueWith } }));

const asShop = () =>
  act(() =>
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    }),
  );

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  getMember.mockResolvedValue(memberRow);
  getShop.mockResolvedValue(null);
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NavGateSheet', () => {
  it('titles the sheet per reason', () => {
    renderSheet();
    openGate('inbox-guest');
    expect(
      screen.getByRole('dialog', { name: 'Sign in to see your messages' }),
    ).toBeInTheDocument();
    openGate('saved-guest');
    expect(
      screen.getByRole('dialog', { name: 'Sign in to see your saved gear' }),
    ).toBeInTheDocument();
    openGate('sell-guest');
    expect(screen.getByRole('dialog', { name: 'Sign in to sell your gear' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'How selling works' })).toHaveAttribute(
      'href',
      '/sell',
    );
    asShop();
    openGate('inbox-no-permission');
    expect(
      screen.getByRole('dialog', { name: "Your role can't view messages for Reel Deals" }),
    ).toBeInTheDocument();
    openGate('sell-no-permission');
    expect(
      screen.getByRole('dialog', { name: "Your role can't create listings for Reel Deals" }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stay in Reel Deals' })).toBeInTheDocument();
  });

  it('"Sign in" closes the gate and opens the login modal with the opener and continuation', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    const continueWith: Continuation = { kind: 'href', href: '/dashboard/messages' };
    renderSheet();
    openGate('inbox-guest', opener, continueWith);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(useShellStore.getState().gate).toBeNull();
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(useAuthModalStore.getState().returnFocusTo).toBe(opener);
    expect(useAuthModalStore.getState().continueWith).toEqual(continueWith);
  });

  it('"Create an account" closes the gate and opens the register modal with the continuation', () => {
    const opener = document.createElement('button');
    renderSheet();
    openGate('sell-guest', opener, { kind: 'sell' });
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(useShellStore.getState().gate).toBeNull();
    expect(useAuthModalStore.getState().modal).toBe('register');
    expect(useAuthModalStore.getState().returnFocusTo).toBe(opener);
    expect(useAuthModalStore.getState().continueWith).toEqual({ kind: 'sell' });
  });

  it('"Keep browsing" clears the gate without any continuation', () => {
    renderSheet();
    openGate('saved-guest', null, { kind: 'href', href: '/dashboard/watchlist' });
    fireEvent.click(screen.getByRole('button', { name: 'Keep browsing' }));
    expect(useShellStore.getState().gate).toBeNull();
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(useAuthModalStore.getState().continueWith).toBeNull();
  });

  it('"Switch to my profile" switches context, toasts the member name and pushes the Inbox for inbox-no-permission', () => {
    authState.user = { id: 'u1' };
    asShop();
    renderSheet();
    openGate('inbox-no-permission');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Now acting as Ada Lovelace',
      description: 'Your context has been switched.',
    });
    expect(nav.push).toHaveBeenCalledWith('/dashboard/messages');
    expect(useShellStore.getState().gate).toBeNull();
    expect(useShellStore.getState().pendingSell).toBe(false);
  });

  it('"Switch to my profile" sets pendingSell for sell-no-permission instead of navigating', () => {
    authState.user = { id: 'u1' };
    asShop();
    renderSheet();
    openGate('sell-no-permission');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success', message: 'Now acting as Ada Lovelace' }),
    );
    expect(useShellStore.getState().pendingSell).toBe(true);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('"Switch to my profile" is a no-op switch (no toast) when the context is already member', () => {
    authState.user = { id: 'u1' };
    asShop();
    renderSheet();
    openGate('inbox-no-permission');
    // e.g. a context revocation landed while the sheet was open
    act(() => useContextStore.getState().switchToMember());
    fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).not.toHaveBeenCalled();
    expect(nav.push).toHaveBeenCalledWith('/dashboard/messages');
    expect(useShellStore.getState().gate).toBeNull();
  });

  it('still switches and toasts a "your profile" fallback when the member row is not cached yet', () => {
    authState.user = { id: 'u1' };
    getMember.mockReturnValue(new Promise(() => {}));
    asShop();
    renderSheet({ seedMember: false });
    openGate('sell-no-permission');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Now acting as your profile',
      description: 'Your context has been switched.',
    });
    expect(useShellStore.getState().pendingSell).toBe(true);
    expect(useShellStore.getState().gate).toBeNull();
  });

  it('"Stay in {shop}" just closes the gate', () => {
    asShop();
    renderSheet();
    openGate('inbox-no-permission');
    fireEvent.click(screen.getByRole('button', { name: 'Stay in Reel Deals' }));
    expect(useShellStore.getState().gate).toBeNull();
    expect(useContextStore.getState().activeContext.type).toBe('shop');
  });

  it('no-permission "Switch to my profile" switches via useContextSwitch (one toast), closes the gate and flags pendingSell', () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    useShellStore.setState({
      gate: { reason: 'sell-no-permission', returnFocusTo: null, continueWith: null },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <NavGateSheet />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(useShellStore.getState().gate).toBeNull();
    expect(useShellStore.getState().pendingSell).toBe(true);
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: expect.stringMatching(/^Now acting as /),
      description: 'Your context has been switched.',
    });
  });

  it('moves initial focus to the first action button', async () => {
    renderSheet();
    openGate('inbox-guest');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign in' })).toHaveFocus());
  });

  it('keeps its buttons inert while closed', () => {
    renderSheet();
    const signIn = screen.getByRole('button', { name: 'Sign in', hidden: true });
    expect(signIn.closest('[inert]')).not.toBeNull();
    openGate('inbox-guest');
    expect(screen.getByRole('button', { name: 'Sign in' }).closest('[inert]')).toBeNull();
  });
});

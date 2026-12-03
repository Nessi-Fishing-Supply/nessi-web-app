/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import SellCta from '../index';

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/sell',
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

function renderCta() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SellCta />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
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

describe('SellCta', () => {
  it('guest click → opens the register modal with a sell continuation and the button as return target', () => {
    renderCta();
    const button = screen.getByRole('button', { name: 'Get started' });
    expect(button).toHaveAttribute('aria-busy', 'false');
    expect(button).toBeEnabled();
    fireEvent.click(button);
    const auth = useAuthModalStore.getState();
    expect(auth.modal).toBe('register');
    expect(auth.continueWith).toEqual({ kind: 'sell' });
    expect(auth.returnFocusTo).toBe(button);
    expect(useShellStore.getState().gate).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('seller click → pushes the create-listing wizard', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue({ id: 'u1', is_seller: true });
    renderCta();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Get started' })).toHaveAttribute(
        'aria-busy',
        'false',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Get started' }));
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('is aria-busy and inert (but still focusable) while auth is loading', () => {
    authState.isLoading = true;
    renderCta();
    const button = screen.getByRole('button', { name: 'Get started' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(button);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
  });
});

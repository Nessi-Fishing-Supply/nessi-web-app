/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import SellEntryController from '../index';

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

vi.mock('@/features/shell/components/nav-gate-sheet', () => ({
  default: () => <div data-testid="nav-gate-sheet" />,
}));

vi.mock('@/features/members/components/seller-onboarding-modal', () => ({
  default: ({
    isOpen,
    userId,
    onComplete,
    onClose,
  }: {
    isOpen: boolean;
    userId: string;
    onComplete: (path: 'free' | 'shop') => void;
    onClose: () => void;
  }) => (
    <div data-testid="seller-onboarding-modal" data-open={String(isOpen)} data-user-id={userId}>
      <button type="button" onClick={() => onComplete('free')}>
        complete free
      </button>
      <button type="button" onClick={() => onComplete('shop')}>
        complete shop
      </button>
      <button type="button" onClick={onClose}>
        close modal
      </button>
    </div>
  ),
}));

const memberRow = (isSeller: boolean) =>
  ({ id: 'u1', first_name: 'Ada', last_name: 'Lovelace', is_seller: isSeller }) as any;

function renderController() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SellEntryController />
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
});

describe('SellEntryController', () => {
  it('renders the gate sheet and no onboarding modal for a guest', () => {
    renderController();
    expect(screen.getByTestId('nav-gate-sheet')).toBeInTheDocument();
    expect(screen.queryByTestId('seller-onboarding-modal')).not.toBeInTheDocument();
  });

  it('passes userId to SellerOnboardingModal and routes onComplete', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(false));
    renderController();
    const modal = screen.getByTestId('seller-onboarding-modal');
    expect(modal).toHaveAttribute('data-user-id', 'u1');
    expect(modal).toHaveAttribute('data-open', 'false');

    act(() => useShellStore.getState().openSellerOnboarding());
    expect(screen.getByTestId('seller-onboarding-modal')).toHaveAttribute('data-open', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'complete free' }));
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new');

    act(() => useShellStore.getState().openSellerOnboarding());
    fireEvent.click(screen.getByRole('button', { name: 'complete shop' }));
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    expect(nav.push).toHaveBeenLastCalledWith('/dashboard/shop/create');

    act(() => useShellStore.getState().openSellerOnboarding());
    fireEvent.click(screen.getByRole('button', { name: 'close modal' }));
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
  });

  it('runs the sell decision tree once when pendingSell is set and the seller resolves', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(true));
    useShellStore.getState().setPendingSell(true);
    renderController();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new'));
    expect(nav.push).toHaveBeenCalledTimes(1);
    expect(useShellStore.getState().pendingSell).toBe(false);
  });

  it('opens the onboarding modal for a pending sell by a non-seller', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(false));
    useShellStore.getState().setPendingSell(true);
    renderController();
    await waitFor(() => expect(useShellStore.getState().sellerOnboardingOpen).toBe(true));
    expect(useShellStore.getState().pendingSell).toBe(false);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('does nothing while the member row is still loading', async () => {
    authState.user = { id: 'u1' };
    getMember.mockReturnValue(new Promise(() => {}));
    useShellStore.getState().setPendingSell(true);
    renderController();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(nav.push).not.toHaveBeenCalled();
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    expect(useShellStore.getState().pendingSell).toBe(true);
  });
});

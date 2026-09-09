/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import CartPage from '../cart-page';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
}));

// Mock the cart services (not the hooks) — a guest must never call any of them
const cartService = vi.hoisted(() => ({
  getCart: vi.fn(),
  getCartCount: vi.fn(),
  addToCart: vi.fn(),
  removeFromCart: vi.fn(),
  clearCart: vi.fn(),
  validateCart: vi.fn(),
  mergeGuestCart: vi.fn(),
  refreshExpiry: vi.fn(),
}));
vi.mock('@/features/cart/services/cart', () => cartService);

vi.mock('@/features/listings/components/also-liked-strip', () => ({
  default: () => null,
}));

// STORAGE_KEY in @/features/cart/utils/guest-cart
const GUEST_CART_KEY = 'nessi_cart';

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
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useAuthModalStore.getState().reset();
});

describe('CartPage — guest', () => {
  it('opens the login modal from the checkout button instead of linking to /auth/login', () => {
    localStorage.setItem(
      GUEST_CART_KEY,
      JSON.stringify([
        { listingId: 'listing-1', priceAtAdd: 4500, addedAt: new Date().toISOString() },
      ]),
    );
    render(<CartPage />, { wrapper: createWrapper() });

    // There is no standalone login route; auth is dialog-only.
    expect(screen.queryByRole('link', { name: /sign in/i })).toBeNull();
    expect(document.querySelector('a[href="/auth/login"]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Sign in to check out' }));

    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(cartService.getCart).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('sends a guest with an empty cart to browse, not back to the front page', () => {
    render(<CartPage />, { wrapper: createWrapper() });
    // /search is the surface that lists everything; `/` is an editorial page that happens to
    // carry a grid. Someone who has just been told their cart is empty wants the former.
    expect(screen.getByRole('link', { name: 'Browse gear' })).toHaveAttribute('href', '/search');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});

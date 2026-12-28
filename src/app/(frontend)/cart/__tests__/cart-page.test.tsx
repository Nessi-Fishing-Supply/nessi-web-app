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

// One row as GET /api/cart/guest returns it.
const GUEST_ROW = {
  id: 'guest-listing-1',
  listing_id: 'listing-1',
  quantity: 1,
  price_at_add: 4500,
  fulfillment_method: null,
  hold: null,
  listing: {
    title: 'Penn Battle III 3000',
    price_cents: 4500,
    cover_photo_url: null,
    listing_photos: [],
    status: 'active',
    condition: 'good',
    quantity: 1,
    shipping_paid_by: 'seller',
    shipping_price_cents: null,
    local_pickup: false,
    location_city: null,
    location_state: null,
    seller: null,
  },
};

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useAuthModalStore.getState().reset();
});

describe('CartPage — guest', () => {
  it('opens the login modal from the checkout button instead of linking to /auth/login', async () => {
    localStorage.setItem(
      GUEST_CART_KEY,
      JSON.stringify([
        { listingId: 'listing-1', priceAtAdd: 4500, addedAt: new Date().toISOString() },
      ]),
    );
    // The guest cart's rows come from /api/cart/guest; the checkout button sits with the totals,
    // so it exists once they do.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify([GUEST_ROW]), { status: 200 })),
    );
    render(<CartPage />, { wrapper: createWrapper() });

    // The order summary's and the phone bar's (a stylesheet shows one per width; none loads here).
    const buttons = await screen.findAllByRole('button', { name: 'Sign In to Check Out' });
    expect(buttons).toHaveLength(2);

    // There is no standalone login route; auth is dialog-only.
    expect(screen.queryByRole('link', { name: /sign in/i })).toBeNull();
    expect(document.querySelector('a[href="/auth/login"]')).toBeNull();

    fireEvent.click(buttons[0]);

    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(cartService.getCart).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('sends a guest with an empty cart to browse, not back to the front page', () => {
    render(<CartPage />, { wrapper: createWrapper() });
    // /search is the surface that lists everything; `/` is an editorial page that happens to
    // carry a grid. Someone who has just been told their cart is empty wants the former.
    expect(screen.getByRole('link', { name: 'Browse Gear' })).toHaveAttribute('href', '/search');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});

/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const cart = { inCart: false };
const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: false,
}));
const authAdd = vi.hoisted(() => vi.fn());
const guestAdd = vi.hoisted(() => vi.fn());
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('@/features/cart/hooks/use-cart', () => ({
  useAddToCart: () => ({ mutate: authAdd, isPending: false }),
  useCart: () => ({ data: [] }),
}));
vi.mock('@/features/cart/hooks/use-guest-cart', () => ({
  useGuestCart: () => ({
    isInCart: () => cart.inCart,
    add: () => {
      guestAdd();
      cart.inCart = true;
      return 'added';
    },
  }),
}));
vi.mock('@/features/context/stores/context-store', () => ({
  default: { use: { activeContext: () => ({ type: 'member' }) } },
}));

import AddToCartButton from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  cart.inCart = false;
  authState.user = null;
  authState.isLoading = false;
});

describe('AddToCartButton', () => {
  it('hands focus to the "In your cart" link that replaces it (A-S1)', () => {
    const { rerender } = render(<AddToCartButton listingId="l1" priceCents={1000} sellerId="s1" />);
    const button = screen.getByRole('button', { name: 'Add to cart' });
    button.focus();
    fireEvent.click(button);
    // The guest cart store would re-render the component; do it by hand.
    rerender(<AddToCartButton listingId="l1" priceCents={1000} sellerId="s1" />);
    expect(screen.getByRole('link', { name: 'In your cart · View cart' })).toHaveFocus();
  });
});

describe('AddToCartButton before the session is known', () => {
  it('a signed-in member who taps while the session resolves adds to their account cart', () => {
    authState.isLoading = true;
    const { rerender } = render(<AddToCartButton listingId="l1" priceCents={1000} sellerId="s1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(authAdd).not.toHaveBeenCalled();
    expect(guestAdd).not.toHaveBeenCalled();

    authState.isLoading = false;
    authState.user = { id: 'member-1' };
    rerender(<AddToCartButton listingId="l1" priceCents={1000} sellerId="s1" />);

    expect(authAdd).toHaveBeenCalledTimes(1);
    expect(guestAdd).not.toHaveBeenCalled();
  });

  it('a visitor who turns out to be a guest adds to the guest cart', () => {
    authState.isLoading = true;
    const { rerender } = render(<AddToCartButton listingId="l1" priceCents={1000} sellerId="s1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    authState.isLoading = false;
    rerender(<AddToCartButton listingId="l1" priceCents={1000} sellerId="s1" />);
    expect(guestAdd).toHaveBeenCalledTimes(1);
    expect(authAdd).not.toHaveBeenCalled();
  });
});

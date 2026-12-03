/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const cart = { inCart: false };
vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('@/features/cart/hooks/use-cart', () => ({
  useAddToCart: () => ({ mutate: vi.fn(), isPending: false }),
  useCart: () => ({ data: [] }),
}));
vi.mock('@/features/cart/hooks/use-guest-cart', () => ({
  useGuestCart: () => ({
    isInCart: () => cart.inCart,
    add: () => {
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
  cart.inCart = false;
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

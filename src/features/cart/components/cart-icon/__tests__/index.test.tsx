/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import CartIcon from '../index';

const badge = vi.hoisted(() => ({ count: 0 }));

vi.mock('@/features/cart/hooks/use-cart', () => ({
  useCartBadgeCount: () => badge.count,
}));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  badge.count = 0;
});

describe('CartIcon', () => {
  it('links to /cart with a plain "Cart" label when empty', () => {
    render(<CartIcon />);
    const link = screen.getByRole('link', { name: 'Cart' });
    expect(link).toHaveAttribute('href', '/cart');
  });

  it('folds the count into the label and shows a hidden numeric badge', () => {
    badge.count = 3;
    render(<CartIcon />);
    expect(screen.getByRole('link', { name: 'Cart, 3 items' })).toBeInTheDocument();
    expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');
  });

  it('says "1 item", not "1 items"', () => {
    badge.count = 1;
    render(<CartIcon />);
    expect(screen.getByRole('link', { name: 'Cart, 1 item' })).toBeInTheDocument();
  });
});

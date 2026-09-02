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
    expect(link.className).not.toMatch(/light/);
  });

  it('folds the count into the label and shows a hidden numeric badge', () => {
    badge.count = 3;
    render(<CartIcon />);
    expect(screen.getByRole('link', { name: 'Cart, 3 items' })).toBeInTheDocument();
    expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');
  });

  it('adds the light class for tone="light"', () => {
    render(<CartIcon tone="light" />);
    expect(screen.getByRole('link', { name: 'Cart' }).className).toMatch(/light/);
  });

  it('appends a custom className', () => {
    render(<CartIcon className="extra" />);
    expect(screen.getByRole('link', { name: 'Cart' })).toHaveClass('extra');
  });
});

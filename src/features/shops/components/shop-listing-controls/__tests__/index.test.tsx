/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ShopListingControls from '..';

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/shop/ozark',
  useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
}));

const categories = [
  { value: 'reels', label: 'Reels' },
  { value: 'lures', label: 'Lures' },
];

function renderAt(selected: string[]) {
  return render(
    <ShopListingControls
      categories={categories}
      query={{ sort: 'newest', categories: selected }}
      shown={3}
      total={9}
    />,
  );
}

describe('ShopListingControls', () => {
  afterEach(() => {
    cleanup();
    nav.replace.mockReset();
  });

  it('offers an All chip, pressed while nothing narrows the shop', () => {
    renderAt([]);
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Reels' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('clears the category filter from the All chip', () => {
    renderAt(['reels']);
    const all = screen.getByRole('button', { name: 'All' });
    expect(all).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(all);
    expect(nav.replace).toHaveBeenCalledWith('/shop/ozark', { scroll: false });
  });

  it('picks a category from All without keeping All selected', () => {
    renderAt([]);
    fireEvent.click(screen.getByRole('button', { name: 'Lures' }));
    expect(nav.replace).toHaveBeenCalledWith(expect.stringContaining('category=lures'), {
      scroll: false,
    });
    expect(nav.replace.mock.calls[0][0]).not.toMatch(/all/i);
  });
});

/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import ShopHighlight from '../index';

const baseProps = {
  shopName: 'Reel Masters',
  location: 'Portland, OR',
  heroImage: '/hero.webp',
  quote: 'Fishing is life.',
  identityTags: ['Fly Fishing', 'Saltwater'],
  previewItems: [
    { image: '/item1.webp', price: 4999 },
    { image: '/item2.webp', price: 8999 },
    { image: '/item3.webp', price: 1999 },
  ],
  rating: 4.8,
  salesCount: 312,
  shopUrl: '/shops/reel-masters',
};

beforeEach(() => {
  cleanup();
});

describe('ShopHighlight', () => {
  it('renders the shop name', () => {
    render(<ShopHighlight {...baseProps} />);
    expect(screen.getByText('Reel Masters')).toBeInTheDocument();
  });

  it('renders a "Visit Shop" link that points to shopUrl', () => {
    render(<ShopHighlight {...baseProps} />);
    const cta = screen.getByRole('link', { name: /visit shop/i });
    expect(cta).toHaveAttribute('href', '/shops/reel-masters');
  });

  it('renders the sales count and rating', () => {
    render(<ShopHighlight {...baseProps} />);
    expect(screen.getByText('312 sales')).toBeInTheDocument();
    expect(screen.getByText('4.8')).toBeInTheDocument();
  });

  // The initials fallback is the shared Avatar, whose own suite holds every gradient to 4.5:1.
  it('keeps the initials fallback out of the accessibility tree', () => {
    render(<ShopHighlight {...baseProps} />);
    expect(screen.queryByRole('img', { name: 'Reel Masters' })).not.toBeInTheDocument();
  });

  it('names the shop photo when there is one', () => {
    render(<ShopHighlight {...baseProps} avatarUrl="/avatar.webp" />);
    expect(screen.getAllByRole('img', { name: 'Reel Masters' }).length).toBeGreaterThan(0);
  });
});

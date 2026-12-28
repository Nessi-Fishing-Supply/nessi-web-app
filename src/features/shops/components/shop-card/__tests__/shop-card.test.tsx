/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ShopCard from '..';
import type { ShopCardData } from '../shop-card-data';

// The Follow button needs a session and a query client; what is under test is the card.
vi.mock('@/features/follows', () => ({
  FollowButton: ({ targetName, showCount }: { targetName: string; showCount?: boolean }) => (
    <button type="button" data-show-count={String(showCount)}>
      Follow {targetName}
    </button>
  ),
}));

const photo = (name: string) => ({ image: `https://example.test/${name}.webp`, thumbnail: null });

function card(overrides: Partial<ShopCardData> = {}): ShopCardData {
  return {
    id: 'shop-1',
    slug: 'osprey-tackle',
    shopName: 'Osprey Tackle',
    tagline: 'We build what we fish.',
    avatarUrl: 'https://example.test/logo.webp',
    bannerUrl: 'https://example.test/banner.webp',
    isVerified: true,
    shipsFrom: 'Livingston, MT',
    facts: [
      { id: 'rating', value: '4.7', label: '9 Reviews' },
      { id: 'items', value: '5', label: 'Items' },
      { id: 'sales', value: '220', label: 'Sales' },
    ],
    mosaic: [],
    thumbnails: [photo('one'), photo('two'), photo('three')],
    categories: ['reels'],
    listingCount: 5,
    sales: 220,
    followers: 640,
    rating: 4.67,
    reviews: 9,
    createdAt: '2025-05-07T12:00:00Z',
    ...overrides,
  };
}

const cover = (container: HTMLElement) => container.querySelector('[data-cover]');
const facts = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-fact]')].map((fact) => fact.getAttribute('data-fact'));
const thumbnails = (container: HTMLElement) =>
  container.querySelectorAll('[data-thumbnails] img').length;

afterEach(cleanup);

describe('ShopCard', () => {
  it('links the shop name to its storefront, and nothing else is a link', () => {
    render(<ShopCard shop={card()} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/shop/osprey-tackle');
    expect(links[0]).toHaveTextContent('Osprey Tackle');
  });

  it('names the shop in a heading at the level it is given', () => {
    const { rerender } = render(<ShopCard shop={card()} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Osprey Tackle' })).toBeInTheDocument();
    rerender(<ShopCard shop={card()} headingLevel={3} />);
    expect(screen.getByRole('heading', { level: 3, name: 'Osprey Tackle' })).toBeInTheDocument();
  });

  it('keeps the Follow button outside the link, so a button is never nested in an anchor', () => {
    render(<ShopCard shop={card()} />);
    const follow = screen.getByRole('button', { name: 'Follow Osprey Tackle' });
    expect(follow.closest('a')).toBeNull();
    // The follower count is a sort on the directory, not a figure on every card.
    expect(follow).toHaveAttribute('data-show-count', 'false');
  });

  it('says a verified shop is verified, and says nothing for one that is not', () => {
    const { rerender } = render(<ShopCard shop={card()} />);
    expect(screen.getByText('Verified Shop')).toBeInTheDocument();
    rerender(<ShopCard shop={card({ isVerified: false })} />);
    expect(screen.queryByText('Verified Shop')).not.toBeInTheDocument();
  });

  it('states the tagline and where the shop ships from', () => {
    render(<ShopCard shop={card()} />);
    expect(screen.getByText('We build what we fish.')).toBeInTheDocument();
    expect(screen.getByText('Ships from Livingston, MT')).toBeInTheDocument();
  });

  describe('facts', () => {
    it('reads the rating in full, with its review count', () => {
      const { container } = render(<ShopCard shop={card()} />);
      expect(facts(container)).toEqual(['rating', 'items', 'sales']);
      expect(screen.getByText('Rated 4.7 out of 5, 9 reviews')).toBeInTheDocument();
      expect(screen.getByText('5 items')).toBeInTheDocument();
      expect(screen.getByText('220 sales')).toBeInTheDocument();
    });

    it('leaves the rating out for a shop with no reviews', () => {
      const { container } = render(
        <ShopCard
          shop={card({
            rating: null,
            reviews: 0,
            facts: [
              { id: 'items', value: '1', label: 'Item' },
              { id: 'sales', value: '3', label: 'Sales' },
            ],
          })}
        />,
      );
      expect(facts(container)).toEqual(['items', 'sales']);
      expect(screen.queryByText(/Rated/)).not.toBeInTheDocument();
      expect(screen.getByText('1 item')).toBeInTheDocument();
    });

    it('shows no fact, tagline or place for a shop that has none, and never a zero', () => {
      const { container } = render(
        <ShopCard
          shop={card({
            tagline: null,
            shipsFrom: null,
            facts: [],
            thumbnails: [],
            listingCount: 0,
            sales: 0,
            rating: null,
            reviews: 0,
          })}
        />,
      );
      expect(facts(container)).toEqual([]);
      expect(screen.queryByText(/Ships from/)).not.toBeInTheDocument();
      expect(screen.queryByText(/\b0\b/)).not.toBeInTheDocument();
      expect(thumbnails(container)).toBe(0);
      expect(screen.getByText('Nothing listed right now')).toBeInTheDocument();
    });

    it('does not say "nothing listed" for a shop with gear for sale', () => {
      render(<ShopCard shop={card()} />);
      expect(screen.queryByText('Nothing listed right now')).not.toBeInTheDocument();
    });
  });

  describe('cover', () => {
    it('is the banner when the shop has one', () => {
      const { container } = render(<ShopCard shop={card()} />);
      expect(cover(container)).toBeNull();
      expect(thumbnails(container)).toBe(3);
    });

    it('is three listing photographs when the shop has no banner', () => {
      const { container } = render(
        <ShopCard shop={card({ bannerUrl: null, mosaic: [photo('a'), photo('b'), photo('c')] })} />,
      );
      expect(cover(container)).toHaveAttribute('data-cover', 'mosaic');
      expect(cover(container)!.querySelectorAll('img')).toHaveLength(3);
    });

    it('is the shop’s initials when it has neither', () => {
      const { container } = render(<ShopCard shop={card({ bannerUrl: null })} />);
      expect(cover(container)).toHaveAttribute('data-cover', 'initials');
      expect(cover(container)).toHaveTextContent('OT');
    });

    it('does not print the initials twice when the logo is already the initials', () => {
      const { container } = render(<ShopCard shop={card({ bannerUrl: null, avatarUrl: null })} />);
      expect(cover(container)).toHaveAttribute('data-cover', 'initials');
      expect(cover(container)).toBeEmptyDOMElement();
    });

    it('falls back when the banner cannot load', () => {
      const { container } = render(
        <ShopCard shop={card({ mosaic: [photo('a'), photo('b'), photo('c')] })} />,
      );
      expect(cover(container)).toBeNull();
      fireEvent.error(container.querySelector('img')!);
      expect(cover(container)).toHaveAttribute('data-cover', 'mosaic');
    });
  });

  describe('priority', () => {
    const marked = (container: HTMLElement) => container.querySelectorAll('[data-lcp]');

    it('marks no image by default', () => {
      const { container } = render(<ShopCard shop={card()} />);
      expect(marked(container)).toHaveLength(0);
    });

    it('marks the banner, and only the banner, when the card is the first on its page', () => {
      const { container } = render(<ShopCard shop={card()} preload />);
      expect(marked(container)).toHaveLength(1);
      expect(marked(container)[0]).toHaveAttribute('fetchpriority', 'high');
    });

    it('marks the lead photograph when there is no banner', () => {
      const { container } = render(
        <ShopCard
          shop={card({ bannerUrl: null, mosaic: [photo('a'), photo('b'), photo('c')] })}
          preload
        />,
      );
      expect(marked(container)).toHaveLength(1);
      expect(marked(container)[0]).toBe(cover(container)!.querySelector('img'));
    });
  });
});

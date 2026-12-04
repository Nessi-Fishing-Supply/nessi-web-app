/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';

import ListingCard from '../index';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (...args: unknown[]) => push(...args) }),
}));

// The watch button reaches for a session, a toast provider and two query hooks. None of that is
// what this file is testing.
vi.mock('@/features/watchlist/components/watch-button', () => ({
  default: () => <button type="button">Add to watchlist</button>,
}));

function makeListing(overrides: Partial<ListingWithPhotos> = {}): ListingWithPhotos {
  return {
    id: 'listing-1',
    title: 'Shimano Curado DC',
    price_cents: 25000,
    condition: 'very_good',
    location_city: 'Cookeville',
    location_state: 'Tennessee',
    listing_photos: [],
    ...overrides,
  } as unknown as ListingWithPhotos;
}

beforeEach(() => {
  cleanup();
  push.mockReset();
});

describe('ListingCard', () => {
  it('renders the title, the price and a link to the listing', () => {
    render(<ListingCard listing={makeListing()} />);

    expect(screen.getByText('Shimano Curado DC')).toBeInTheDocument();
    expect(screen.getByText('$250')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/listing/listing-1');
  });

  // The owner decision of 2026-09-05: the design system's card has room for one 11px line, and it
  // belongs to the seller. The location line these assertions replace shipped until this change.
  it('renders the seller in the card, not the location', () => {
    render(
      <ListingCard
        listing={makeListing({
          seller: { kind: 'member', name: 'Dale Hollow', slug: 'dale', avatar_url: null },
        })}
      />,
    );

    expect(screen.getByText('Dale Hollow')).toBeInTheDocument();
    expect(screen.queryByText(/Cookeville/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Tennessee/)).not.toBeInTheDocument();
  });

  it('marks a shop seller with the SHOP badge', () => {
    render(
      <ListingCard
        listing={makeListing({
          seller: {
            kind: 'shop',
            name: 'Osprey Tackle',
            slug: 'osprey-tackle',
            avatar_url: null,
            is_verified: true,
          },
        })}
      />,
    );

    expect(screen.getByText('Osprey Tackle')).toBeInTheDocument();
    expect(screen.getByText('Shop')).toBeInTheDocument();
  });

  it('renders no seller line at all when the listing carries no seller', () => {
    render(<ListingCard listing={makeListing()} />);

    expect(screen.queryByText(/sold by/i)).not.toBeInTheDocument();
    expect(screen.getByText('Shimano Curado DC')).toBeInTheDocument();
  });

  // Replaces an assertion that every photo carried its own alt text. The slides are now
  // aria-hidden decorative links, so alt would never be announced: the card's accessible content
  // is the title, the price and the seller, and a grid of 32 cards must not read
  // "<title> image 1, <title> image 2" for each one. The gallery on the listing page is where
  // photos are content.
  it('renders every photo as a snap slide, hidden from assistive tech', () => {
    const { container } = render(
      <ListingCard
        listing={makeListing({
          listing_photos: [
            { id: 'p1', image_url: 'https://example.test/a.webp' },
            { id: 'p2', image_url: 'https://example.test/b.webp' },
          ] as ListingWithPhotos['listing_photos'],
        })}
      />,
    );

    expect(container.querySelectorAll('[data-slide]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-photos]')).toHaveLength(1);
    container.querySelectorAll('[data-slide]').forEach((slide) => {
      expect(slide).toHaveAttribute('aria-hidden', 'true');
      expect(slide).toHaveAttribute('tabindex', '-1');
    });
    // Exactly one link is exposed for the listing, however many photos there are.
    expect(screen.getAllByRole('link', { name: 'Shimano Curado DC' })).toHaveLength(1);
  });

  it('a multi-photo strip is one named, keyboard-reachable group that arrow keys scroll', () => {
    const { container } = render(
      <ListingCard
        listing={makeListing({
          listing_photos: [
            { id: 'p1', image_url: 'https://example.test/a.webp' },
            { id: 'p2', image_url: 'https://example.test/b.webp' },
            { id: 'p3', image_url: 'https://example.test/c.webp' },
          ] as ListingWithPhotos['listing_photos'],
        })}
      />,
    );
    // A scroll container must be reachable by keyboard (axe scrollable-region-focusable), and a
    // tab stop must have a name: one stop, named for what it holds.
    const strip = screen.getByRole('group', { name: 'Shimano Curado DC: 3 photos' });
    expect(strip).toHaveAttribute('tabindex', '0');
    const scrolls: unknown[] = [];
    strip.scrollBy = ((options: unknown) => scrolls.push(options)) as typeof strip.scrollBy;
    Object.defineProperty(strip, 'clientWidth', { value: 200 });
    fireEvent.keyDown(strip, { key: 'ArrowRight' });
    fireEvent.keyDown(strip, { key: 'ArrowLeft' });
    expect(scrolls).toEqual([
      expect.objectContaining({ left: 200 }),
      expect.objectContaining({ left: -200 }),
    ]);
    // The listing link's name is unchanged, and it is still the only link exposed.
    expect(screen.getAllByRole('link', { name: 'Shimano Curado DC' })).toHaveLength(1);
    expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  // Audit 2026-12-03 P-6: a horizontal scroller near the viewport loads every slide, so a results
  // page fetched photos nobody could see. Only the first photo's image exists until the strip is
  // reached for; every slide's frame is still there, so the strip scrolls and its name counts all.
  describe('photos past the first load only on intent', () => {
    const threePhotos = () =>
      makeListing({
        listing_photos: [
          { id: 'p1', image_url: 'https://example.test/a.webp' },
          { id: 'p2', image_url: 'https://example.test/b.webp' },
          { id: 'p3', image_url: 'https://example.test/c.webp' },
        ] as ListingWithPhotos['listing_photos'],
      });

    it.each([
      ['hover', (strip: HTMLElement) => fireEvent.pointerEnter(strip)],
      ['touch', (strip: HTMLElement) => fireEvent.touchStart(strip)],
      ['focus', (strip: HTMLElement) => fireEvent.focus(strip)],
      ['scroll', (strip: HTMLElement) => fireEvent.scroll(strip)],
      ['arrow key', (strip: HTMLElement) => fireEvent.keyDown(strip, { key: 'ArrowRight' })],
    ])('renders one image until %s, then all of them', (_, interact) => {
      const { container } = render(<ListingCard listing={threePhotos()} />);
      const strip = screen.getByRole('group', { name: 'Shimano Curado DC: 3 photos' });
      strip.scrollBy = (() => {}) as typeof strip.scrollBy;

      expect(container.querySelectorAll('[data-slide]')).toHaveLength(3);
      expect(container.querySelectorAll('img')).toHaveLength(1);
      expect(container.querySelector('img')).toHaveAttribute('src', 'https://example.test/a.webp');

      interact(strip);

      expect(container.querySelectorAll('img')).toHaveLength(3);
    });

    it('keeps one named tab stop before the other photos have loaded', () => {
      const { container } = render(<ListingCard listing={threePhotos()} />);
      expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
      expect(screen.getByRole('group', { name: 'Shimano Curado DC: 3 photos' })).toBeVisible();
    });
  });

  it('preloads only its first photo, and only when asked to', () => {
    const listing = makeListing({
      listing_photos: [
        { id: 'p1', image_url: 'https://example.test/a.webp' },
        { id: 'p2', image_url: 'https://example.test/b.webp' },
      ] as ListingWithPhotos['listing_photos'],
    });
    const { container, rerender } = render(<ListingCard listing={listing} />);
    expect(container.querySelectorAll('img[fetchpriority="high"]')).toHaveLength(0);

    rerender(<ListingCard listing={listing} preload />);
    fireEvent.pointerEnter(screen.getByRole('group'));
    const images = container.querySelectorAll('img');
    expect(images).toHaveLength(2);
    expect(images[0]).toHaveAttribute('fetchpriority', 'high');
    expect(images[1]).not.toHaveAttribute('fetchpriority');
    expect(images[1]).toHaveAttribute('loading', 'lazy');
  });

  it('uses the stored 512px thumbnail for the card photo', () => {
    const { container } = render(
      <ListingCard
        listing={makeListing({
          listing_photos: [
            {
              id: 'p1',
              image_url: 'https://example.test/a.webp',
              thumbnail_url: 'https://example.test/thumbs/a.webp',
            },
          ] as ListingWithPhotos['listing_photos'],
        })}
      />,
    );
    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      'https://example.test/thumbs/a.webp',
    );
  });

  it('says nothing about photos when there is only one', () => {
    render(
      <ListingCard
        listing={makeListing({
          listing_photos: [
            { id: 'p1', image_url: 'https://example.test/a.webp' },
          ] as ListingWithPhotos['listing_photos'],
        })}
      />,
    );
    expect(screen.queryByText(/photos$/)).not.toBeInTheDocument();
    // Nothing to scroll, so nothing to reach.
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('is an article, not an anchor, so the seller link is valid HTML', () => {
    const { container } = render(<ListingCard listing={makeListing()} />);

    expect(container.querySelector('article')).not.toBeNull();
    expect(container.querySelector('a > a')).toBeNull();
  });

  it('leaves the title link unhijacked, so a modified click can open a new tab', () => {
    render(<ListingCard listing={makeListing()} />);

    const link = screen.getByRole('link', { name: 'Shimano Curado DC' });
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
    link.dispatchEvent(event);

    // preventDefault would strip a Cmd-click of its "open in a new tab" meaning.
    expect(event.defaultPrevented).toBe(false);
    expect(push).not.toHaveBeenCalled();
  });

  it('links a member seller to their profile', () => {
    render(
      <ListingCard
        listing={makeListing({
          seller: { kind: 'member', name: 'Dale Hollow', slug: 'dale', avatar_url: null },
        })}
      />,
    );

    expect(screen.getByRole('link', { name: /Dale Hollow/ })).toHaveAttribute(
      'href',
      '/member/dale',
    );
  });

  it('links a shop seller to its shop page', () => {
    render(
      <ListingCard
        listing={makeListing({
          seller: {
            kind: 'shop',
            name: 'Osprey Tackle',
            slug: 'osprey-tackle',
            avatar_url: null,
            is_verified: true,
          },
        })}
      />,
    );

    expect(screen.getByRole('link', { name: /Osprey Tackle/ })).toHaveAttribute(
      'href',
      '/shop/osprey-tackle',
    );
  });

  // One vocabulary on every card. The audit saw "NWT" on grid cards and "NEW WITH TAGS" on shop
  // cards, and "PARTS" for poor: the same tier read three ways depending on the grid.
  it.each([
    ['new_with_tags', 'New with tags'],
    ['poor', 'For parts'],
  ] as const)('shows %s as "%s" at either density', (condition, label) => {
    const { unmount } = render(<ListingCard listing={makeListing({ condition })} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    unmount();
    render(<ListingCard listing={makeListing({ condition })} density="compact" />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('shows "Free shipping" only when the seller pays for it', () => {
    const { unmount } = render(
      <ListingCard listing={makeListing({ shipping_paid_by: 'seller' })} />,
    );
    expect(screen.getByText('Free shipping')).toBeInTheDocument();
    unmount();
    render(<ListingCard listing={makeListing({ shipping_paid_by: 'buyer' })} />);
    expect(screen.queryByText('Free shipping')).not.toBeInTheDocument();
  });

  it('shows the previous price when the listing has dropped', () => {
    render(<ListingCard listing={makeListing()} previousPriceCents={30000} />);
    expect(screen.getByText('$300')).toBeInTheDocument();
  });
});

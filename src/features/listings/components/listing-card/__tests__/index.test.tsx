/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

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

  it('shows the short condition label at compact density, and still announces the full one', () => {
    const { container } = render(
      <ListingCard listing={makeListing({ condition: 'poor' })} density="compact" />,
    );

    expect(container.querySelector('article')).toHaveAttribute('data-density', 'compact');
    // Visible: "Parts", which fits the 3-up photo well. A colored dot fits too, but it means
    // nothing to the person looking at it.
    expect(screen.getByText('Parts')).toBeInTheDocument();
    // Announced: the full tier, because "Parts" is not something a screen reader can unpack.
    expect(screen.getByRole('button', { name: 'Poor / For Parts' })).toBeInTheDocument();
  });

  it('shows the full condition label at comfortable density', () => {
    render(<ListingCard listing={makeListing({ condition: 'poor' })} />);
    expect(screen.getByText('Poor / For Parts')).toBeInTheDocument();
  });
});

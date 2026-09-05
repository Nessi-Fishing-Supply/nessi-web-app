/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import ListingCard from '../index';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (...args: unknown[]) => push(...args) }),
}));

// Swiper ships browser-only ESM and its own CSS; the carousel is stubbed so the assertions stay
// about the card's own markup.
vi.mock('swiper/react', () => ({
  Swiper: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SwiperSlide: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('swiper/modules', () => ({ Navigation: {}, Pagination: {} }));
vi.mock('swiper/css', () => ({}));
vi.mock('swiper/css/navigation', () => ({}));
vi.mock('swiper/css/pagination', () => ({}));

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

  it('gives every photo alternative text', () => {
    render(
      <ListingCard
        listing={makeListing({
          listing_photos: [
            { id: 'p1', image_url: 'https://example.test/a.webp' },
            { id: 'p2', image_url: 'https://example.test/b.webp' },
          ] as ListingWithPhotos['listing_photos'],
        })}
      />,
    );

    expect(screen.getByAltText('Shimano Curado DC image 1')).toBeInTheDocument();
    expect(screen.getByAltText('Shimano Curado DC image 2')).toBeInTheDocument();
  });
});

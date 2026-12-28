/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import ListingScrollStrip from '../index';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

// The save heart reaches for a session, a toast provider and two query hooks; not under test.
vi.mock('@/features/watchlist/components/watch-button', () => ({
  default: () => <button type="button">Save</button>,
}));

const listings = ['Penn Battle III 3000', 'Plano 3700 boxes'].map(
  (title, index) =>
    ({
      id: `listing-${index + 1}`,
      title,
      price_cents: 9000,
      condition: 'good',
      listing_photos: [],
      seller: { kind: 'shop', name: 'Osprey Tackle', slug: 'osprey-tackle', avatar_url: null },
    }) as unknown as ListingWithPhotos,
);

beforeEach(() => {
  cleanup();
});

describe('ListingScrollStrip', () => {
  it('shows who sells each listing in a strip of mixed sellers', () => {
    render(<ListingScrollStrip title="Similar Listings" ariaLabel="Similar" listings={listings} />);

    expect(screen.getAllByText('Osprey Tackle')).toHaveLength(2);
  });

  it('leaves the seller off every card when the strip is one seller’s and says so', () => {
    render(
      <ListingScrollStrip
        title="More from Osprey Tackle"
        ariaLabel="More Listings from Osprey Tackle"
        listings={listings}
        hideSeller
      />,
    );

    // Once, in the heading; never on a card.
    expect(screen.getByRole('heading', { name: 'More from Osprey Tackle' })).toBeInTheDocument();
    expect(screen.queryByText('Osprey Tackle')).not.toBeInTheDocument();
    expect(screen.queryByText('Shop')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Penn Battle III 3000' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Plano 3700 boxes' })).toBeInTheDocument();
  });

  it('renders nothing when there is nothing to show', () => {
    const { container } = render(
      <ListingScrollStrip title="Similar Listings" ariaLabel="Similar" listings={[]} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

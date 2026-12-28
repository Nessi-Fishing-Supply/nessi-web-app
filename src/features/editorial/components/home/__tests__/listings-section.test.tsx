/// <reference types="@testing-library/jest-dom" />
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

import ListingsSection from '../listings-section';
import { CARD_PHOTO_SIZES } from '@/features/listings/components/listing-card';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

const justListed = vi.hoisted(() => vi.fn());
vi.mock('@/features/editorial/services/editorial', () => ({ getJustListed: justListed }));

// The save button reaches for a session, a toast provider and two query hooks.
vi.mock('@/features/watchlist/components/watch-button', () => ({
  default: () => <button type="button">Watch</button>,
}));

function listings(count: number): ListingWithPhotos[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `listing-${i}`,
    title: `Reel ${i}`,
    price_cents: (i + 1) * 1000,
    condition: 'good',
    listing_photos: [{ id: `p${i}`, image_url: `https://example.test/${i}.webp` }],
  })) as unknown as ListingWithPhotos[];
}

const cards = () => screen.getAllByRole('article');

afterEach(() => {
  cleanup();
  justListed.mockReset();
});

describe('ListingsSection', () => {
  it('is a section named by its own heading, with the way to everything listed', async () => {
    justListed.mockResolvedValue(listings(9));
    render(await ListingsSection());

    const section = screen.getByRole('region', { name: 'Just Listed' });
    expect(within(section).getByRole('heading', { level: 2, name: 'Just Listed' })).toBe(
      section.querySelector('h2'),
    );
    expect(within(section).getByRole('link', { name: 'See All' })).toHaveAttribute(
      'href',
      '/search',
    );
  });

  it('shows the listings as product cards, the newest first', async () => {
    justListed.mockResolvedValue(listings(9));
    render(await ListingsSection());

    expect(cards()).toHaveLength(9);
    expect(within(cards()[0]).getByRole('link', { name: /Reel 0/ })).toHaveAttribute(
      'href',
      '/listing/listing-0',
    );
    expect(within(cards()[0]).getByText('$10')).toBeInTheDocument();
  });

  it('sizes each photo for the grid it sits in', async () => {
    justListed.mockResolvedValue(listings(4));
    render(await ListingsSection());

    expect(cards()[0].querySelector('img')).toHaveAttribute('sizes', CARD_PHOTO_SIZES.homeGrid);
  });

  it('asks for, and shows, no more than the grid holds', async () => {
    justListed.mockResolvedValue(listings(14));
    render(await ListingsSection());

    expect(justListed).toHaveBeenCalledWith(9);
    expect(cards()).toHaveLength(9);
  });

  it.each([1, 3, 6])(
    'with %i listings shows them all: a short grid is still a grid',
    async (count) => {
      justListed.mockResolvedValue(listings(count));
      render(await ListingsSection());

      expect(cards()).toHaveLength(count);
    },
  );

  it('renders nothing when nothing is listed', async () => {
    justListed.mockResolvedValue([]);
    const { container } = render(await ListingsSection());

    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when the query fails', async () => {
    justListed.mockRejectedValue(new Error('down'));
    const { container } = render(await ListingsSection());

    expect(container).toBeEmptyDOMElement();
  });
});

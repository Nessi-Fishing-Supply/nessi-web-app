/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

import MerchandisedRows from '../merchandised-rows';
import { CARD_PHOTO_SIZES } from '@/features/listings/components/listing-card';
import type { MerchandisedRow } from '@/features/editorial/types';
import type { ListingWithPhotos } from '@/features/listings/types/listing';

const merchandisedRows = vi.hoisted(() => vi.fn());
const justListed = vi.hoisted(() => vi.fn());
vi.mock('@/features/editorial/services/editorial', () => ({
  getMerchandisedRows: merchandisedRows,
  getJustListed: justListed,
  getMakerStories: vi.fn(),
}));

// The save button reaches for a session, a toast provider and two query hooks.
vi.mock('@/features/watchlist/components/watch-button', () => ({
  default: () => <button type="button">Watch</button>,
}));

function listing(id: string, overrides: Partial<ListingWithPhotos> = {}): ListingWithPhotos {
  return {
    id,
    title: `Reel ${id}`,
    price_cents: 4000,
    condition: 'good',
    watcher_count: 0,
    listing_photos: [{ id: `p-${id}`, image_url: `https://example.test/${id}.webp` }],
    ...overrides,
  } as unknown as ListingWithPhotos;
}

function priceDrops(count: number): MerchandisedRow {
  return {
    id: 'price-drops',
    eyebrow: 'Lower than They Were',
    title: 'Price Drops',
    href: null,
    items: Array.from({ length: count }, (_, i) => ({
      listing: listing(`drop-${i}`),
      previousPriceCents: 5000,
    })),
  };
}

function mostWatched(count: number): MerchandisedRow {
  return {
    id: 'most-watched',
    eyebrow: 'What Anglers Are Saving',
    title: 'Most Watched',
    href: '/search?sort=watched',
    items: Array.from({ length: count }, (_, i) => ({
      listing: listing(`watched-${i}`, { watcher_count: 20 - i }),
    })),
  };
}

function underFifty(count: number): MerchandisedRow {
  return {
    id: 'under-50',
    eyebrow: 'Easy to Say Yes To',
    title: 'Under $50',
    href: '/search?price_max=4999',
    items: Array.from({ length: count }, (_, i) => ({ listing: listing(`cheap-${i}`) })),
  };
}

const row = (name: string) => screen.getByRole('region', { name });
const cards = (region: HTMLElement) => within(region).getAllByRole('article');
const photoSizes = (card: HTMLElement) => card.querySelector('img')?.getAttribute('sizes');

afterEach(() => {
  cleanup();
  merchandisedRows.mockReset();
});

describe('MerchandisedRows', () => {
  beforeEach(() => {
    justListed.mockReset().mockResolvedValue([]);
  });

  it('renders each row as its own section, in page order', async () => {
    merchandisedRows.mockResolvedValue([underFifty(8), priceDrops(8), mostWatched(8)]);
    render(await MerchandisedRows({}));

    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Price Drops',
      'Most Watched',
      'Under $50',
    ]);
  });

  it('renders only the rows a slot asks for, in the order it asks', async () => {
    merchandisedRows.mockResolvedValue([priceDrops(8), mostWatched(8), underFifty(8)]);
    render(await MerchandisedRows({ show: ['under-50'] }));

    expect(screen.getAllByRole('region')).toHaveLength(1);
    expect(row('Under $50')).toBeInTheDocument();
  });

  it('leaves out a row the stock does not support, and renders nothing when there are none', async () => {
    merchandisedRows.mockResolvedValue([mostWatched(4)]);
    const first = render(await MerchandisedRows({}));
    expect(screen.getAllByRole('region')).toHaveLength(1);
    first.unmount();

    merchandisedRows.mockResolvedValue([]);
    const { container } = render(await MerchandisedRows({}));
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when the rows cannot be fetched', async () => {
    merchandisedRows.mockRejectedValue(new Error('down'));
    const { container } = render(await MerchandisedRows({}));

    expect(container).toBeEmptyDOMElement();
  });

  describe('the product rows', () => {
    it.each([
      ['Most Watched', mostWatched],
      ['Under $50', underFifty],
    ] as const)('%s is one row of at most five product cards', async (name, build) => {
      merchandisedRows.mockResolvedValue([build(8)]);
      render(await MerchandisedRows({}));

      const region = row(name);
      expect(within(region).getByRole('heading', { level: 2 })).toHaveTextContent(name);
      expect(cards(region)).toHaveLength(5);
      expect(photoSizes(cards(region)[0])).toBe(CARD_PHOTO_SIZES.homeRow);
    });

    it('a row with four listings stays four across, with photos sized for it', async () => {
      merchandisedRows.mockResolvedValue([underFifty(4)]);
      render(await MerchandisedRows({}));

      const region = row('Under $50');
      expect(cards(region)).toHaveLength(4);
      expect(photoSizes(cards(region)[0])).toBe(CARD_PHOTO_SIZES.homeRow4);
    });

    it('names the row with its title alone, like every other section on the page', async () => {
      merchandisedRows.mockResolvedValue([underFifty(5)]);
      render(await MerchandisedRows({}));

      expect(within(row('Under $50')).getByRole('heading', { level: 2 })).toHaveTextContent(
        /^Under \$50$/,
      );
      expect(screen.queryByText('Easy to Say Yes To')).not.toBeInTheDocument();
    });
  });

  describe('no listing twice on the page', () => {
    const titles = (region: HTMLElement) =>
      cards(region).map((card) => within(card).getByRole('heading').textContent);

    it('skips what "Just Listed" already shows when the row has other stock', async () => {
      justListed.mockResolvedValue([listing('cheap-0'), listing('cheap-1')]);
      merchandisedRows.mockResolvedValue([underFifty(8)]);
      render(await MerchandisedRows({}));

      expect(titles(row('Under $50'))).toEqual([
        'Reel cheap-2',
        'Reel cheap-3',
        'Reel cheap-4',
        'Reel cheap-5',
        'Reel cheap-6',
      ]);
    });

    it('keeps a full row by repeating a listing only when nothing else is left', async () => {
      justListed.mockResolvedValue([listing('cheap-0'), listing('cheap-1')]);
      merchandisedRows.mockResolvedValue([underFifty(6)]);
      render(await MerchandisedRows({}));

      expect(titles(row('Under $50'))).toEqual([
        'Reel cheap-2',
        'Reel cheap-3',
        'Reel cheap-4',
        'Reel cheap-5',
        'Reel cheap-0',
      ]);
    });

    it('still renders its rows when the newest listings cannot be read', async () => {
      justListed.mockRejectedValue(new Error('boom'));
      merchandisedRows.mockResolvedValue([underFifty(5)]);
      render(await MerchandisedRows({}));

      expect(cards(row('Under $50'))).toHaveLength(5);
    });
  });

  describe('the way to the rest', () => {
    it('links to the search that expresses the row', async () => {
      merchandisedRows.mockResolvedValue([mostWatched(5), underFifty(5)]);
      render(await MerchandisedRows({}));

      expect(within(row('Most Watched')).getByRole('link', { name: 'See All' })).toHaveAttribute(
        'href',
        '/search?sort=watched',
      );
      expect(within(row('Under $50')).getByRole('link', { name: 'See All' })).toHaveAttribute(
        'href',
        '/search?price_max=4999',
      );
    });

    it('has no "See All" while no search expresses the row', async () => {
      merchandisedRows.mockResolvedValue([priceDrops(6)]);
      render(await MerchandisedRows({}));

      expect(within(row('Price Drops')).queryByRole('link', { name: 'See All' })).toBeNull();
    });
  });

  describe('Price drops is a band of deals, not a row of product cards', () => {
    it('shows at most four, each one link to its listing', async () => {
      merchandisedRows.mockResolvedValue([priceDrops(8)]);
      render(await MerchandisedRows({}));

      const deals = cards(row('Price Drops'));
      expect(deals).toHaveLength(4);
      expect(within(deals[0]).getByRole('link')).toHaveAttribute('href', '/listing/drop-0');
      // No save button and no photo strip: the deal is one link.
      expect(within(deals[0]).queryByRole('button')).not.toBeInTheDocument();
    });

    it('leads with how far the price came down, then the new price and the old one', async () => {
      merchandisedRows.mockResolvedValue([priceDrops(5)]);
      render(await MerchandisedRows({}));

      const first = cards(row('Price Drops'))[0];
      expect(within(first).getByText('Down $10')).toBeInTheDocument();
      expect(within(first).getByText('$40')).toBeInTheDocument();
      // The old price is struck through and says what it is to a screen reader.
      expect(within(first).getByText('$50').closest('s')).toHaveTextContent('was $50');
    });
  });

  describe('Most watched is a chart', () => {
    it('is an ordered list, with each place shown above its card', async () => {
      merchandisedRows.mockResolvedValue([mostWatched(5)]);
      render(await MerchandisedRows({}));

      const list = within(row('Most Watched')).getByRole('list');
      expect(list.tagName).toBe('OL');
      const places = within(list)
        .getAllByRole('listitem')
        .map((item) => item.firstElementChild?.textContent);
      expect(places).toEqual(['1', '2', '3', '4', '5']);
    });

    it('the other rows carry no places', async () => {
      merchandisedRows.mockResolvedValue([underFifty(5)]);
      render(await MerchandisedRows({}));

      const first = within(row('Under $50')).getAllByRole('listitem')[0];
      expect(first.firstElementChild?.tagName).toBe('ARTICLE');
    });
  });
});

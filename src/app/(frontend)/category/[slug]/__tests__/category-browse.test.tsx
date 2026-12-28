/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type { SearchFilters } from '@/features/listings/types/search';
import CategoryBrowse from '../category-browse';

const nav = vi.hoisted(() => ({ params: new URLSearchParams(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => nav.params,
  usePathname: () => '/category/rods',
  useRouter: () => ({ replace: nav.replace, push: vi.fn(), back: vi.fn() }),
}));

const query = vi.hoisted(() => ({
  calls: [] as SearchFilters[],
  result: {
    data: undefined as unknown,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  },
}));
vi.mock('@/features/listings/hooks/use-search', () => ({
  useSearchListingsInfinite: (filters: SearchFilters) => {
    query.calls.push(filters);
    return query.result;
  },
  useRefreshSearchResults: () => vi.fn(),
}));

// The option counts are their own request; these tests are not about them.
vi.mock('@/features/listings/hooks/use-facet-counts', () => ({
  useFacetCounts: () => ({ data: undefined }),
}));

// The open filter panel asks for the price slider's chart data; no query client is mounted here.
vi.mock('@/features/listings/hooks/use-price-histogram', () => ({
  usePriceHistogram: () => ({ data: undefined }),
}));

// The card reaches for a session, a toast provider and two query hooks; this file is about which
// of the grid's four states the page shows, not about what a card renders.
vi.mock('@/features/listings/components/listing-card', () => ({
  default: ({ listing }: { listing: ListingWithPhotos }) => <article>{listing.title}</article>,
}));

function page(listings: Partial<ListingWithPhotos>[], total: number) {
  return { pages: [{ listings, total, page: 1, limit: 24 }] };
}

describe('CategoryBrowse', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    nav.params = new URLSearchParams();
    query.calls = [];
    query.result = {
      data: undefined,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
      isLoading: false,
    };
    const root = document.getElementById('modal-root') ?? document.createElement('div');
    root.id = 'modal-root';
    document.body.appendChild(root);
  });

  it('counts the whole result set, not the loaded page', () => {
    query.result.data = page([{ id: '1', title: 'Orvis Clearwater' }], 142);
    render(<CategoryBrowse slug="rods" label="Rods" />);
    expect(screen.getByText('142 listings in Rods')).toBeInTheDocument();
  });

  it('says "listing" when there is exactly one', () => {
    query.result.data = page([{ id: '1', title: 'Orvis Clearwater' }], 1);
    render(<CategoryBrowse slug="rods" label="Rods" />);
    expect(screen.getByText('1 listing in Rods')).toBeInTheDocument();
  });

  it('shows the empty state, with a way out, when the category has nothing in it', () => {
    query.result.data = page([], 0);
    render(<CategoryBrowse slug="line" label="Line" />);
    expect(screen.getByText('No Line Listed Right Now')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse All Gear' })).toHaveAttribute(
      'href',
      '/search',
    );
  });

  it('shows no sort menu and no filters above an empty category', () => {
    query.result.data = page([], 0);
    render(<CategoryBrowse slug="line" label="Line" />);
    expect(screen.queryByLabelText('Sort By')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Filters/ })).not.toBeInTheDocument();
  });

  it('ends on the shared load-more copy rather than its own', () => {
    query.result.data = page([{ id: '1', title: 'Orvis Clearwater' }], 1);
    render(<CategoryBrowse slug="rods" label="Rods" />);
    expect(screen.getByText(/That's everything for now/)).toBeInTheDocument();
    expect(screen.queryByText(/You've seen everything/)).not.toBeInTheDocument();
  });

  it('applies filters from the URL inside the category', () => {
    nav.params = new URLSearchParams('condition=good&price_max=20000&sort=price_asc');
    query.result.data = page([{ id: '1', title: 'Penn Battle' }], 1);
    render(<CategoryBrowse slug="reels" label="Reels" />);
    const last = query.calls.at(-1)!;
    expect(last.category).toEqual(['reels']);
    expect(last.condition).toEqual(['good']);
    expect(last.price_max).toBe(20000);
    expect(last.sort).toBe('price_asc');
    expect(screen.getByRole('button', { name: 'Remove Good Filter' })).toBeInTheDocument();
  });

  it('ignores a category param that would leave the page', () => {
    nav.params = new URLSearchParams('category=rods,lures');
    query.result.data = page([{ id: '1', title: 'Penn Battle' }], 1);
    render(<CategoryBrowse slug="reels" label="Reels" />);
    expect(query.calls.at(-1)!.category).toEqual(['reels']);
  });

  it('offers the search filter set, minus Category', async () => {
    query.result.data = page([{ id: '1', title: 'Penn Battle' }], 1);
    render(<CategoryBrowse slug="reels" label="Reels" />);
    // The filters start closed; the Filters button brings them in.
    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
    expect(await screen.findAllByText('Condition', { selector: 'summary' })).not.toHaveLength(0);
    expect(screen.queryByText('Category', { selector: 'summary' })).not.toBeInTheDocument();
  });
});

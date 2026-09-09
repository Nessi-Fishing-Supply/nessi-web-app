/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import CategoryBrowse from '../category-browse';

const nav = vi.hoisted(() => ({ params: new URLSearchParams(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => nav.params,
  useRouter: () => ({ replace: nav.replace, push: vi.fn(), back: vi.fn() }),
}));

const query = vi.hoisted(() => ({
  result: {
    data: undefined as unknown,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  },
}));
vi.mock('@/features/listings/hooks/use-listings-infinite', () => ({
  useListingsInfinite: () => query.result,
}));

// The card reaches for a session, a toast provider and two query hooks; this file is about which
// of the grid's four states the page shows, not about what a card renders.
vi.mock('@/features/listings/components/listing-card', () => ({
  default: ({ listing }: { listing: ListingWithPhotos }) => <article>{listing.title}</article>,
}));

function page(listings: Partial<ListingWithPhotos>[], total: number) {
  return { pages: [{ listings, total }] };
}

describe('CategoryBrowse', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    query.result = {
      data: undefined,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
      isLoading: false,
    };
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
    expect(screen.getByText('No line listed right now')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse all gear' })).toHaveAttribute(
      'href',
      '/search',
    );
  });

  it('ends on the shared load-more copy rather than its own', () => {
    query.result.data = page([{ id: '1', title: 'Orvis Clearwater' }], 1);
    render(<CategoryBrowse slug="rods" label="Rods" />);
    // This page used to carry its own copy of the grid, and drifted: it still said "You've seen
    // everything" after /search had moved on. Adopting ResultsGrid is what stops that recurring.
    expect(screen.getByText(/That's everything for now/)).toBeInTheDocument();
    expect(screen.queryByText(/You've seen everything/)).not.toBeInTheDocument();
  });
});

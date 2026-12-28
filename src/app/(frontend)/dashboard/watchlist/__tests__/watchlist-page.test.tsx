/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import WatchlistPage from '../watchlist-page';

const getWatchedListings = vi.hoisted(() => vi.fn());
vi.mock('@/features/watchlist/services/watchlist', () => ({
  getWatchedListings,
  getWatchStatus: vi.fn(),
  watchListing: vi.fn(),
  unwatchListing: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/dashboard/watchlist',
  useSearchParams: () => new URLSearchParams(),
}));

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('WatchlistPage — empty state', () => {
  it('sends someone with an empty list to /search, the surface that lists everything', async () => {
    getWatchedListings.mockResolvedValue([]);
    render(<WatchlistPage />, { wrapper: createWrapper() });

    const link = await screen.findByRole('link', { name: 'Browse Gear' });
    expect(link).toHaveAttribute('href', '/search');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Nothing Saved Yet' }),
    ).toBeInTheDocument();
  });
});

/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, within, fireEvent, act } from '@testing-library/react';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type { SearchFilters } from '@/features/listings/types/search';
import useShellStore from '@/features/shell/stores/shell-store';
import BrowseSearch from '..';

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  push: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => nav.params,
  usePathname: () => '/search',
  useRouter: () => ({ replace: nav.replace, push: nav.push, back: vi.fn() }),
}));

const search = vi.hoisted(() => ({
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
    search.calls.push(filters);
    return search.result;
  },
  useTrackSearchSuggestion: () => ({ mutate: vi.fn() }),
}));

vi.mock('@/features/listings/components/listing-card', () => ({
  default: ({ listing }: { listing: ListingWithPhotos }) => <article>{listing.title}</article>,
}));

function page(count: number, total: number) {
  const listings = Array.from({ length: count }, (_, i) => ({ id: `l${i}`, title: `Gear ${i}` }));
  return { pages: [{ listings, total, page: 1, limit: 24 }] };
}

function renderAt(query: string) {
  nav.params = new URLSearchParams(query);
  return render(<BrowseSearch categoryTiles={<nav aria-label="Categories">tiles</nav>} />);
}

describe('BrowseSearch', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    search.calls = [];
    search.result = {
      data: undefined,
      fetchNextPage: vi.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
      isLoading: false,
    };
  });

  it('lists every active listing, newest first, with no query and no filter', () => {
    search.result.data = page(24, 67);
    search.result.hasNextPage = true;
    renderAt('');

    const last = search.calls.at(-1)!;
    expect(last.q).toBeUndefined();
    expect(last.sort).toBe('newest');
    expect(screen.getAllByRole('article')).toHaveLength(24);
    expect(screen.getByText('67 listings')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /load more/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Sort by')).toBeInTheDocument();
  });

  it('keeps the category tiles above the results', () => {
    search.result.data = page(3, 3);
    renderAt('');
    const tiles = screen.getByRole('navigation', { name: 'Categories' });
    const firstCard = screen.getAllByRole('article')[0];
    expect(
      tiles.compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('labels the filter trigger and counts the active filters on it', () => {
    search.result.data = page(2, 2);
    renderAt('condition=good,like_new&free_shipping=true');
    expect(screen.getByRole('button', { name: 'Filters, 3 active' })).toBeInTheDocument();
  });

  it('shows each active filter as a removable chip above the results', () => {
    search.result.data = page(2, 2);
    renderAt('condition=good');
    expect(screen.getByRole('button', { name: 'Remove Good filter' })).toBeInTheDocument();
  });

  it('never suggests the query that just failed', () => {
    search.result.data = page(0, 0);
    renderAt('q=reel');
    const status = screen.getByText(/Nothing turned up for/);
    const emptyState = status.closest('div')!.parentElement!;
    const suggestion = within(emptyState).queryAllByText(/reel/i);
    // The heading names the query; nothing else in the empty state may offer it back.
    expect(suggestion).toEqual([status]);
  });

  it('shows no sort control above an empty result', () => {
    search.result.data = page(0, 0);
    renderAt('q=zzzzqqq');
    expect(screen.queryByLabelText('Sort by')).not.toBeInTheDocument();
  });

  describe('the query and history', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('publishes the URL query for the TopBar field, and clears it on leaving', () => {
      const { unmount } = renderAt('q=lamson');
      expect(useShellStore.getState().searchQuery).toBe('lamson');
      unmount();
      expect(useShellStore.getState().searchQuery).toBe('');
    });

    it('pushes a history entry for a new search typed over a committed one', () => {
      vi.useFakeTimers();
      renderAt('q=penn');
      fireEvent.change(screen.getByLabelText('Search gear, brands and sellers'), {
        target: { value: 'reel' },
      });
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(nav.push).toHaveBeenCalledWith('/search?q=reel', { scroll: false });
      expect(nav.replace).not.toHaveBeenCalled();
    });

    /**
     * A router that behaves like Next's App Router: `push` and `replace` start a transition, and
     * the history entry is written only when the transition commits, from the state it commits.
     * A second navigation issued before the first commits supersedes it (app-router.js writes one
     * `pushState` or `replaceState` per commit, using the latest navigation's push flag).
     */
    function nextLikeRouter(start: string) {
      const history = [`/search${start ? `?${start}` : ''}`];
      let pending: { href: string; mode: 'push' | 'replace' } | null = null;
      nav.push.mockImplementation((href: string) => {
        pending = { href, mode: 'push' };
      });
      nav.replace.mockImplementation((href: string) => {
        pending = { href, mode: 'replace' };
      });
      return {
        history,
        /** Commit whatever navigation is pending, as React finishing the transition would. */
        commit(rerender: () => void) {
          if (!pending) return;
          const { href, mode } = pending;
          pending = null;
          if (mode === 'push') history.push(href);
          else history[history.length - 1] = href;
          nav.params = new URLSearchParams(href.split('?')[1] ?? '');
          act(() => rerender());
        },
      };
    }

    it('keeps every submitted search in history when the second is submitted before the first lands', () => {
      const router = nextLikeRouter('');
      const { rerender } = renderAt('');
      const again = () => rerender(<BrowseSearch />);
      const input = screen.getByLabelText('Search gear, brands and sellers');

      fireEvent.change(input, { target: { value: 'penn' } });
      fireEvent.submit(input.closest('form')!);
      // "reel" is typed and submitted while "penn" is still in flight.
      fireEvent.change(input, { target: { value: 'reel' } });
      fireEvent.submit(input.closest('form')!);

      router.commit(again);
      router.commit(again);

      expect(router.history).toEqual(['/search', '/search?q=penn', '/search?q=reel']);
    });

    it('still collapses typing without a submit into one history entry', () => {
      vi.useFakeTimers();
      const router = nextLikeRouter('q=penn');
      const { rerender } = renderAt('q=penn');
      const again = () => rerender(<BrowseSearch />);
      const input = screen.getByLabelText('Search gear, brands and sellers');

      for (const value of ['re', 'ree', 'reel']) {
        fireEvent.change(input, { target: { value } });
        act(() => {
          vi.advanceTimersByTime(300);
        });
        router.commit(again);
      }

      expect(router.history).toEqual(['/search?q=penn', '/search?q=reel']);
    });

    it('does not push a search twice when its debounce fires after Enter', () => {
      vi.useFakeTimers();
      const router = nextLikeRouter('');
      const { rerender } = renderAt('');
      const again = () => rerender(<BrowseSearch />);
      const input = screen.getByLabelText('Search gear, brands and sellers');

      fireEvent.change(input, { target: { value: 'penn' } });
      fireEvent.submit(input.closest('form')!);
      router.commit(again);
      act(() => {
        vi.advanceTimersByTime(300);
      });
      router.commit(again);

      expect(router.history).toEqual(['/search', '/search?q=penn']);
    });

    it('pushes a submitted search at once', () => {
      renderAt('q=penn');
      const input = screen.getByLabelText('Search gear, brands and sellers');
      fireEvent.change(input, { target: { value: 'reel' } });
      fireEvent.submit(input.closest('form')!);
      expect(nav.push).toHaveBeenCalledWith('/search?q=reel', { scroll: false });
    });
  });
});

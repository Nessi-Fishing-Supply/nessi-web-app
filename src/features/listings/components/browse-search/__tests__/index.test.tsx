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
  useRefreshSearchResults: () => vi.fn(),
}));

// The option counts are their own request; these tests are not about them.
vi.mock('@/features/listings/hooks/use-facet-counts', () => ({
  useFacetCounts: () => ({ data: undefined }),
}));

// An open filter rail asks for the price slider's chart data; no query client is mounted here.
vi.mock('@/features/listings/hooks/use-price-histogram', () => ({
  usePriceHistogram: () => ({ data: undefined }),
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
    expect(screen.getByLabelText('Sort By')).toBeInTheDocument();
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

  it('takes the category tiles away once a search or a filter is doing the narrowing', () => {
    search.result.data = page(3, 3);
    renderAt('condition=good');
    expect(screen.queryByRole('navigation', { name: 'Categories' })).not.toBeInTheDocument();

    cleanup();
    renderAt('q=reel');
    expect(screen.queryByRole('navigation', { name: 'Categories' })).not.toBeInTheDocument();
  });

  it('labels the filter trigger and counts the active filters on it', () => {
    search.result.data = page(2, 2);
    renderAt('condition=good,like_new&free_shipping=true');
    expect(screen.getByRole('button', { name: 'Filters, 3 active' })).toBeInTheDocument();
  });

  it('shows each active filter as a removable chip above the results', () => {
    search.result.data = page(2, 2);
    renderAt('condition=good');
    expect(screen.getByRole('button', { name: 'Remove Good Filter' })).toBeInTheDocument();
  });

  it('never suggests the query that just failed', () => {
    search.result.data = page(0, 0);
    renderAt('q=reel');
    const status = screen.getByText(/Nothing Turned Up for/);
    const emptyState = status.closest('div')!.parentElement!;
    const suggestion = within(emptyState).queryAllByText(/reel/i);
    // The heading names the query; nothing else in the empty state may offer it back.
    expect(suggestion).toEqual([status]);
  });

  it('shows no sort control above an empty result', () => {
    search.result.data = page(0, 0);
    renderAt('q=zzzzqqq');
    expect(screen.queryByLabelText('Sort By')).not.toBeInTheDocument();
  });

  describe('a misspelled search', () => {
    function corrected(category?: string) {
      const data = page(3, 13) as { pages: Record<string, unknown>[] };
      data.pages[0].correction = {
        query: 'reels',
        original: 'reell',
        ...(category && { category }),
      };
      return data;
    }

    it('says which words the results are for, in the heading and in one line above them', async () => {
      search.result.data = corrected();
      renderAt('q=reell');

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Results for “reels”');
      const notice = (await screen.findByText(/Showing results for/)).closest('p')!;
      expect(notice).toHaveTextContent('Showing results for “reels”.');
      const firstCard = screen.getAllByRole('article')[0];
      expect(
        notice.compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('offers the search exactly as typed, with correction off and the filters kept', async () => {
      search.result.data = corrected();
      renderAt('q=reell&condition=good&sort=price_asc');

      const instead = await screen.findByRole('link', { name: 'Search Instead for “reell”' });
      const href = new URL(instead.getAttribute('href')!, 'http://localhost');
      expect(href.pathname).toBe('/search');
      expect(Object.fromEntries(href.searchParams)).toEqual({
        q: 'reell',
        condition: 'good',
        sort: 'price_asc',
        exact: 'true',
      });
    });

    it('keeps what was typed in the field', () => {
      search.result.data = corrected();
      renderAt('q=reell');
      expect(screen.getByLabelText('Search Gear, Brands and Sellers')).toHaveValue('reell');
    });

    it('links to the category when the corrected word is a category name', async () => {
      search.result.data = corrected('reels');
      renderAt('q=reell');
      expect(await screen.findByRole('link', { name: 'Browse All Reels' })).toHaveAttribute(
        'href',
        '/category/reels',
      );
    });

    it('says nothing when the results are for the query as typed', () => {
      search.result.data = page(3, 13);
      renderAt('q=reels');
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Results for “reels”');
      expect(screen.queryByText(/Showing results for/)).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Search Instead for/ })).not.toBeInTheDocument();
    });

    it('asks for the search exactly as typed when the URL says exact=true', () => {
      search.result.data = page(0, 0);
      renderAt('q=reell&exact=true');

      const last = search.calls.at(-1)!;
      expect(last.q).toBe('reell');
      expect(last.exact).toBe(true);
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Results for “reell”');
      expect(screen.getByText('Nothing Turned Up for “reell”')).toBeInTheDocument();
      expect(screen.queryByText(/Showing results for/)).not.toBeInTheDocument();
    });

    it('does not count exact=true as a filter', () => {
      search.result.data = page(0, 0);
      renderAt('q=reell&exact=true');
      // A filter that emptied the results gets "Nothing matches those filters" instead.
      expect(screen.queryByText('Nothing Matches Those Filters')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Filters, \d+ active/ })).not.toBeInTheDocument();
    });

    it('drops exact=true when a new search is typed: it held for the last query only', () => {
      search.result.data = page(0, 0);
      renderAt('q=reell&exact=true');
      const input = screen.getByLabelText('Search Gear, Brands and Sellers');
      fireEvent.change(input, { target: { value: 'shimanno' } });
      fireEvent.submit(input.closest('form')!);
      expect(nav.push).toHaveBeenCalledWith('/search?q=shimanno', { scroll: false });
    });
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
      fireEvent.change(screen.getByLabelText('Search Gear, Brands and Sellers'), {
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
      const input = screen.getByLabelText('Search Gear, Brands and Sellers');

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
      const input = screen.getByLabelText('Search Gear, Brands and Sellers');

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
      const input = screen.getByLabelText('Search Gear, Brands and Sellers');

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
      const input = screen.getByLabelText('Search Gear, Brands and Sellers');
      fireEvent.change(input, { target: { value: 'reel' } });
      fireEvent.submit(input.closest('form')!);
      expect(nav.push).toHaveBeenCalledWith('/search?q=reel', { scroll: false });
    });
  });
});

/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import {
  type DehydratedState,
  dehydrate,
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import type { PaginatedListings } from '../listing';
import type { ListingCategory } from '../../types/listing';

vi.mock('server-only', () => ({}));

const searchListings = vi.hoisted(() => vi.fn());
vi.mock('../search', () => ({ searchListings, trackSearchSuggestion: vi.fn() }));

const searchListingsServer = vi.hoisted(() => vi.fn());
vi.mock('../search-server', () => ({ searchListingsServer }));

const supabase = vi.hoisted(() => ({ marker: 'user-scoped client' }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => supabase }));

import { prefetchSearchResults } from '../prefetch-search-results';
import { readSearchFilters, resultsQueryFilters, toUrlSearchParams } from '../search-params';
import { useSearchListingsInfinite } from '../../hooks/use-search';
import { makeServerQueryClient } from '@/libs/query-client-server';

type Record_ = Record<string, string | string[] | undefined>;

function page(titles: string[], total = titles.length): PaginatedListings {
  return {
    listings: titles.map((title, i) => ({ id: `id-${i}`, title }) as never),
    total,
    page: 1,
    limit: 24,
  };
}

/** What `FilteredResults` asks for, given the URL it reads with `useSearchParams`. */
function Results({ url, category }: { url: string; category?: ListingCategory }) {
  const filters = resultsQueryFilters(
    readSearchFilters(new URLSearchParams(url), category ? ['category'] : []),
    category,
  );
  const { data, isLoading } = useSearchListingsInfinite(filters);
  if (isLoading) return <p>loading</p>;
  return (
    <>
      <p>{data?.pages[0]?.total} results</p>
      {data?.pages
        .flatMap((p) => p.listings)
        .map((l) => (
          <h3 key={l.id}>{l.title}</h3>
        ))}
    </>
  );
}

/** A server render's dehydrated state, through the JSON the RSC payload carries. */
async function serverState(params: Record_, category?: ListingCategory) {
  const server = makeServerQueryClient();
  await prefetchSearchResults(server, params, category);
  return JSON.parse(JSON.stringify(dehydrate(server))) as DehydratedState;
}

function renderInBrowser(state: DehydratedState, url: string, category?: ListingCategory) {
  const browser = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
  return render(
    <QueryClientProvider client={browser}>
      <HydrationBoundary state={state}>
        <Results url={url} category={category} />
      </HydrationBoundary>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  searchListings.mockResolvedValue(page(['fetched in the browser']));
});

describe('server-rendered search results', () => {
  it('render on the first paint and are not fetched again on mount', async () => {
    searchListingsServer.mockResolvedValue(page(['Penn Battle III', 'Shimano Stradic'], 31));

    renderInBrowser(await serverState({ q: 'reel', condition: 'good' }), 'q=reel&condition=good');

    expect(screen.getByText('31 results')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Penn Battle III' })).toBeInTheDocument();
    expect(screen.queryByText('loading')).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(searchListings).not.toHaveBeenCalled();
  });

  it('asks the server for page one of exactly what the browser would request', async () => {
    searchListingsServer.mockResolvedValue(page([]));
    await serverState({ q: 'reel', price_min: '1000', species: 'bass', sort: 'price_asc' });

    const [client, params] = searchListingsServer.mock.calls[0];
    expect(client).toBe(supabase);
    expect(Object.fromEntries(params as URLSearchParams)).toEqual({
      q: 'reel',
      price_min: '1000',
      sort: 'price_asc',
      page: '1',
    });
  });

  it('pins a category page to its category and ignores a ?category= param', async () => {
    searchListingsServer.mockResolvedValue(page(['Fenwick HMG'], 1));

    renderInBrowser(await serverState({ category: 'reels' }, 'rods'), 'category=reels', 'rods');

    expect(screen.getByRole('heading', { name: 'Fenwick HMG' })).toBeInTheDocument();
    const params = searchListingsServer.mock.calls[0][1] as URLSearchParams;
    expect(params.get('category')).toBe('rods');
    expect(params.get('sort')).toBe('newest');
    expect(searchListings).not.toHaveBeenCalled();
  });

  it('falls back to fetching in the browser when the server read fails', async () => {
    searchListingsServer.mockRejectedValue(new Error('database down'));

    renderInBrowser(await serverState({ q: 'reel' }), 'q=reel');

    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(await screen.findByText('fetched in the browser')).toBeInTheDocument();
    expect(searchListings).toHaveBeenCalledTimes(1);
  });

  it('does not serve one URL’s results to another', async () => {
    searchListingsServer.mockResolvedValue(page(['Penn Battle III']));

    renderInBrowser(await serverState({ q: 'reel' }), 'q=reel&sort=price_desc');

    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(await screen.findByText('fetched in the browser')).toBeInTheDocument();
  });
});

describe('toUrlSearchParams', () => {
  it('reads a repeated param the way URLSearchParams.get does (first value)', () => {
    expect(toUrlSearchParams({ q: ['reel', 'rod'], sort: undefined }).get('q')).toBe('reel');
  });
});

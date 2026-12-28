/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

// Next's redirect() throws and never returns — mirror that so a redirecting render rejects
const redirect = vi.hoisted(() =>
  vi.fn((href: string): never => {
    throw new Error(`NEXT_REDIRECT:${href}`);
  }),
);
vi.mock('next/navigation', () => ({ redirect }));

vi.mock('@/features/listings/components/browse-search', () => ({
  default: () => <div data-testid="browse-search" />,
}));

vi.mock('@/features/editorial/components/category-tiles', () => ({
  default: () => <nav aria-label="Categories" />,
}));

vi.mock('@/features/editorial/services/editorial', () => ({
  getCategoriesWithStock: async () => ['rods', 'reels', 'line', 'watercraft'],
}));

const prefetchSearchResults = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@/features/listings/services/prefetch-search-results', () => ({ prefetchSearchResults }));
const browseViewer = vi.hoisted(() => vi.fn(async () => ({ profile: null, location: null })));
vi.mock('@/features/listings/services/browse-viewer', () => ({ getBrowseViewer: browseViewer }));
vi.mock('@/libs/query-client-server', () => ({
  makeServerQueryClient: () => new QueryClient(),
}));

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import SearchPage, { generateMetadata } from '../page';

/** The page dehydrates into a HydrationBoundary, which needs the app's provider above it. */
function renderPage(page: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{page}</QueryClientProvider>);
}

type SearchParams = Record<string, string | string[] | undefined>;

function props(params: SearchParams) {
  return { searchParams: Promise.resolve(params) };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SearchPage', () => {
  /**
   * These replace four tests that asserted the route branched between BrowseLanding and
   * SearchResults depending on the query. That branch was the defect — the same URL rendered two
   * entirely different pages, which is why searching read as a navigation — so the assertions now
   * pin the opposite: one surface, whatever the params.
   */
  it.each([
    ['no query and no filters', {}],
    ['a whitespace-only query', { q: '   ' }],
    ['a category-only URL', { category: 'rods' }],
    ['a two-character query', { q: 'ro' }],
    ['a query and filters together', { q: 'reel', category: 'reels' }],
  ])('renders one search surface for %s', async (_label, params) => {
    renderPage(await SearchPage(props(params as SearchParams)));
    expect(screen.getByTestId('browse-search')).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('renders the first page of results on the server, for the URL it was given', async () => {
    renderPage(await SearchPage(props({ q: 'reel', condition: 'good' })));
    expect(prefetchSearchResults).toHaveBeenCalledWith(expect.any(QueryClient), {
      q: 'reel',
      condition: 'good',
    });
  });

  it('redirects to /search when q is exactly one character', async () => {
    // A single character can never match: both autocomplete and full-text search need two.
    await expect(SearchPage(props({ q: 'a' }))).rejects.toThrow('NEXT_REDIRECT:/search');
    expect(redirect).toHaveBeenCalledWith('/search');
  });

  it('keeps query and filter views out of the index, and the bare Browse page in it', async () => {
    expect((await generateMetadata(props({}))).robots).toBeUndefined();
    expect((await generateMetadata(props({ q: 'reel' }))).robots).toEqual({
      index: false,
      follow: true,
    });
    expect((await generateMetadata(props({ condition: 'good' }))).robots).toEqual({
      index: false,
      follow: true,
    });
  });
});

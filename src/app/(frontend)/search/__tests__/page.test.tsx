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

import SearchPage, { generateMetadata } from '../page';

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
    render(await SearchPage(props(params as SearchParams)));
    expect(screen.getByTestId('browse-search')).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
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

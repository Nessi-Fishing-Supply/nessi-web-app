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

vi.mock('../search-results', () => ({
  default: () => <div data-testid="search-results" />,
}));

vi.mock('@/features/listings/components/browse-landing', () => ({
  default: () => <div data-testid="browse-landing" />,
}));

import SearchPage from '../page';

type SearchParams = Record<string, string | string[] | undefined>;

function props(params: SearchParams) {
  return { searchParams: Promise.resolve(params) };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SearchPage', () => {
  it('renders the Browse landing without redirecting when there is no q and no filter', async () => {
    render(await SearchPage(props({})));
    expect(screen.getByTestId('browse-landing')).toBeInTheDocument();
    expect(screen.queryByTestId('search-results')).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('treats a whitespace-only q as no query', async () => {
    render(await SearchPage(props({ q: '   ' })));
    expect(screen.getByTestId('browse-landing')).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('redirects to /search when q is exactly one character', async () => {
    await expect(SearchPage(props({ q: 'a' }))).rejects.toThrow('NEXT_REDIRECT:/search');
    expect(redirect).toHaveBeenCalledWith('/search');
  });

  it('renders results for a category-only URL (no q)', async () => {
    render(await SearchPage(props({ category: 'rods' })));
    expect(screen.getByTestId('search-results')).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('renders results for a two-character query', async () => {
    render(await SearchPage(props({ q: 'ro' })));
    expect(screen.getByTestId('search-results')).toBeInTheDocument();
    expect(redirect).not.toHaveBeenCalled();
  });
});

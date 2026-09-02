/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { LISTING_CATEGORIES } from '@/features/listings/constants/category';
import useShellStore from '@/features/shell/stores/shell-store';
import BrowseLanding from '../index';

const nav = vi.hoisted(() => ({
  pathname: '/search',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

// RECENT_SEARCHES_STORAGE_KEY — unchanged by the step-1 rewrite of useRecentSearches
const RECENT_KEY = 'nessi-recent-searches';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  useShellStore.getState().reset();
});

describe('BrowseLanding', () => {
  it('renders exactly one h1 and no main landmark', () => {
    const { container } = render(<BrowseLanding />);
    expect(screen.getByRole('heading', { level: 1, name: 'Browse' })).toBeInTheDocument();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelector('main')).toBeNull();
  });

  it('renders a link tile for each of the 10 listing categories', () => {
    render(<BrowseLanding />);
    const list = screen.getByRole('list', { name: 'Categories' });
    expect(within(list).getAllByRole('link')).toHaveLength(10);
    LISTING_CATEGORIES.forEach((category) => {
      expect(within(list).getByRole('link', { name: category.label })).toHaveAttribute(
        'href',
        `/category/${category.value}`,
      );
    });
  });

  it('renders the search pill', () => {
    render(<BrowseLanding />);
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
  });

  it('hides the recent searches section when there are none', () => {
    render(<BrowseLanding />);
    expect(screen.queryByText('Recent searches')).toBeNull();
  });

  it('pushes the results URL and promotes the term when a recent search is clicked', () => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(['shimano', 'trout rod']));
    render(<BrowseLanding />);

    expect(screen.getByText('Recent searches')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'trout rod' }));

    expect(nav.push).toHaveBeenCalledWith('/search?q=trout%20rod');
    expect(JSON.parse(localStorage.getItem(RECENT_KEY)!)).toEqual(['trout rod', 'shimano']);
  });

  it('removes a recent search without navigating', () => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(['shimano', 'trout rod']));
    render(<BrowseLanding />);

    fireEvent.click(screen.getByRole('button', { name: 'Remove shimano from recent searches' }));

    expect(nav.push).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(RECENT_KEY)!)).toEqual(['trout rod']);
  });
});

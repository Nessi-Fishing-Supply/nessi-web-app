/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { SEARCH_OVERLAY_INPUT_ID } from '@/features/listings/constants/search';
import SearchOverlay from '../index';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
}));

// Mock the service (not the hook we own) so useAutocomplete never hits the network
const getAutocompleteSuggestions = vi.hoisted(() => vi.fn());
vi.mock('@/features/listings/services/search', () => ({
  getAutocompleteSuggestions,
  searchListings: vi.fn(),
  trackSearchSuggestion: vi.fn(),
}));

// RECENT_SEARCHES_STORAGE_KEY — unchanged by the step-1 rewrite of useRecentSearches
const RECENT_KEY = 'nessi-recent-searches';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  getAutocompleteSuggestions.mockResolvedValue([]);
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

describe('SearchOverlay', () => {
  it('renders nothing when closed', () => {
    render(<SearchOverlay isOpen={false} onClose={vi.fn()} />, { wrapper: createWrapper() });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('labels the input, types it as a combobox and exposes a search landmark', () => {
    render(<SearchOverlay isOpen onClose={vi.fn()} />, { wrapper: createWrapper() });

    const input = screen.getByRole('combobox', { name: 'Search fishing gear' });
    expect(input).toHaveAttribute('id', SEARCH_OVERLAY_INPUT_ID);
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveAttribute('aria-autocomplete', 'list');

    expect(screen.getByRole('search', { name: 'Site search' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Search' })).toBeInTheDocument();
  });

  it('shows a named clear button once there is text and clears the input on click', () => {
    render(<SearchOverlay isOpen onClose={vi.fn()} />, { wrapper: createWrapper() });
    const input = screen.getByRole('combobox', { name: 'Search fishing gear' });

    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    fireEvent.change(input, { target: { value: 'r' } });

    const clear = screen.getByRole('button', { name: 'Clear search' });
    fireEvent.click(clear);
    expect(input).toHaveValue('');
  });

  it('navigates to the results and closes when a recent search is clicked', () => {
    localStorage.setItem(RECENT_KEY, JSON.stringify(['trout rod']));
    const onClose = vi.fn();
    render(<SearchOverlay isOpen onClose={onClose} />, { wrapper: createWrapper() });

    fireEvent.click(screen.getByRole('button', { name: 'trout rod' }));

    expect(nav.push).toHaveBeenCalledWith('/search?q=trout%20rod');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('navigates to the category results and closes when a quick category is clicked', () => {
    const onClose = vi.fn();
    render(<SearchOverlay isOpen onClose={onClose} />, { wrapper: createWrapper() });

    fireEvent.click(screen.getByRole('button', { name: 'Rods' }));

    expect(nav.push).toHaveBeenCalledWith('/search?category=rods');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

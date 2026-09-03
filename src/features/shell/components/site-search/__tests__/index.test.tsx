/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RECENT_SEARCHES_STORAGE_KEY } from '@/features/listings/hooks/use-recent-searches';
import SiteSearch from '../index';

const nav = vi.hoisted(() => ({
  pathname: '/',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

const getAutocompleteSuggestions = vi.hoisted(() => vi.fn());
vi.mock('@/features/listings/services/search', () => ({ getAutocompleteSuggestions }));

function renderSearch() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SiteSearch />
    </QueryClientProvider>,
  );
}

function getInput() {
  return screen.getByRole('combobox', { name: 'Search fishing gear' });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  getAutocompleteSuggestions.mockResolvedValue([]);
});

describe('SiteSearch', () => {
  it('renders a labelled combobox inside a search landmark', () => {
    renderSearch();
    expect(screen.getByRole('search', { name: 'Site search' })).toBeInTheDocument();
    const input = getInput();
    expect(input).toHaveAttribute('id', 'site-search');
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-controls');
  });

  it('opens on focus and submits the typed term to /search?q=, recording it as recent', () => {
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    fireEvent.change(input, { target: { value: 'braid line' } });
    fireEvent.submit(screen.getByRole('search', { name: 'Site search' }));
    expect(nav.push).toHaveBeenCalledWith('/search?q=braid%20line');
    expect(JSON.parse(localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY) ?? '[]')).toEqual([
      'braid line',
    ]);
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('ignores submits shorter than two characters', () => {
    renderSearch();
    fireEvent.change(getInput(), { target: { value: 'a' } });
    fireEvent.submit(screen.getByRole('search', { name: 'Site search' }));
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('Escape closes the dropdown even with zero suggestions to navigate', () => {
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('Escape closes the dropdown and clears the active suggestion when suggestions are shown', async () => {
    getAutocompleteSuggestions.mockResolvedValue([{ term: 'rod holder', type: 'suggestion' }]);
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'ro' } });
    await screen.findByRole('option', { name: 'rod holder' });
    expect(input).toHaveAttribute('aria-controls', 'desktop-search-suggestions');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', 'desktop-search-suggestions-option-0');

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-activedescendant');
  });

  it('exposes a valid aria-controls target even with no suggestions to show', () => {
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');

    const controlsId = input.getAttribute('aria-controls');
    expect(controlsId).toBeTruthy();
    expect(document.getElementById(controlsId as string)).not.toBeNull();
  });

  it('keeps the dropdown open when focus moves to a quick-category button inside the form', () => {
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    const rodsButton = screen.getByRole('button', { name: 'Rods' });

    fireEvent.focusOut(input, { relatedTarget: rodsButton });
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps the dropdown open when the blur reports a null relatedTarget', () => {
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);

    fireEvent.focusOut(input, { relatedTarget: null });
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes the dropdown when focus moves outside the search form entirely', () => {
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    const outside = document.createElement('button');
    document.body.appendChild(outside);

    try {
      fireEvent.focusOut(input, { relatedTarget: outside });
      expect(input).toHaveAttribute('aria-expanded', 'false');
    } finally {
      document.body.removeChild(outside);
    }
  });

  it('ArrowDown highlights the first suggestion and Enter submits it', async () => {
    getAutocompleteSuggestions.mockResolvedValue([{ term: 'rod holder', type: 'suggestion' }]);
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'ro' } });
    await screen.findByRole('option', { name: 'rod holder' });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', 'desktop-search-suggestions-option-0');
    fireEvent.submit(screen.getByRole('search', { name: 'Site search' }));
    expect(nav.push).toHaveBeenCalledWith('/search?q=rod%20holder');
  });

  it('clicking a quick category pushes /search?category=', () => {
    renderSearch();
    fireEvent.focus(getInput());
    fireEvent.click(screen.getByRole('button', { name: 'Rods' }));
    expect(nav.push).toHaveBeenCalledWith('/search?category=rods');
  });

  it('clicking a recent search navigates to it', () => {
    localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(['fly reel']));
    renderSearch();
    fireEvent.focus(getInput());
    fireEvent.click(screen.getByRole('button', { name: 'fly reel' }));
    expect(nav.push).toHaveBeenCalledWith('/search?q=fly%20reel');
  });

  it('clear button empties the field', () => {
    renderSearch();
    const input = getInput();
    fireEvent.change(input, { target: { value: 'lures' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(input).toHaveValue('');
  });
});

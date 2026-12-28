/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RECENT_SEARCHES_STORAGE_KEY } from '@/features/listings/hooks/use-recent-searches';
import useShellStore from '@/features/shell/stores/shell-store';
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
vi.mock('@/features/listings/services/autocomplete', () => ({ getAutocompleteSuggestions }));

function renderSearch() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <SiteSearch />
    </QueryClientProvider>,
  );
  return { ...utils, queryClient };
}

function getToggle() {
  return screen.getByRole('button', { name: 'Search' });
}

/** The field only exists in the DOM once the toggle has disclosed the row —
 * every interaction below needs this first. */
function expandSearch() {
  fireEvent.click(getToggle());
}

function getInput() {
  return screen.getByRole('combobox', { name: 'Search Fishing Gear' });
}

// The popup's code is split out of the shell (next/dynamic) and arrives a tick after it is first
// asked for. Load it once up front, as an idle page has, so every test below sees the popup the
// moment it opens whether it runs with the others or alone.
beforeAll(async () => {
  getAutocompleteSuggestions.mockResolvedValue([]);
  renderSearch();
  expandSearch();
  fireEvent.focus(getInput());
  await screen.findByRole('heading', { name: 'Categories' });
  cleanup();
});

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useShellStore.getState().reset();
  localStorage.clear();
  getAutocompleteSuggestions.mockResolvedValue([]);
});

/** The row is always mounted (CSS shows it at lg), so "collapsed" is the toggle's disclosure state. */
function expectCollapsed() {
  expect(screen.getByRole('button', { name: 'Search' })).toHaveAttribute('aria-expanded', 'false');
}

describe('SiteSearch', () => {
  it('shows the query the search page publishes and follows it on navigation', () => {
    useShellStore.getState().setSearchQuery('lamson');
    renderSearch();
    expect(getInput()).toHaveValue('lamson');

    act(() => useShellStore.getState().setSearchQuery('reel'));
    expect(getInput()).toHaveValue('reel');

    act(() => useShellStore.getState().setSearchQuery(''));
    expect(getInput()).toHaveValue('');
  });

  it('renders a search landmark with a collapsed icon toggle and no field', () => {
    renderSearch();
    expect(screen.getByRole('search', { name: 'Site Search' })).toBeInTheDocument();
    const toggle = getToggle();
    expect(toggle).toHaveAttribute('type', 'button');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expectCollapsed();
  });

  it('at lg the field works without ever expanding: focus opens suggestions, typing then Enter searches', () => {
    // The persistent desktop field is the same input; nothing has clicked the (hidden) toggle.
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    fireEvent.change(input, { target: { value: 'sage rod' } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    expect(nav.push).toHaveBeenCalledWith('/search?q=sage%20rod');
  });

  it('exposes exactly one role="search" landmark, collapsed or expanded', () => {
    renderSearch();
    expect(screen.getAllByRole('search')).toHaveLength(1);

    expandSearch();
    expect(screen.getAllByRole('search')).toHaveLength(1);

    fireEvent.click(getToggle());
    expect(screen.getAllByRole('search')).toHaveLength(1);
  });

  it('always points aria-controls at a row that exists (the row is permanent; CSS shows it at lg)', () => {
    renderSearch();
    expect(
      document.getElementById(getToggle().getAttribute('aria-controls') as string),
    ).not.toBeNull();

    expandSearch();
    const toggle = getToggle();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const controlsId = toggle.getAttribute('aria-controls');
    expect(controlsId).toBeTruthy();
    expect(document.getElementById(controlsId as string)).not.toBeNull();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('expanding focuses the field in the same task (iOS keyboard trick) — mutation: dropping flushSync leaves focus on the toggle', () => {
    renderSearch();
    expandSearch();
    expect(document.activeElement).toBe(getInput());
  });

  it('switches aria-haspopup from dialog to listbox once suggestions actually render', async () => {
    getAutocompleteSuggestions.mockResolvedValue([{ term: 'rod holder', type: 'suggestion' }]);
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-haspopup', 'dialog');

    fireEvent.change(input, { target: { value: 'ro' } });
    await screen.findByRole('option', { name: 'rod holder' });
    expect(input).toHaveAttribute('aria-haspopup', 'listbox');
  });

  it('opens on focus and submits the typed term to /search?q=, recording it as recent, then collapses', () => {
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    fireEvent.change(input, { target: { value: 'braid line' } });
    fireEvent.submit(screen.getByRole('search', { name: 'Site Search' }));
    expect(nav.push).toHaveBeenCalledWith('/search?q=braid%20line');
    expect(JSON.parse(localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY) ?? '[]')).toEqual([
      'braid line',
    ]);
    // Navigation collapses the whole row, not just the suggestions popup.
    expectCollapsed();
    expect(document.activeElement).toBe(getToggle());
  });

  it('ignores submits shorter than two characters', () => {
    renderSearch();
    expandSearch();
    fireEvent.change(getInput(), { target: { value: 'a' } });
    fireEvent.submit(screen.getByRole('search', { name: 'Site Search' }));
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('disclosing the row does not also open the suggestions popup', () => {
    // expand() focuses the input, and onFocus opens the popup — so opening search used to
    // show a popup nobody asked for, and Escape spent its first press dismissing it. Verified
    // in Chrome: aria-expanded was 'true' immediately on open, and leaving took two presses.
    renderSearch();
    expandSearch();
    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
  });

  it('one Escape leaves a freshly opened search, restoring focus to the toggle', () => {
    renderSearch();
    expandSearch();
    const cancelled = fireEvent.keyDown(getInput(), { key: 'Escape' });
    expect(cancelled).toBe(false); // preventDefault: the native search-clear must not fire
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(getToggle()).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(getToggle());
  });

  it('Escape works from the row controls, not just the field', () => {
    // The handler is bound to the form, not the input. Tab order inside the open row runs
    // Clear -> Submit -> the dropdown's own buttons; bound to the input, none of them saw
    // Escape at all, so a keyboard user who tabbed in had no way out. Measured in Chrome
    // before the fix: two presses on "Submit search" left aria-expanded 'true'.
    renderSearch();
    expandSearch();
    fireEvent.change(getInput(), { target: { value: 'rod' } });

    const submit = screen.getByRole('button', { name: 'Submit Search' });
    submit.focus();
    fireEvent.keyDown(submit, { key: 'Escape' }); // stage 1 — popup is open, so it closes
    fireEvent.keyDown(submit, { key: 'Escape' }); // stage 2 — retracts the row

    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(getToggle()).toHaveAttribute('aria-expanded', 'false');
  });

  it('Escape suppresses the native search-input clear so one press is enough', () => {
    // Regression: happy-dom never performs the native <input type="search"> Escape-to-clear, so
    // the assertions above stayed green while real Chrome needed TWO presses — the clear fired
    // onChange, which reopened the popup. Verified in Chrome before the fix: after one Escape,
    // value was '' but aria-expanded was still 'true'.
    //
    // The guarantee is that no change event happens at all, so this asserts the mechanism
    // (preventDefault was called) rather than a downstream symptom. Deliberately NOT asserted:
    // that a change to '' leaves the popup closed — onChange opening the popup is intended
    // behaviour (typing must open it), so that would pin down something the design does not promise.
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'rod' } });
    expect(input).toHaveAttribute('aria-expanded', 'true');

    // fireEvent returns false when preventDefault() was called — this is the fix itself.
    const notCancelled = fireEvent.keyDown(input, { key: 'Escape' });
    expect(notCancelled).toBe(false);
    expect(input).toHaveAttribute('aria-expanded', 'false');

    // The value must survive: the whole failure was the native clear firing at all.
    expect(input).toHaveValue('rod');
  });

  it('Escape closes the dropdown and clears the active suggestion when suggestions are shown', async () => {
    getAutocompleteSuggestions.mockResolvedValue([{ term: 'rod holder', type: 'suggestion' }]);
    renderSearch();
    expandSearch();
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

  it('Escape is two-stage: the first press dismisses the popup and keeps the field; the second retracts the row and returns focus to the toggle', () => {
    renderSearch();
    expandSearch();
    const input = getInput();
    // Force the popup open deterministically (rather than relying on whatever
    // the real focus() call inside expand() may or may not have already
    // triggered), so which Escape press lands on which stage is unambiguous.
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');

    const stageOne = fireEvent.keyDown(input, { key: 'Escape' });
    expect(stageOne).toBe(false); // preventDefault called unconditionally on stage 1 too
    expect(input).toHaveAttribute('aria-expanded', 'false'); // popup closed
    expect(screen.getByRole('combobox')).toBeInTheDocument(); // field survives stage 1

    const stageTwo = fireEvent.keyDown(input, { key: 'Escape' });
    expect(stageTwo).toBe(false); // preventDefault called unconditionally on stage 2 too
    expectCollapsed(); // row retracted
    expect(document.activeElement).toBe(getToggle()); // focus restored to the toggle
  });

  it('exposes a valid aria-controls target even with no suggestions to show', () => {
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');

    const controlsId = input.getAttribute('aria-controls');
    expect(controlsId).toBeTruthy();
    expect(document.getElementById(controlsId as string)).not.toBeNull();
  });

  it('keeps the dropdown open when focus moves to a quick-category button inside the form', () => {
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);
    const rodsButton = screen.getByRole('button', { name: 'Rods' });

    fireEvent.focusOut(input, { relatedTarget: rodsButton });
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('stays open on a null-relatedTarget blur, but a real outside mousedown still closes it (the blur guard is not a dismiss path)', () => {
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);

    // Chrome fires focusout with relatedTarget === null for plenty of purely
    // internal interactions (clicking the dropdown's own padding, dragging its
    // scrollbar, switching windows) — this alone must never close the popup.
    fireEvent.focusOut(input, { relatedTarget: null });
    expect(input).toHaveAttribute('aria-expanded', 'true');

    // A real click on a non-focusable outside area (a heading, whitespace, the
    // page body) fires that exact same null-relatedTarget blur — but it must
    // still close the popup. Dismissal comes from the document mousedown
    // listener, not from the blur event, so it fires regardless.
    const heading = document.createElement('h1');
    document.body.appendChild(heading);
    try {
      fireEvent.mouseDown(heading);
      expectCollapsed();
    } finally {
      document.body.removeChild(heading);
    }
  });

  it('an outside mousedown collapses the whole row without stealing focus from wherever the click went', () => {
    renderSearch();
    expandSearch();
    expect(screen.getByRole('combobox')).toBeInTheDocument();

    const outside = document.createElement('button');
    outside.textContent = 'Elsewhere';
    document.body.appendChild(outside);
    try {
      fireEvent.mouseDown(outside);
      expectCollapsed();
      // Never forced back onto the toggle — that would steal focus from the click.
      expect(document.activeElement).not.toBe(getToggle());
    } finally {
      document.body.removeChild(outside);
    }
  });

  it('does not close on a mousedown inside the form (e.g. a quick-category button)', () => {
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);
    const rodsButton = screen.getByRole('button', { name: 'Rods' });

    fireEvent.mouseDown(rodsButton);
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes the dropdown when focus moves outside the search form entirely', () => {
    renderSearch();
    expandSearch();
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

  it('closes the dropdown when Tab moves focus from a quick-category button out into the page', () => {
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);
    const rodsButton = screen.getByRole('button', { name: 'Rods' });
    fireEvent.focusOut(input, { relatedTarget: rodsButton });
    const outside = document.createElement('button');
    document.body.appendChild(outside);

    try {
      fireEvent.focusOut(rodsButton, { relatedTarget: outside });
      expect(input).toHaveAttribute('aria-expanded', 'false');
    } finally {
      document.body.removeChild(outside);
    }
  });

  it('closes the dropdown on an outside pointerdown', () => {
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);
    const outside = document.createElement('div');
    document.body.appendChild(outside);

    try {
      fireEvent.pointerDown(outside);
      expect(input).toHaveAttribute('aria-expanded', 'false');
    } finally {
      document.body.removeChild(outside);
    }
  });

  it('ArrowDown highlights the first suggestion and Enter submits it', async () => {
    getAutocompleteSuggestions.mockResolvedValue([{ term: 'rod holder', type: 'suggestion' }]);
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'ro' } });
    await screen.findByRole('option', { name: 'rod holder' });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', 'desktop-search-suggestions-option-0');
    fireEvent.submit(screen.getByRole('search', { name: 'Site Search' }));
    expect(nav.push).toHaveBeenCalledWith('/search?q=rod%20holder');
  });

  it('clicking a quick category pushes /search?category= and collapses the row', () => {
    renderSearch();
    expandSearch();
    fireEvent.focus(getInput());
    fireEvent.click(screen.getByRole('button', { name: 'Rods' }));
    expect(nav.push).toHaveBeenCalledWith('/search?category=rods');
    expectCollapsed();
  });

  it('clicking a recent search navigates to it', () => {
    localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(['fly reel']));
    renderSearch();
    expandSearch();
    fireEvent.focus(getInput());
    fireEvent.click(screen.getByRole('button', { name: 'fly reel' }));
    expect(nav.push).toHaveBeenCalledWith('/search?q=fly%20reel');
  });

  it('clear button empties the field', () => {
    renderSearch();
    expandSearch();
    const input = getInput();
    fireEvent.change(input, { target: { value: 'lures' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear Search' }));
    expect(input).toHaveValue('');
  });

  it('names the popup once, not twice — the inner suggestions panel no longer duplicates the wrapper dialog label', () => {
    const { container } = renderSearch();
    expandSearch();
    fireEvent.focus(getInput());
    expect(container.querySelectorAll('[aria-label="Search Suggestions"]')).toHaveLength(1);
  });

  it('collapses without stealing focus when the route changes for a reason other than this search', () => {
    const { rerender, queryClient } = renderSearch();
    expandSearch();
    expect(screen.getByRole('combobox')).toBeInTheDocument();

    const otherLink = document.createElement('a');
    otherLink.href = '/somewhere-else';
    otherLink.textContent = 'Somewhere else';
    document.body.appendChild(otherLink);
    otherLink.focus();

    try {
      nav.pathname = '/somewhere-else';
      rerender(
        <QueryClientProvider client={queryClient}>
          <SiteSearch />
        </QueryClientProvider>,
      );
      expectCollapsed();
      // Focus was already on the link the navigation actually went to — must stay there.
      expect(document.activeElement).toBe(otherLink);
    } finally {
      document.body.removeChild(otherLink);
      nav.pathname = '/';
    }
  });
});

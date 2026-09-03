/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RECENT_SEARCHES_STORAGE_KEY } from '@/features/listings/hooks/use-recent-searches';
import SiteSearch from '../index';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const scss = readFileSync(path.join(testDir, '../site-search.module.scss'), 'utf8');
const variablesDir = path.join(testDir, '../../../../../styles/variables');

/** Resolves a `--token-name: 12px;` custom property to its numeric px value from
 * the real token file, so geometry assertions below are computed from the same
 * source of truth the SCSS consumes rather than a hardcoded, driftable guess. */
function tokenPx(file: string, name: string): number {
  const content = readFileSync(path.join(variablesDir, file), 'utf8');
  const match = content.match(new RegExp(`--${name}:\\s*(\\d+(?:\\.\\d+)?)px`));
  if (!match) throw new Error(`--${name} not found in ${file}`);
  return Number(match[1]);
}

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
    expect(input).toHaveAttribute('aria-haspopup', 'dialog');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-controls');
  });

  it('switches aria-haspopup from dialog to listbox once suggestions actually render', async () => {
    getAutocompleteSuggestions.mockResolvedValue([{ term: 'rod holder', type: 'suggestion' }]);
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-haspopup', 'dialog');

    fireEvent.change(input, { target: { value: 'ro' } });
    await screen.findByRole('option', { name: 'rod holder' });
    expect(input).toHaveAttribute('aria-haspopup', 'listbox');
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

  it('stays open on a null-relatedTarget blur, but a real outside mousedown still closes it (the blur guard is not a dismiss path)', () => {
    renderSearch();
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
      expect(input).toHaveAttribute('aria-expanded', 'false');
    } finally {
      document.body.removeChild(heading);
    }
  });

  it('does not close on a mousedown inside the form (e.g. a quick-category button)', () => {
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    const rodsButton = screen.getByRole('button', { name: 'Rods' });

    fireEvent.mouseDown(rodsButton);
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

  it('names the popup once, not twice — the inner suggestions panel no longer duplicates the wrapper dialog label', () => {
    const { container } = renderSearch();
    fireEvent.focus(getInput());
    expect(container.querySelectorAll('[aria-label="Search suggestions"]')).toHaveLength(1);
  });

  it('leaves a gap below the field at least as tall as the 44px buttons overflow it, so the suggestions panel cannot paint over the bottom of that tap target while open', () => {
    renderSearch();
    const fieldHeight = tokenPx('heights.scss', 'height-btn-sm');
    const buttonSize = tokenPx('heights.scss', 'min-touch-target');

    // The buttons are centred in the field, so they overflow it equally top and
    // bottom by half the size difference.
    const overflowPerSide = (buttonSize - fieldHeight) / 2;
    const buttonBottomEdge = fieldHeight + overflowPerSide;

    // .dropdownWrapper is a non-positioned block sibling of .field inside .form
    // (position: relative), so .dropdown's `top: 100%` (in the uneditable
    // desktop-search-dropdown.module.scss) resolves against .form's auto
    // height — field height plus this wrapper's own margin-top, since the
    // wrapper's only child is absolutely positioned and contributes no height
    // of its own.
    const wrapperRule = scss.match(/\.dropdownWrapper\s*{[^}]*}/)?.[0] ?? '';
    const marginMatch = wrapperRule.match(/margin-top:\s*var\(--(spacing-\d+)\)/);
    expect(
      marginMatch,
      '.dropdownWrapper must set a margin-top from a spacing token',
    ).not.toBeNull();
    const wrapperMarginTop = tokenPx('spacing.scss', marginMatch![1]);
    const dropdownStart = fieldHeight + wrapperMarginTop;

    expect(dropdownStart).toBeGreaterThanOrEqual(buttonBottomEdge);

    // And it must actually be applied to the rendered wrapper, not just declared.
    fireEvent.focus(getInput());
    const wrapperEl = document.getElementById('site-search-dropdown');
    expect(wrapperEl?.className).toMatch(/dropdownWrapper/);
  });
});

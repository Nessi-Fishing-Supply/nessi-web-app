/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import useShellStore from '@/features/shell/stores/shell-store';
import { SEARCH_OVERLAY_INPUT_ID } from '@/features/listings/constants/search';
import SearchPill from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useShellStore.getState().reset();
});

describe('SearchPill', () => {
  it('renders a button named "Search" with the placeholder copy in the dark tone by default', () => {
    render(<SearchPill />);
    const button = screen.getByRole('button', { name: 'Search' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-tone', 'dark');
    expect(button).toHaveTextContent('Search gear, brands, species…');
  });

  it('opens the overlay in the shell store and focuses the overlay input synchronously', () => {
    render(
      <>
        <SearchPill />
        <input id={SEARCH_OVERLAY_INPUT_ID} aria-label="Overlay input" />
      </>,
    );
    expect(useShellStore.getState().searchOverlayOpen).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(useShellStore.getState().searchOverlayOpen).toBe(true);
    expect(document.activeElement).toBe(screen.getByLabelText('Overlay input'));
  });

  it('still opens the overlay when the overlay input is not in the document', () => {
    render(<SearchPill />);
    expect(() => fireEvent.click(screen.getByRole('button', { name: 'Search' }))).not.toThrow();
    expect(useShellStore.getState().searchOverlayOpen).toBe(true);
  });

  it('applies the light tone and an extra className', () => {
    render(<SearchPill tone="light" className="extra" />);
    const button = screen.getByRole('button', { name: 'Search' });
    expect(button).toHaveAttribute('data-tone', 'light');
    expect(button).toHaveClass('extra');
  });
});

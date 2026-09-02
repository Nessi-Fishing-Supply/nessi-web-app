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
    // The input must be mounted BY the store update, exactly as the real overlay is — if the test
    // renders it unconditionally, it exists either way and the assertion passes even without
    // flushSync, proving nothing. iOS only opens the keyboard when focus lands inside the same
    // user-activation task, so the synchronous flush is the whole point of this component.
    function Harness() {
      const open = useShellStore.use.searchOverlayOpen();
      return (
        <>
          <SearchPill />
          {open ? <input id={SEARCH_OVERLAY_INPUT_ID} aria-label="Overlay input" /> : null}
        </>
      );
    }

    render(<Harness />);
    expect(useShellStore.getState().searchOverlayOpen).toBe(false);
    expect(screen.queryByLabelText('Overlay input')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(useShellStore.getState().searchOverlayOpen).toBe(true);
    // Without flushSync the state update is batched, so the input does not exist yet when the
    // handler calls focus() — activeElement would still be the pill button.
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

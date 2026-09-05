/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import WatchButton from '../index';

const authState = vi.hoisted(() => ({ isAuthenticated: true }));
const statusState = vi.hoisted(() => ({ is_watching: false, isLoading: false }));
const toggleState = vi.hoisted(() => ({ isPending: false }));

const mutate = vi.hoisted(() => vi.fn());
const showToast = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({ isAuthenticated: authState.isAuthenticated }),
}));

vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/listing/abc',
}));

vi.mock('@/features/watchlist/hooks/use-watch-status', () => ({
  useWatchStatus: () => ({
    data: { is_watching: statusState.is_watching },
    isLoading: statusState.isLoading,
  }),
}));

vi.mock('@/features/watchlist/hooks/use-watch-toggle', () => ({
  useWatchToggle: () => ({ mutate, isPending: toggleState.isPending }),
}));

beforeEach(() => {
  cleanup();
  authState.isAuthenticated = true;
  statusState.is_watching = false;
  statusState.isLoading = false;
  toggleState.isPending = false;
  mutate.mockReset();
  showToast.mockReset();
  push.mockReset();
});

describe('WatchButton', () => {
  it('is a real button with an accessible label and an off toggle state', () => {
    render(<WatchButton listingId="listing-1" />);

    const button = screen.getByRole('button', { name: 'Add to watchlist' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('reports the on toggle state and swaps the label once the listing is watched', () => {
    statusState.is_watching = true;
    render(<WatchButton listingId="listing-1" />);

    const button = screen.getByRole('button', { name: 'Remove from watchlist' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('toggles the watch on click and confirms it with a toast', () => {
    render(<WatchButton listingId="listing-1" />);

    fireEvent.click(screen.getByRole('button'));

    expect(mutate).toHaveBeenCalledWith(false);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success', message: 'Added to Watchlist' }),
    );
  });

  it('confirms removal when the listing was already watched', () => {
    statusState.is_watching = true;
    render(<WatchButton listingId="listing-1" />);

    fireEvent.click(screen.getByRole('button'));

    expect(mutate).toHaveBeenCalledWith(true);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success', message: 'Removed from Watchlist' }),
    );
  });

  it('sends a signed-out visitor to the login gate instead of mutating', () => {
    authState.isAuthenticated = false;
    render(<WatchButton listingId="listing-1" />);

    fireEvent.click(screen.getByRole('button'));

    expect(push).toHaveBeenCalledWith('/listing/abc?login=true');
    expect(mutate).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it('marks itself busy and disabled while the toggle is in flight', () => {
    toggleState.isPending = true;
    render(<WatchButton listingId="listing-1" />);

    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
  });

  it('disables itself while the watch status is still loading', () => {
    statusState.isLoading = true;
    render(<WatchButton listingId="listing-1" />);

    expect(screen.getByRole('button')).toBeDisabled();
  });
});

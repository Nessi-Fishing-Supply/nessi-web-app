/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import WatchButton from '../index';

const watchService = vi.hoisted(() => ({ getWatchStatus: vi.fn() }));
vi.mock('@/features/watchlist/services/watchlist', () => watchService);

const authState = vi.hoisted(() => ({ isAuthenticated: true, isLoading: false }));
const statusState = vi.hoisted(() => ({ is_watching: false, isLoading: false }));
const toggleState = vi.hoisted(() => ({ isPending: false }));

const mutate = vi.hoisted(() => vi.fn());
const showToast = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    isAuthenticated: authState.isAuthenticated,
    user: authState.isAuthenticated ? { id: 'member-1' } : null,
    isLoading: authState.isLoading,
  }),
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
  authState.isLoading = false;
  statusState.is_watching = false;
  statusState.isLoading = false;
  toggleState.isPending = false;
  mutate.mockReset();
  watchService.getWatchStatus.mockReset();
  useAuthModalStore.getState().reset();
  showToast.mockReset();
  push.mockReset();
});

describe('WatchButton', () => {
  it('is a real button with an accessible label and an off toggle state', () => {
    render(<WatchButton listingId="listing-1" />);

    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });

  it('names the listing and keeps one name; aria-pressed carries the state (A-M9)', () => {
    statusState.is_watching = true;
    render(<WatchButton listingId="listing-1" listingTitle="Shimano Stella" />);

    const button = screen.getByRole('button', { name: 'Save Shimano Stella' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('says only "Save" when it has no title to name', () => {
    statusState.is_watching = true;
    render(<WatchButton listingId="listing-1" />);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('toggles the watch on click and confirms it with a toast', () => {
    render(<WatchButton listingId="listing-1" />);

    fireEvent.click(screen.getByRole('button'));

    expect(mutate).toHaveBeenCalledWith(false);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success', message: 'Saved' }),
    );
  });

  it('confirms removal when the listing was already watched', () => {
    statusState.is_watching = true;
    render(<WatchButton listingId="listing-1" />);

    fireEvent.click(screen.getByRole('button'));

    expect(mutate).toHaveBeenCalledWith(true);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success', message: 'Removed from Saved' }),
    );
  });

  it('opens the save gate for a signed-out visitor instead of mutating or navigating', () => {
    authState.isAuthenticated = false;
    render(<WatchButton listingId="listing-1" />);

    fireEvent.click(screen.getByRole('button'));

    const gate = useAuthModalStore.getState();
    expect(gate.modal).toBe('login');
    expect(gate.reason).toBe('save-listing');
    expect(push).not.toHaveBeenCalled();
    expect(mutate).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });

  it('names the listing in the gate when it has a title', () => {
    authState.isAuthenticated = false;
    render(<WatchButton listingId="listing-1" listingTitle="Shimano Stella" />);

    fireEvent.click(screen.getByRole('button'));

    expect(useAuthModalStore.getState().subject).toBe('Shimano Stella');
  });

  it('after sign-in the continuation saves the listing unless it is already saved', async () => {
    authState.isAuthenticated = false;
    watchService.getWatchStatus.mockResolvedValueOnce({ is_watching: false });
    render(<WatchButton listingId="listing-1" />);
    fireEvent.click(screen.getByRole('button'));
    const continuation = useAuthModalStore.getState().continueWith;
    expect(continuation?.kind).toBe('run');
    if (continuation?.kind === 'run') continuation.run('user-1');
    await waitFor(() => expect(mutate).toHaveBeenCalledWith(false));

    mutate.mockClear();
    watchService.getWatchStatus.mockResolvedValueOnce({ is_watching: true });
    if (continuation?.kind === 'run') continuation.run('user-1');
    await waitFor(() => expect(watchService.getWatchStatus).toHaveBeenCalledTimes(2));
    expect(mutate).not.toHaveBeenCalled();
  });

  it('stays focusable while the toggle is in flight, busy and ignoring presses (A-S1)', () => {
    toggleState.isPending = true;
    render(<WatchButton listingId="listing-1" />);

    const button = screen.getByRole('button');
    button.focus();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).not.toBeDisabled();
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(mutate).not.toHaveBeenCalled();
  });

  it('ignores presses while the watch status is still loading', () => {
    statusState.isLoading = true;
    render(<WatchButton listingId="listing-1" />);

    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(button);
    expect(mutate).not.toHaveBeenCalled();
  });
});

describe('WatchButton before the session is known', () => {
  it('a signed-in member who taps while the session resolves saves, and is never gated', async () => {
    authState.isAuthenticated = false;
    authState.isLoading = true;
    watchService.getWatchStatus.mockResolvedValue({ is_watching: false });
    const { rerender } = render(<WatchButton listingId="listing-1" listingTitle="Stella" />);
    fireEvent.click(screen.getByRole('button', { name: 'Save Stella' }));
    expect(useAuthModalStore.getState().modal).toBeNull();

    authState.isAuthenticated = true;
    authState.isLoading = false;
    rerender(<WatchButton listingId="listing-1" listingTitle="Stella" />);

    expect(useAuthModalStore.getState().modal).toBeNull();
    await waitFor(() => expect(mutate).toHaveBeenCalledWith(false));
    expect(watchService.getWatchStatus).toHaveBeenCalledWith('listing-1');
  });

  it('a deferred tap does not save twice when the member had already saved it', async () => {
    authState.isAuthenticated = false;
    authState.isLoading = true;
    watchService.getWatchStatus.mockResolvedValue({ is_watching: true });
    const { rerender } = render(<WatchButton listingId="listing-1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    authState.isAuthenticated = true;
    authState.isLoading = false;
    rerender(<WatchButton listingId="listing-1" />);
    await waitFor(() => expect(watchService.getWatchStatus).toHaveBeenCalled());
    expect(mutate).not.toHaveBeenCalled();
  });

  it('a visitor who turns out to be a guest gets the save gate', () => {
    authState.isAuthenticated = false;
    authState.isLoading = true;
    const { rerender } = render(<WatchButton listingId="listing-1" listingTitle="Stella" />);
    fireEvent.click(screen.getByRole('button', { name: 'Save Stella' }));
    authState.isLoading = false;
    rerender(<WatchButton listingId="listing-1" listingTitle="Stella" />);
    expect(useAuthModalStore.getState().reason).toBe('save-listing');
  });
});

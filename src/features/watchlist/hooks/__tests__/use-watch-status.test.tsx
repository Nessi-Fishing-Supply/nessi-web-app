import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useWatchStatus } from '../use-watch-status';
import { useWatchToggle } from '../use-watch-toggle';

// Mutable auth state so each test can pick the guest or signed-in path
const authState = vi.hoisted(() => ({ user: null as { id: string } | null }));

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: false,
  }),
}));

const service = vi.hoisted(() => ({
  getWatchedListingIds: vi.fn(),
  getWatchStatus: vi.fn(),
  watchListing: vi.fn(),
  unwatchListing: vi.fn(),
}));

vi.mock('@/features/watchlist/services/watchlist', () => service);

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  authState.user = null;
  Object.values(service).forEach((fn) => fn.mockReset());
});

describe('useWatchStatus', () => {
  it('does not request anything when the visitor is logged out', () => {
    const { result } = renderHook(() => useWatchStatus('listing-1'), {
      wrapper: createWrapper(),
    });

    expect(service.getWatchedListingIds).not.toHaveBeenCalled();
    expect(service.getWatchStatus).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
    // The WatchButton disables itself while isLoading — a guest must never be stuck disabled
    expect(result.current.isLoading).toBe(false);
  });

  it('derives every card from one request for the member’s watched ids', async () => {
    authState.user = { id: 'user-1' };
    service.getWatchedListingIds.mockResolvedValue(['listing-1', 'listing-3']);

    const { result } = renderHook(
      () => ({
        one: useWatchStatus('listing-1'),
        two: useWatchStatus('listing-2'),
        three: useWatchStatus('listing-3'),
      }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.one.data).toEqual({ is_watching: true }));
    expect(result.current.two.data).toEqual({ is_watching: false });
    expect(result.current.three.data).toEqual({ is_watching: true });
    expect(service.getWatchedListingIds).toHaveBeenCalledTimes(1);
    expect(service.getWatchStatus).not.toHaveBeenCalled();
  });

  it('does not request watch status when there is no listing id', () => {
    authState.user = { id: 'user-1' };

    const { result } = renderHook(() => useWatchStatus(undefined), {
      wrapper: createWrapper(),
    });

    expect(service.getWatchedListingIds).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useWatchToggle', () => {
  it('flips the card at once, before the server answers, and keeps the others', async () => {
    authState.user = { id: 'user-1' };
    service.getWatchedListingIds.mockResolvedValue(['listing-1']);
    let resolveWatch: (value: { success: boolean }) => void = () => {};
    service.watchListing.mockReturnValue(
      new Promise((resolve) => {
        resolveWatch = resolve;
      }),
    );

    const { result } = renderHook(
      () => ({
        one: useWatchStatus('listing-1'),
        two: useWatchStatus('listing-2'),
        toggle: useWatchToggle({ listingId: 'listing-2' }),
      }),
      { wrapper: createWrapper() },
    );
    await waitFor(() => expect(result.current.two.data).toEqual({ is_watching: false }));

    act(() => result.current.toggle.mutate(false));

    await waitFor(() => expect(result.current.two.data).toEqual({ is_watching: true }));
    expect(result.current.one.data).toEqual({ is_watching: true });
    expect(service.watchListing).toHaveBeenCalledWith('listing-2');

    service.getWatchedListingIds.mockResolvedValue(['listing-1', 'listing-2']);
    await act(async () => resolveWatch({ success: true }));
    await waitFor(() => expect(result.current.toggle.isSuccess).toBe(true));
    expect(result.current.two.data).toEqual({ is_watching: true });
  });

  it('rolls the card back when the server refuses', async () => {
    authState.user = { id: 'user-1' };
    service.getWatchedListingIds.mockResolvedValue(['listing-1']);
    service.unwatchListing.mockRejectedValue(new Error('boom'));
    const onError = vi.fn();

    const { result } = renderHook(
      () => ({
        one: useWatchStatus('listing-1'),
        toggle: useWatchToggle({ listingId: 'listing-1', onError }),
      }),
      { wrapper: createWrapper() },
    );
    await waitFor(() => expect(result.current.one.data).toEqual({ is_watching: true }));

    act(() => result.current.toggle.mutate(true));

    await waitFor(() => expect(onError).toHaveBeenCalled());
    await waitFor(() => expect(result.current.one.data).toEqual({ is_watching: true }));
  });
});

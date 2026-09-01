import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useWatchStatus } from '../use-watch-status';

// Mutable auth state so each test can pick the guest or signed-in path
const authState = vi.hoisted(() => ({ user: null as { id: string } | null }));

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: false,
  }),
}));

// Mock the service so we can observe whether the hook hits /api/watchlist/{id}
const getWatchStatus = vi.hoisted(() => vi.fn());

vi.mock('@/features/watchlist/services/watchlist', () => ({
  getWatchStatus,
}));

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
  getWatchStatus.mockReset();
});

describe('useWatchStatus', () => {
  it('does not request watch status when the visitor is logged out', () => {
    authState.user = null;

    const { result } = renderHook(() => useWatchStatus('listing-1'), {
      wrapper: createWrapper(),
    });

    expect(getWatchStatus).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
    // The WatchButton disables itself while isLoading — a guest must never be stuck disabled
    expect(result.current.isLoading).toBe(false);
  });

  it('requests watch status for the listing when the user is signed in', async () => {
    authState.user = { id: 'user-1' };
    getWatchStatus.mockResolvedValue({ is_watching: true });

    const { result } = renderHook(() => useWatchStatus('listing-1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.data).toEqual({ is_watching: true }));
    expect(getWatchStatus).toHaveBeenCalledTimes(1);
    expect(getWatchStatus).toHaveBeenCalledWith('listing-1');
  });

  it('does not request watch status when there is no listing id', () => {
    authState.user = { id: 'user-1' };

    const { result } = renderHook(() => useWatchStatus(undefined), {
      wrapper: createWrapper(),
    });

    expect(getWatchStatus).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });
});

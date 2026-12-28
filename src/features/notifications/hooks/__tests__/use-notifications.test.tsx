/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useNotifications } from '../use-notifications';
import { NOTIFICATIONS_MAX, notificationsListKey } from '@/features/notifications/constants';

const getNotifications = vi.hoisted(() => vi.fn());

vi.mock('@/features/notifications/services/notifications', () => ({ getNotifications }));

function createHarness() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, Wrapper };
}

beforeEach(() => {
  cleanup();
  getNotifications.mockReset();
});

describe('useNotifications', () => {
  it('caches under ["notifications", "list", limit] and requests that limit', async () => {
    getNotifications.mockResolvedValue({ notifications: [], total: 0 });
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useNotifications(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getNotifications).toHaveBeenCalledWith(20);
    expect(queryClient.getQueryData(['notifications', 'list', 20])).toEqual({
      notifications: [],
      total: 0,
    });
  });

  it('clamps the limit to NOTIFICATIONS_MAX in both the key and the request', async () => {
    getNotifications.mockResolvedValue({ notifications: [], total: 0 });
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useNotifications(500), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getNotifications).toHaveBeenCalledWith(NOTIFICATIONS_MAX);
    expect(queryClient.getQueryData(['notifications', 'list', 100])).toBeDefined();
  });

  it('does not fetch when disabled', () => {
    const { Wrapper } = createHarness();
    const { result } = renderHook(() => useNotifications(20, false), { wrapper: Wrapper });
    expect(getNotifications).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('notificationsListKey clamps too', () => {
    expect(notificationsListKey(250)).toEqual(['notifications', 'list', 100]);
    expect(notificationsListKey(40)).toEqual(['notifications', 'list', 40]);
  });
});

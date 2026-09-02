/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useMarkNotificationRead } from '../use-mark-notification-read';
import { notificationsListKey, NOTIFICATIONS_UNREAD_KEY } from '@/features/notifications/constants';
import type {
  Notification,
  NotificationsResponse,
} from '@/features/notifications/types/notification';

const markAsRead = vi.hoisted(() => vi.fn());

vi.mock('@/features/notifications/services/notifications', () => ({ markAsRead }));

function makeNotification(id: string): Notification {
  return {
    id,
    user_id: 'user-1',
    type: 'new_message',
    title: 'New message',
    body: null,
    data: null,
    link: null,
    is_read: false,
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

// Two list entries with different limits (the bell panel's 20 and a paged 40) plus the unread count —
// the hook must patch and restore every one of them, not just a single literal key.
function seed(queryClient: QueryClient) {
  const twenty: NotificationsResponse = {
    notifications: [makeNotification('a'), makeNotification('b')],
    total: 2,
  };
  const forty: NotificationsResponse = {
    notifications: [makeNotification('a'), makeNotification('b'), makeNotification('c')],
    total: 3,
  };
  queryClient.setQueryData(notificationsListKey(20), twenty);
  queryClient.setQueryData(notificationsListKey(40), forty);
  queryClient.setQueryData(NOTIFICATIONS_UNREAD_KEY, { count: 3 });
}

function readFlags(queryClient: QueryClient, limit: number) {
  const entry = queryClient.getQueryData<NotificationsResponse>(notificationsListKey(limit));
  return entry?.notifications.map((n) => n.is_read);
}

function createHarness() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, Wrapper };
}

beforeEach(() => {
  cleanup();
  markAsRead.mockReset();
});

describe('useMarkNotificationRead', () => {
  it('optimistically marks the one notification read in every list entry and decrements the count', async () => {
    markAsRead.mockReturnValue(new Promise(() => {}));
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: Wrapper });

    act(() => result.current.mutate('a'));

    await waitFor(() => expect(readFlags(queryClient, 20)).toEqual([true, false]));
    expect(readFlags(queryClient, 40)).toEqual([true, false, false]);
    expect(queryClient.getQueryData(NOTIFICATIONS_UNREAD_KEY)).toEqual({ count: 2 });
    expect(markAsRead).toHaveBeenCalledWith('a');
  });

  it('never drives the unread count below zero', async () => {
    markAsRead.mockReturnValue(new Promise(() => {}));
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    queryClient.setQueryData(NOTIFICATIONS_UNREAD_KEY, { count: 0 });
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: Wrapper });

    act(() => result.current.mutate('a'));

    await waitFor(() => expect(readFlags(queryClient, 20)).toEqual([true, false]));
    expect(queryClient.getQueryData(NOTIFICATIONS_UNREAD_KEY)).toEqual({ count: 0 });
  });

  it('restores every list entry and the count when the request fails', async () => {
    markAsRead.mockRejectedValue(new Error('boom'));
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: Wrapper });

    act(() => result.current.mutate('a'));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(readFlags(queryClient, 20)).toEqual([false, false]);
    expect(readFlags(queryClient, 40)).toEqual([false, false, false]);
    expect(queryClient.getQueryData(NOTIFICATIONS_UNREAD_KEY)).toEqual({ count: 3 });
  });

  it('invalidates the ["notifications"] prefix when settled', async () => {
    markAsRead.mockResolvedValue({ success: true });
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: Wrapper });

    act(() => result.current.mutate('b'));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
  });
});

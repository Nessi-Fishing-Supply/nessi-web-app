/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type {
  Notification,
  NotificationsResponse,
} from '@/features/notifications/types/notification';
import {
  NOTIFICATIONS_MAX,
  NOTIFICATIONS_PAGE_SIZE,
  notificationsListKey,
} from '@/features/notifications/constants';
import NotificationsPage from '../notifications-page';

const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: false,
}));

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({
  pathname: '/dashboard/notifications',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

// Services mocked, hooks real — the optimistic cache writes are what we assert on
const getNotifications = vi.hoisted(() => vi.fn());
const markAllAsRead = vi.hoisted(() => vi.fn());
const markAsRead = vi.hoisted(() => vi.fn());
const getUnreadCount = vi.hoisted(() => vi.fn());

vi.mock('@/features/notifications/services/notifications', () => ({
  getNotifications,
  markAllAsRead,
  markAsRead,
  getUnreadCount,
}));

function makeNotification(i: number, overrides: Partial<Notification> = {}): Notification {
  return {
    id: `n-${i}`,
    user_id: 'user-1',
    type: 'new_message',
    title: `Notification ${i}`,
    body: 'Body text',
    data: null,
    link: null,
    is_read: false,
    created_at: new Date(Date.now() - i * 60_000).toISOString(),
    ...overrides,
  };
}

function makeResponse(count: number, total: number): NotificationsResponse {
  return {
    notifications: Array.from({ length: count }, (_, i) => makeNotification(i + 1)),
    total,
  };
}

// A row's accessible name is composed from its own content by the shared NotificationRow, which
// opens it with "<type> notification, read." / "unread.". Matching on that phrase rather than on a
// title keeps the query about what a screen reader hears.
const ROW = { name: /notification, (read|unread)\./i };
const READ_ROW = { name: /notification, read\./i };

let queryClient: QueryClient;

function renderPage() {
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return render(<NotificationsPage />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  getNotifications.mockImplementation((limit: number) =>
    Promise.resolve(makeResponse(Math.min(limit, 5), 5)),
  );
  markAllAsRead.mockResolvedValue({ success: true });
  markAsRead.mockResolvedValue({ success: true });
  getUnreadCount.mockResolvedValue({ count: 0 });
});

describe('NotificationsPage — list', () => {
  it('renders one h1, the first page of rows and no main landmark', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Notifications' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(5));
    expect(getNotifications.mock.calls[0]?.[0]).toBe(NOTIFICATIONS_PAGE_SIZE);
    expect(document.querySelector('main')).toBeNull();
  });

  it('announces loading before the first page arrives', () => {
    getNotifications.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading your notifications');
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the empty state and no Mark All as Read when there is nothing', async () => {
    getNotifications.mockResolvedValue({ notifications: [], total: 0 });
    renderPage();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'All Caught Up' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('New activity on your listings, offers and orders will show up here.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark All as Read' })).not.toBeInTheDocument();
  });

  it('shows an error banner whose Try Again refetches', async () => {
    getNotifications.mockRejectedValueOnce(new Error('boom'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t load your notifications/i);
    getNotifications.mockResolvedValue(makeResponse(2, 2));
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(2));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('NotificationsPage — mark all as read', () => {
  it('marks every row read in the list cache before the request resolves', async () => {
    markAllAsRead.mockReturnValue(new Promise(() => {}));
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(5));

    fireEvent.click(screen.getByRole('button', { name: 'Mark All as Read' }));

    await waitFor(() => {
      const entry = queryClient.getQueryData<NotificationsResponse>(
        notificationsListKey(NOTIFICATIONS_PAGE_SIZE),
      );
      expect(entry?.notifications.every((n) => n.is_read)).toBe(true);
    });
    expect(screen.getAllByRole('button', READ_ROW)).toHaveLength(5);
    expect(markAllAsRead).toHaveBeenCalledTimes(1);
  });

  it('hides Mark All as Read when every row is already read', async () => {
    getNotifications.mockResolvedValue({
      notifications: [makeNotification(1, { is_read: true })],
      total: 1,
    });
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Mark All as Read' })).not.toBeInTheDocument();
  });
});

describe('NotificationsPage — load more', () => {
  const LARGE_TOTAL = 150;

  beforeEach(() => {
    getNotifications.mockImplementation((limit: number) =>
      Promise.resolve(makeResponse(Math.min(limit, LARGE_TOTAL), LARGE_TOTAL)),
    );
  });

  it('requests the next page size, appends the rows and fills the larger cache entry', async () => {
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(20));

    fireEvent.click(screen.getByRole('button', { name: 'Load More' }));

    await waitFor(() => expect(getNotifications.mock.lastCall?.[0]).toBe(40));
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(40));
    expect(queryClient.getQueryData(notificationsListKey(40))).toBeDefined();
  });

  it('keeps the current rows on screen while the next page loads', async () => {
    let resolveNext!: (value: NotificationsResponse) => void;
    getNotifications.mockResolvedValueOnce(makeResponse(20, LARGE_TOTAL)).mockReturnValueOnce(
      new Promise<NotificationsResponse>((resolve) => {
        resolveNext = resolve;
      }),
    );
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(20));

    fireEvent.click(screen.getByRole('button', { name: 'Load More' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Load More' })).toHaveAttribute(
        'aria-busy',
        'true',
      ),
    );
    expect(screen.getAllByRole('button', ROW)).toHaveLength(20);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    resolveNext(makeResponse(40, LARGE_TOTAL));
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(40));
  });

  it('hides Load More when every notification is already shown', async () => {
    getNotifications.mockResolvedValue(makeResponse(5, 5));
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(5));
    expect(screen.queryByRole('button', { name: 'Load More' })).not.toBeInTheDocument();
    expect(screen.queryByText(/showing your latest/i)).not.toBeInTheDocument();
  });

  it('stops at 100 rows and states the cap instead of the button', async () => {
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(20));

    for (const next of [40, 60, 80, 100]) {
      fireEvent.click(await screen.findByRole('button', { name: 'Load More' }));
      await waitFor(() => expect(getNotifications.mock.lastCall?.[0]).toBe(next));
      await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(next));
    }

    expect(screen.queryByRole('button', { name: 'Load More' })).not.toBeInTheDocument();
    expect(
      screen.getByText(`Showing your latest ${NOTIFICATIONS_MAX} notifications`),
    ).toBeInTheDocument();
    expect(getNotifications.mock.lastCall?.[0]).toBe(NOTIFICATIONS_MAX);
  });
});

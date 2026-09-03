/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type {
  Notification,
  NotificationsResponse,
} from '@/features/notifications/types/notification';
import { NOTIFICATIONS_PAGE_SIZE, notificationsListKey } from '@/features/notifications/constants';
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

const ROW = { name: /notification:/i };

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

  it('shows the empty state and no Mark all as read when there is nothing', async () => {
    getNotifications.mockResolvedValue({ notifications: [], total: 0 });
    renderPage();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'All caught up' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument();
  });

  it('shows an error banner whose Retry refetches', async () => {
    getNotifications.mockRejectedValueOnce(new Error('boom'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i);
    getNotifications.mockResolvedValue(makeResponse(2, 2));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(2));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('NotificationsPage — mark all as read', () => {
  it('marks every row read in the list cache before the request resolves', async () => {
    markAllAsRead.mockReturnValue(new Promise(() => {}));
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(5));

    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }));

    await waitFor(() => {
      const entry = queryClient.getQueryData<NotificationsResponse>(
        notificationsListKey(NOTIFICATIONS_PAGE_SIZE),
      );
      expect(entry?.notifications.every((n) => n.is_read)).toBe(true);
    });
    expect(screen.getAllByRole('button', { name: /\. Read$/ })).toHaveLength(5);
    expect(markAllAsRead).toHaveBeenCalledTimes(1);
  });

  it('hides Mark all as read when every row is already read', async () => {
    getNotifications.mockResolvedValue({
      notifications: [makeNotification(1, { is_read: true })],
      total: 1,
    });
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument();
  });
});

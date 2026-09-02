/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import NotificationBell from '../index';

const getUnreadCount = vi.hoisted(() => vi.fn());
vi.mock('@/features/notifications/services/notifications', () => ({ getUnreadCount }));

const subscribeToTable = vi.hoisted(() => vi.fn(() => () => {}));
vi.mock('@/libs/supabase/realtime', () => ({ subscribeToTable }));

let queryClient: QueryClient;

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  getUnreadCount.mockResolvedValue({ count: 3 });
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('NotificationBell', () => {
  // The bell reads no auth state of its own: it renders with no AuthProvider above it.
  it('renders the unread badge from the unread-count query', async () => {
    render(<NotificationBell />, { wrapper: Wrapper });

    expect(
      await screen.findByRole('button', { name: 'Notifications, 3 unread' }),
    ).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('does not open a realtime channel — SessionEffects owns the one subscription', async () => {
    render(<NotificationBell />, { wrapper: Wrapper });
    await screen.findByRole('button', { name: 'Notifications, 3 unread' });

    expect(subscribeToTable).not.toHaveBeenCalled();
  });
});

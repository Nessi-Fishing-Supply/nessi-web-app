/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import NotificationItem from '../index';
import type { Notification } from '@/features/notifications/types/notification';

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
}));

const markAsRead = vi.hoisted(() => vi.fn());
vi.mock('@/features/notifications/hooks/use-mark-notification-read', () => ({
  useMarkNotificationRead: () => ({ mutate: markAsRead }),
}));

function makeNotification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'n-1',
    user_id: 'u-1',
    type: 'offer_received',
    title: 'New offer',
    body: 'Kyle H. offered $120 on your reel',
    data: null,
    link: '/dashboard/messages/t-1',
    is_read: false,
    created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

beforeEach(() => {
  cleanup();
  nav.push.mockReset();
  markAsRead.mockReset();
});

describe('NotificationItem', () => {
  it('renders the notification through the shared row', () => {
    render(<NotificationItem notification={makeNotification()} />);
    expect(screen.getByText('New offer')).toBeInTheDocument();
    expect(screen.getByText('Kyle H. offered $120 on your reel')).toBeInTheDocument();
    expect(screen.getByText('2 hours ago')).toBeInTheDocument();
  });

  it('marks an unread notification read and follows its link on tap', () => {
    render(<NotificationItem notification={makeNotification()} />);
    fireEvent.click(screen.getByRole('button'));
    expect(markAsRead).toHaveBeenCalledWith('n-1');
    expect(nav.push).toHaveBeenCalledWith('/dashboard/messages/t-1');
  });

  it('does not re-mark a notification that is already read', () => {
    render(<NotificationItem notification={makeNotification({ is_read: true })} />);
    fireEvent.click(screen.getByRole('button'));
    expect(markAsRead).not.toHaveBeenCalled();
    expect(nav.push).toHaveBeenCalledTimes(1);
  });

  it('stays put when the notification has no link', () => {
    render(<NotificationItem notification={makeNotification({ link: null })} />);
    fireEvent.click(screen.getByRole('button'));
    expect(markAsRead).toHaveBeenCalledWith('n-1');
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('announces the notification type and read state', () => {
    render(<NotificationItem notification={makeNotification()} />);
    expect(screen.getByRole('button')).toHaveAccessibleName(/offer notification, unread/i);
  });
});

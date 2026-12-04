/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { Notification } from '@/features/notifications/types/notification';
import { headingOutline } from '@/test-utils/heading-order';
import HubActivity from '../index';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));
vi.mock('@/features/notifications/services/notifications', () => ({ markAsRead: vi.fn() }));

function renderActivity(props: Partial<React.ComponentProps<typeof HubActivity>> = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(
    <HubActivity
      notifications={[]}
      isLoading={false}
      isError={false}
      onRetry={vi.fn()}
      {...props}
    />,
    { wrapper: Wrapper },
  );
}

function notification(id: string): Notification {
  return {
    id,
    user_id: 'user-1',
    type: 'new_message',
    title: `Title ${id}`,
    body: 'Body',
    data: null,
    link: '/dashboard/messages',
    is_read: false,
    created_at: new Date().toISOString(),
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('HubActivity', () => {
  it('renders at most five rows and a "See all" link', () => {
    renderActivity({ notifications: ['1', '2', '3', '4', '5', '6'].map(notification) });
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/dashboard/notifications',
    );
  });

  it('renders the empty copy', () => {
    renderActivity();
    expect(screen.getByText('No activity yet')).toBeInTheDocument();
  });

  it('renders an error banner whose Try again calls onRetry', () => {
    const onRetry = vi.fn();
    renderActivity({ isError: true, onRetry });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('announces the load from one busy live region', () => {
    renderActivity({ isLoading: true });

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status).toHaveTextContent('Loading your activity');
  });

  it('renders no notification rows while loading', () => {
    renderActivity({ isLoading: true, notifications: ['1', '2'].map(notification) });

    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('titles its empty state beneath "Activity" (h3), not as a second section (h2)', () => {
    const { container } = renderActivity({ notifications: [] });
    expect(headingOutline(container)).toEqual([
      { level: 2, text: 'Activity' },
      { level: 3, text: 'No activity yet' },
    ]);
  });
});

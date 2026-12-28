/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import type { ThreadWithParticipants } from '@/features/messaging/types/thread';
import InboxPanel from '../index';

const ME = 'me';
const threadsState: {
  data: ThreadWithParticipants[] | undefined;
  isLoading: boolean;
  isError: boolean;
} = { data: undefined, isLoading: false, isError: false };
const refetch = vi.fn();

vi.mock('@/features/messaging/hooks/use-threads', () => ({
  useThreads: () => ({ ...threadsState, refetch }),
}));

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({ user: { id: ME } }),
}));

const participant = (id: string, first: string, role: string) => ({
  id: `p-${id}`,
  thread_id: 't',
  member_id: id,
  role,
  joined_at: '2026-01-01T00:00:00.000Z',
  last_read_at: null,
  unread_count: 0,
  is_blocked: false,
  context_type: 'member',
  context_id: id,
  member: {
    id,
    first_name: first,
    last_name: 'Nair',
    avatar_url: null,
    slug: first,
    last_seen_at: null,
  },
  shop: null,
});

const thread = (
  id: string,
  type: ThreadWithParticipants['type'],
  unread: number,
  preview: string,
): ThreadWithParticipants =>
  ({
    id,
    type,
    status: 'active',
    listing_id: type === 'direct' ? null : 'l-1',
    shop_id: null,
    created_by: ME,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    last_message_at: '2026-01-01T00:00:00.000Z',
    last_message_preview: preview,
    participants: [participant(ME, 'Dana', 'buyer'), participant(`other-${id}`, 'Priya', 'seller')],
    listing:
      type === 'direct'
        ? null
        : { id: 'l-1', title: 'Temple Fork Pro II', price_cents: 15000, image_url: null },
    my_unread_count: unread,
  }) as unknown as ThreadWithParticipants;

beforeEach(() => {
  cleanup();
  refetch.mockClear();
  threadsState.data = [
    thread('q', 'inquiry', 0, 'Is it still available?'),
    thread('o', 'offer', 2, 'Offer: $125.00'),
    thread('d', 'direct', 0, 'Good to meet you'),
  ];
  threadsState.isLoading = false;
  threadsState.isError = false;
});

describe('InboxPanel', () => {
  it('titles the inbox page with the one h1, and the column beside a conversation with an h2', () => {
    const { unmount } = render(<InboxPanel />);
    expect(screen.getByRole('heading', { level: 1, name: 'Messages' })).toBeInTheDocument();
    unmount();

    render(<InboxPanel activeThreadId="o" headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Messages' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('names the three kinds of conversation in the member’s words, on the tabs and on the rows', () => {
    render(<InboxPanel />);
    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs.join(' ')).toMatch(/Questions/);
    expect(tabs.join(' ')).toMatch(/Offers/);
    expect(tabs.join(' ')).toMatch(/People/);

    // The rows carry the same words; a person-to-person conversation needs no label at all.
    expect(screen.getByText('Question')).toBeInTheDocument();
    expect(screen.getByText('Offer')).toBeInTheDocument();
    expect(screen.queryByText(/inquiry/i)).toBeNull();
    expect(screen.queryByText(/^direct$/i)).toBeNull();
  });

  it('marks the open conversation as the current page', () => {
    render(<InboxPanel activeThreadId="o" headingLevel={2} />);
    const current = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveAttribute('href', '/dashboard/messages/o');
  });

  it('filters the list by the chosen tab', () => {
    render(<InboxPanel />);
    expect(screen.getAllByRole('link')).toHaveLength(3);
    fireEvent.click(screen.getByRole('tab', { name: /Offers/ }));
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/dashboard/messages/o');
  });

  it('says so, with a way on, when there are no conversations', () => {
    threadsState.data = [];
    render(<InboxPanel />);
    expect(screen.getByText('No Messages Yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse Gear' })).toHaveAttribute('href', '/search');
  });

  it('offers a retry when the list cannot be loaded', () => {
    threadsState.data = undefined;
    threadsState.isError = true;
    render(<InboxPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

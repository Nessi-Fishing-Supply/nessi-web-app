/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import MessageThread from '../index';
import type { MessageWithSender } from '../index';

const SENDER_ID = 'user-sender';
const RECEIVER_ID = 'user-receiver';

const makeSender = (id: string) => ({
  id,
  first_name: id === SENDER_ID ? 'Alice' : 'Bob',
  last_name: 'Smith',
  avatar_url: null,
});

const baseMessages: MessageWithSender[] = [
  {
    id: 'msg-1',
    thread_id: 'thread-1',
    sender_id: RECEIVER_ID,
    type: 'text',
    content: 'Hey, is this still available?',
    metadata: null,
    is_filtered: false,
    original_content: null,
    edited_at: null,
    created_at: '2025-06-01T10:00:00.000Z',
    sender: makeSender(RECEIVER_ID),
  },
  {
    id: 'msg-2',
    thread_id: 'thread-1',
    sender_id: SENDER_ID,
    type: 'text',
    content: 'Yes, still available!',
    metadata: null,
    is_filtered: false,
    original_content: null,
    edited_at: null,
    created_at: '2025-06-01T10:05:00.000Z',
    sender: makeSender(SENDER_ID),
  },
];

beforeEach(() => {
  cleanup();
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

const imageMessage: MessageWithSender = {
  id: 'msg-img',
  thread_id: 'thread-1',
  sender_id: RECEIVER_ID,
  type: 'image',
  content: null,
  metadata: {
    images: [
      { url: 'https://cdn.test/a.webp', width: 800, height: 600, alt: 'Rod butt' },
      { url: 'https://cdn.test/b.webp', width: 800, height: 600, alt: 'Rod tip' },
    ],
  },
  is_filtered: false,
  original_content: null,
  edited_at: null,
  created_at: '2025-06-01T12:00:00.000Z',
  sender: makeSender(RECEIVER_ID),
};

describe('MessageThread', () => {
  it('names the message log after who the conversation is with', () => {
    render(
      <MessageThread
        messages={baseMessages}
        currentUserId={SENDER_ID}
        label="Messages with Bob Smith"
      />,
    );
    expect(screen.getByRole('log', { name: 'Messages with Bob Smith' })).toBeInTheDocument();
  });

  it('still names the log when the caller gives no name', () => {
    render(<MessageThread messages={baseMessages} currentUserId={SENDER_ID} />);
    expect(screen.getByRole('log', { name: 'Messages' })).toBeInTheDocument();
  });

  it('renders message content for all messages', () => {
    render(<MessageThread messages={baseMessages} currentUserId={SENDER_ID} />);
    expect(screen.getByText('Hey, is this still available?')).toBeInTheDocument();
    expect(screen.getByText('Yes, still available!')).toBeInTheDocument();
  });

  it('applies sent class to messages from currentUserId', () => {
    const { container } = render(
      <MessageThread messages={baseMessages} currentUserId={SENDER_ID} />,
    );
    const rows = container.querySelectorAll('[class*="row"]');
    // msg-1 is from receiver → received; msg-2 is from sender → sent
    expect(rows[0].className).toMatch(/received/);
    expect(rows[1].className).toMatch(/sent/);
  });

  it('renders timestamps for each message', () => {
    render(<MessageThread messages={baseMessages} currentUserId={SENDER_ID} />);
    const timestamps = screen.getAllByRole('time');
    expect(timestamps).toHaveLength(2);
    expect(timestamps[0]).toHaveAttribute('dateTime', '2025-06-01T10:00:00.000Z');
    expect(timestamps[1]).toHaveAttribute('dateTime', '2025-06-01T10:05:00.000Z');
  });

  it('renders system messages centered with no bubble', () => {
    const messages: MessageWithSender[] = [
      {
        id: 'msg-sys',
        thread_id: 'thread-1',
        sender_id: SENDER_ID,
        type: 'system',
        content: 'Offer accepted',
        metadata: null,
        is_filtered: false,
        original_content: null,
        edited_at: null,
        created_at: '2025-06-01T11:00:00.000Z',
        sender: makeSender(SENDER_ID),
      },
    ];
    render(<MessageThread messages={messages} currentUserId={SENDER_ID} />);
    const systemEl = screen.getByText('Offer accepted');
    expect(systemEl).toBeInTheDocument();
    // System messages do not render inside a row bubble — no time element
    expect(screen.queryByRole('time')).not.toBeInTheDocument();
  });

  it('renders nudge messages as InlineBanner', () => {
    const messages: MessageWithSender[] = [
      {
        id: 'msg-nudge',
        thread_id: 'thread-1',
        sender_id: SENDER_ID,
        type: 'nudge',
        content: 'Keep your transactions on Nessi for buyer protection.',
        metadata: null,
        is_filtered: false,
        original_content: null,
        edited_at: null,
        created_at: '2025-06-01T11:30:00.000Z',
        sender: makeSender(SENDER_ID),
      },
    ];
    render(<MessageThread messages={messages} currentUserId={SENDER_ID} />);
    expect(
      screen.getByText('Keep your transactions on Nessi for buyer protection.'),
    ).toBeInTheDocument();
    // Nudge messages do not render a time element
    expect(screen.queryByRole('time')).not.toBeInTheDocument();
  });

  it('renders a date separator between messages on different days', () => {
    const messages: MessageWithSender[] = [
      {
        id: 'msg-day1',
        thread_id: 'thread-1',
        sender_id: RECEIVER_ID,
        type: 'text',
        content: 'First day message',
        metadata: null,
        is_filtered: false,
        original_content: null,
        edited_at: null,
        created_at: '2025-06-01T10:00:00.000Z',
        sender: makeSender(RECEIVER_ID),
      },
      {
        id: 'msg-day2',
        thread_id: 'thread-1',
        sender_id: SENDER_ID,
        type: 'text',
        content: 'Second day message',
        metadata: null,
        is_filtered: false,
        original_content: null,
        edited_at: null,
        created_at: '2025-06-02T09:00:00.000Z',
        sender: makeSender(SENDER_ID),
      },
    ];
    const { container } = render(<MessageThread messages={messages} currentUserId={SENDER_ID} />);
    // Two separators: one for each day
    const separators = container.querySelectorAll('[role="separator"]');
    expect(separators).toHaveLength(2);
  });

  it('opens the photo viewer on the image that was tapped', async () => {
    render(<MessageThread messages={[imageMessage]} currentUserId={SENDER_ID} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'View image 2 of 2' }));

    // The viewer's code loads on demand.
    expect(await screen.findByRole('dialog', { name: 'Image Viewer' })).toBeInTheDocument();
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
  });

  // MessageThread used to force a remount with a `key` because the viewer kept the index from the
  // previous open. The viewer resets itself now, and this guards the removal of that workaround.
  it('reopens the viewer on a different image without a remount key', () => {
    render(<MessageThread messages={[imageMessage]} currentUserId={SENDER_ID} />);

    fireEvent.click(screen.getByRole('button', { name: 'View image 2 of 2' }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close Photo Viewer' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'View image 1 of 2' }));
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
  });

  it('does not render a date separator between messages on the same day', () => {
    const { container } = render(
      <MessageThread messages={baseMessages} currentUserId={SENDER_ID} />,
    );
    // Both messages are on the same day so only one separator (the first)
    const separators = container.querySelectorAll('[role="separator"]');
    expect(separators).toHaveLength(1);
  });
});

describe('MessageThread — runs', () => {
  const at = (id: string, sender: string, time: string, content: string): MessageWithSender => ({
    ...baseMessages[0],
    id,
    sender_id: sender,
    content,
    created_at: time,
    sender: makeSender(sender),
  });

  it('shows one time per run of messages from one person, under the last of them', () => {
    const { container } = render(
      <MessageThread
        currentUserId={SENDER_ID}
        messages={[
          at('a', RECEIVER_ID, '2025-06-01T10:00:00.000Z', 'One'),
          at('b', RECEIVER_ID, '2025-06-01T10:01:00.000Z', 'Two'),
          at('c', RECEIVER_ID, '2025-06-01T10:02:00.000Z', 'Three'),
          at('d', SENDER_ID, '2025-06-01T10:03:00.000Z', 'Mine'),
        ]}
      />,
    );
    // Two runs (three from Bob, one from Alice): two times, and Bob's avatar once.
    expect(container.querySelectorAll('time')).toHaveLength(2);
    const times = Array.from(container.querySelectorAll('time')).map((t) =>
      t.getAttribute('datetime'),
    );
    expect(times).toEqual(['2025-06-01T10:02:00.000Z', '2025-06-01T10:03:00.000Z']);
  });

  it('starts a new run after a long pause, even from the same person', () => {
    const { container } = render(
      <MessageThread
        currentUserId={SENDER_ID}
        messages={[
          at('a', RECEIVER_ID, '2025-06-01T10:00:00.000Z', 'One'),
          at('b', RECEIVER_ID, '2025-06-01T10:30:00.000Z', 'Much later'),
        ]}
      />,
    );
    expect(container.querySelectorAll('time')).toHaveLength(2);
  });
});

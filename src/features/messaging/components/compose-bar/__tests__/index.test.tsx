/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
const send = vi.hoisted(() => ({
  fail: null as string | null,
  calls: [] as string[],
}));
vi.mock('@/features/messaging/hooks/use-send-message', () => ({
  useSendMessage: (opts: { onSuccess?: () => void; onError?: (e: Error) => void }) => ({
    mutate: (content: string) => {
      send.calls.push(content);
      if (send.fail) opts.onError?.(new Error(send.fail));
      else opts.onSuccess?.();
    },
    isPending: false,
  }),
}));
vi.mock('@/features/messaging/hooks/use-send-images', () => ({
  useSendImages: () => ({ mutate: vi.fn(), isPending: false }),
}));

import ComposeBar from '../index';

async function flushFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });
}

const trigger = () => screen.getByRole('button', { name: 'Open Action Menu' });

beforeEach(() => {
  cleanup();
  send.fail = null;
  send.calls = [];
});

describe('ComposeBar "+" menu (A-S7)', () => {
  const renderBar = (onMakeOffer = vi.fn()) =>
    render(
      <ComposeBar
        threadId="t1"
        threadType="inquiry"
        currentUserRole="buyer"
        onMakeOffer={onMakeOffer}
      />,
    );

  it('focuses the first item on open and moves with the arrow keys', async () => {
    renderBar();
    trigger().focus();
    fireEvent.click(trigger());
    await flushFrame();
    expect(screen.getByRole('menuitem', { name: 'Make an Offer' })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Send a Photo' })).toHaveFocus();
  });

  it('Tab closes the menu and moves to the message box, not <body>', async () => {
    renderBar();
    fireEvent.click(trigger());
    await flushFrame();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Type a message' })).toHaveFocus();
  });

  it('Escape closes it and returns focus to the "+" button', async () => {
    renderBar();
    fireEvent.click(trigger());
    await flushFrame();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it('Make an Offer hands focus to the trigger before opening the offer sheet', async () => {
    const onMakeOffer = vi.fn(() => expect(trigger()).toHaveFocus());
    renderBar(onMakeOffer);
    fireEvent.click(trigger());
    await flushFrame();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Make an Offer' }));
    expect(onMakeOffer).toHaveBeenCalledTimes(1);
  });
});

describe('ComposeBar when sending is not possible', () => {
  const box = () => screen.getByRole('textbox', { name: 'Type a message' }) as HTMLTextAreaElement;

  it('a failed send shows the reason beside the composer and keeps the draft', () => {
    send.fail = "You can't send messages in this conversation.";
    render(<ComposeBar threadId="t1" />);
    fireEvent.change(box(), { target: { value: 'Is this still available?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
    expect(send.calls).toEqual(['Is this still available?']);
    expect(screen.getByRole('alert')).toHaveTextContent(
      "You can't send messages in this conversation.",
    );
    expect(box().value).toBe('Is this still available?');
  });

  it('the reason clears once the member edits the draft, and a successful send empties it', () => {
    send.fail = 'Network error';
    render(<ComposeBar threadId="t1" />);
    fireEvent.change(box(), { target: { value: 'Hi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Network error');
    send.fail = null;
    fireEvent.change(box(), { target: { value: 'Hi there' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));
    expect(box().value).toBe('');
  });

  it('a disabled reason disables the box and says why', () => {
    render(
      <ComposeBar
        threadId="t1"
        disabled
        disabledReason="You can't send messages in this conversation."
      />,
    );
    expect(box()).toBeDisabled();
    expect(screen.getByText("You can't send messages in this conversation.")).toBeInTheDocument();
    expect(box()).toHaveAccessibleDescription("You can't send messages in this conversation.");
  });
});

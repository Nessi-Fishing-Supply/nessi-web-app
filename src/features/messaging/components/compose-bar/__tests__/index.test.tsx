/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/features/messaging/hooks/use-send-message', () => ({
  useSendMessage: () => ({ mutate: vi.fn(), isPending: false }),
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

const trigger = () => screen.getByRole('button', { name: 'Open action menu' });

beforeEach(() => cleanup());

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
    expect(screen.getByRole('menuitem', { name: 'Make an offer' })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'Send a photo' })).toHaveFocus();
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

  it('Make an offer hands focus to the trigger before opening the offer sheet', async () => {
    const onMakeOffer = vi.fn(() => expect(trigger()).toHaveFocus());
    renderBar(onMakeOffer);
    fireEvent.click(trigger());
    await flushFrame();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Make an offer' }));
    expect(onMakeOffer).toHaveBeenCalledTimes(1);
  });
});

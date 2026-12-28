/// <reference types="@testing-library/jest-dom" />
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useMenu } from '../use-menu';

/** A portaled menu, like the composer's: the items live at the end of the document. */
function Harness({ disabledItem = false }: { disabledItem?: boolean }) {
  const [open, setOpen] = useState(false);
  const { triggerRef, menuRef, onTriggerKeyDown, onMenuKeyDown } = useMenu({
    isOpen: open,
    onOpenChange: setOpen,
  });
  return (
    <div>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKeyDown}
      >
        Actions
      </button>
      <textarea aria-label="Message" />
      {open &&
        createPortal(
          <div ref={menuRef} role="menu" aria-label="Actions" onKeyDown={onMenuKeyDown}>
            <button type="button" role="menuitem">
              Make an Offer
            </button>
            <button type="button" role="menuitem" disabled={disabledItem}>
              Report
            </button>
            <button type="button" role="menuitem">
              Send a Photo
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}

async function flushFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });
}

const item = (name: string) => screen.getByRole('menuitem', { name });
const trigger = () => screen.getByRole('button', { name: 'Actions' });
const key = (k: string, init: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(document.activeElement!, { key: k, ...init });

beforeEach(() => cleanup());

describe('useMenu', () => {
  it('moves focus to the first item when it opens', async () => {
    render(<Harness />);
    trigger().focus();
    fireEvent.click(trigger());
    await flushFrame();
    expect(item('Make an Offer')).toHaveFocus();
  });

  it('opens on ArrowUp with focus on the last item', async () => {
    render(<Harness />);
    trigger().focus();
    key('ArrowUp');
    await flushFrame();
    expect(item('Send a Photo')).toHaveFocus();
  });

  it('moves with the arrow keys, wraps, and skips disabled items', async () => {
    render(<Harness disabledItem />);
    trigger().focus();
    key('ArrowDown');
    await flushFrame();
    expect(item('Make an Offer')).toHaveFocus();
    key('ArrowDown');
    expect(item('Send a Photo')).toHaveFocus();
    key('ArrowDown');
    expect(item('Make an Offer')).toHaveFocus();
    key('ArrowUp');
    expect(item('Send a Photo')).toHaveFocus();
  });

  it('jumps with Home and End and finds items by typing', async () => {
    render(<Harness />);
    fireEvent.click(trigger());
    await flushFrame();
    key('End');
    expect(item('Send a Photo')).toHaveFocus();
    key('Home');
    expect(item('Make an Offer')).toHaveFocus();
    key('r');
    expect(item('Report')).toHaveFocus();
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    render(<Harness />);
    fireEvent.click(trigger());
    await flushFrame();
    key('Escape');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it('closes on Tab and moves on from the trigger, never to <body>', async () => {
    render(<Harness />);
    fireEvent.click(trigger());
    await flushFrame();
    key('Tab');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveFocus();
  });

  it('closes on Shift+Tab with focus back on the trigger', async () => {
    render(<Harness />);
    fireEvent.click(trigger());
    await flushFrame();
    key('Tab', { shiftKey: true });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it('takes its items out of the Tab order', async () => {
    render(<Harness />);
    fireEvent.click(trigger());
    await flushFrame();
    screen.getAllByRole('menuitem').forEach((el) => expect(el).toHaveAttribute('tabindex', '-1'));
  });

  it('closes on a press outside', async () => {
    render(<Harness />);
    fireEvent.click(trigger());
    await flushFrame();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Modal from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.documentElement.style.overflowY = '';
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

function renderModal(isOpen: boolean, extra: { returnFocusTo?: HTMLElement | null } = {}) {
  return render(
    <Modal isOpen={isOpen} onClose={vi.fn()} ariaLabel="Confirm" {...extra}>
      <p>Body</p>
    </Modal>,
  );
}

describe('Modal', () => {
  it('renders a modal dialog named by ariaLabel', () => {
    renderModal(true);
    const dialog = screen.getByRole('dialog', { name: 'Confirm' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Body')).toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    renderModal(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('calls onClose from the close button and on Escape', () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} ariaLabel="Confirm">
        <p>Body</p>
      </Modal>,
    );
    fireEvent.click(screen.getByRole('button', { name: /close dialog/i }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('locks page scroll while open and restores it to an empty string on close', () => {
    const { rerender } = renderModal(true);
    expect(document.documentElement.style.overflowY).toBe('hidden');
    rerender(
      <Modal isOpen={false} onClose={vi.fn()} ariaLabel="Confirm">
        <p>Body</p>
      </Modal>,
    );
    expect(document.documentElement.style.overflowY).toBe('');
  });

  it('restores page scroll when unmounted while open', () => {
    const { unmount } = renderModal(true);
    expect(document.documentElement.style.overflowY).toBe('hidden');
    unmount();
    expect(document.documentElement.style.overflowY).toBe('');
  });

  it('focuses returnFocusTo when it closes', () => {
    const target = document.createElement('button');
    document.body.appendChild(target);
    const { rerender } = renderModal(true, { returnFocusTo: target });
    rerender(
      <Modal isOpen={false} onClose={vi.fn()} ariaLabel="Confirm" returnFocusTo={target}>
        <p>Body</p>
      </Modal>,
    );
    expect(target).toHaveFocus();
    target.remove();
  });

  it('still focuses returnFocusTo when the prop is cleared in the same commit that closes it', () => {
    // The auth-modal store's close() nulls `modal` and `returnFocusTo` in one set(), so the
    // closing render passes returnFocusTo={null}. The snapshot taken while open must win.
    const target = document.createElement('button');
    document.body.appendChild(target);
    const distraction = document.createElement('button');
    document.body.appendChild(distraction);
    distraction.focus();

    const { rerender } = renderModal(true, { returnFocusTo: target });
    rerender(
      <Modal isOpen={false} onClose={vi.fn()} ariaLabel="Confirm" returnFocusTo={null}>
        <p>Body</p>
      </Modal>,
    );

    expect(target).toHaveFocus();
    target.remove();
    distraction.remove();
  });

  it('falls back to the element that was focused when it opened', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const { rerender } = renderModal(true);
    rerender(
      <Modal isOpen={false} onClose={vi.fn()} ariaLabel="Confirm">
        <p>Body</p>
      </Modal>,
    );
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('does not steal focus when mounted closed with a returnFocusTo', () => {
    const target = document.createElement('button');
    document.body.appendChild(target);
    renderModal(false, { returnFocusTo: target });
    expect(target).not.toHaveFocus();
    target.remove();
  });

  it('closes on an outside mousedown by default', () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} ariaLabel="Confirm">
        <p>Body</p>
      </Modal>,
    );
    fireEvent.mouseDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  describe('title slot', () => {
    it('renders the title as a heading and names the dialog with it', () => {
      render(
        <Modal isOpen onClose={vi.fn()} title="Delete Listing">
          <p>Body</p>
        </Modal>,
      );
      expect(screen.getByRole('heading', { name: 'Delete Listing', level: 2 })).toBeInTheDocument();
      expect(screen.getByRole('dialog', { name: 'Delete Listing' })).toBeInTheDocument();
    });

    it('lets an explicit ariaLabelledBy win over the title slot', () => {
      render(
        <Modal isOpen onClose={vi.fn()} ariaLabelledBy="own-heading" title="Ignored name">
          <h2 id="own-heading">Caller heading</h2>
        </Modal>,
      );
      expect(screen.getByRole('dialog', { name: 'Caller heading' })).toBeInTheDocument();
    });

    it('renders no heading of its own when no title is given', () => {
      renderModal(true);
      expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    });
  });

  describe('role', () => {
    it('can be an alertdialog for a decision that interrupts the user', () => {
      render(
        <Modal isOpen onClose={vi.fn()} role="alertdialog" title="Delete this listing?">
          <p>This cannot be undone.</p>
        </Modal>,
      );
      const dialog = screen.getByRole('alertdialog', { name: 'Delete this listing?' });
      expect(dialog).toHaveAttribute('aria-modal', 'true');
    });
  });

  describe('dismissOnScrim', () => {
    it('ignores an outside mousedown when false', () => {
      const onClose = vi.fn();
      render(
        <Modal isOpen onClose={onClose} role="alertdialog" title="Confirm" dismissOnScrim={false}>
          <p>Body</p>
        </Modal>,
      );
      fireEvent.mouseDown(document.body);
      expect(onClose).not.toHaveBeenCalled();
    });

    it('still closes on Escape and from the close button when false', () => {
      const onClose = vi.fn();
      render(
        <Modal isOpen onClose={onClose} title="Confirm" dismissOnScrim={false}>
          <p>Body</p>
        </Modal>,
      );
      fireEvent.keyDown(document, { key: 'Escape' });
      fireEvent.click(screen.getByRole('button', { name: /close dialog/i }));
      expect(onClose).toHaveBeenCalledTimes(2);
    });
  });

  it('traps Tab inside the dialog', () => {
    render(
      <Modal isOpen onClose={vi.fn()} title="Confirm">
        <button type="button">Last action</button>
      </Modal>,
    );
    const closeButton = screen.getByRole('button', { name: /close dialog/i });
    const last = screen.getByRole('button', { name: 'Last action' });

    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeButton).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
  });
});

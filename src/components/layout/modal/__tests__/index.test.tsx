/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Modal from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.body.style.overflow = '';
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

  it('locks body scroll while open and restores it to an empty string on close', () => {
    const { rerender } = renderModal(true);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(
      <Modal isOpen={false} onClose={vi.fn()} ariaLabel="Confirm">
        <p>Body</p>
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('restores body scroll when unmounted while open', () => {
    const { unmount } = renderModal(true);
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('');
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
});

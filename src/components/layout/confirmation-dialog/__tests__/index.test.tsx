/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import ConfirmationDialog from '../index';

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

type Overrides = Partial<ComponentProps<typeof ConfirmationDialog>>;

function renderDialog(overrides: Overrides = {}) {
  const props = {
    isOpen: true,
    onClose: vi.fn(),
    onConfirm: vi.fn(),
    title: 'Decline offer',
    message: 'This cannot be undone.',
    confirmLabel: 'Decline',
    ...overrides,
  };
  return { ...render(<ConfirmationDialog {...props} />), props };
}

describe('ConfirmationDialog', () => {
  it('renders one alertdialog named by its title, and no nested dialog inside it', () => {
    renderDialog();

    const dialog = screen.getByRole('alertdialog', { name: 'Decline offer' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    // The old markup nested an alertdialog inside Modal's role="dialog" container.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument();
  });

  it('renders the title once, as the dialog heading', () => {
    renderDialog();
    expect(screen.getByRole('heading', { name: 'Decline offer', level: 2 })).toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    renderDialog({ isOpen: false });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('does not dismiss on a background click', () => {
    const { props } = renderDialog();
    fireEvent.mouseDown(document.body);
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('still closes on Escape', () => {
    const { props } = renderDialog();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('closes from the cancel button and from the close button', () => {
    const { props } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: /close dialog/i }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it('confirms from the confirm button without closing itself', () => {
    const { props } = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('uses a custom cancel label when one is given', () => {
    renderDialog({ cancelLabel: 'Keep it' });
    expect(screen.getByRole('button', { name: 'Keep it' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('moves focus to the cancel button, the least destructive action', async () => {
    renderDialog();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus());
  });

  it('offers the destructive variant with the same accessible controls', () => {
    const { props } = renderDialog({ variant: 'destructive', confirmLabel: 'Delete Listing' });
    const confirm = screen.getByRole('button', { name: 'Delete Listing' });
    fireEvent.click(confirm);
    expect(props.onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('traps Tab inside the dialog', () => {
    renderDialog();
    const closeButton = screen.getByRole('button', { name: /close dialog/i });
    const confirm = screen.getByRole('button', { name: 'Decline' });

    confirm.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeButton).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(confirm).toHaveFocus();
  });
});

/// <reference types="@testing-library/jest-dom" />
import { useRef, useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import BottomSheet from '../index';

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

describe('BottomSheet', () => {
  it('renders the title when open', () => {
    render(
      <BottomSheet title="Filter Results" isOpen onClose={vi.fn()}>
        <p>Content</p>
      </BottomSheet>,
    );
    expect(screen.getByRole('dialog', { name: /filter results/i })).toBeInTheDocument();
  });

  it('calls onClose on a mousedown outside the sheet', () => {
    const onClose = vi.fn();
    render(
      <BottomSheet title="Test" isOpen onClose={onClose}>
        <p>Content</p>
      </BottomSheet>,
    );
    // The scrim is the direct parent of the dialog
    const dialog = screen.getByRole('dialog');
    const scrim = dialog.parentElement!;
    fireEvent.mouseDown(scrim);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not close on a mousedown inside the sheet', () => {
    const onClose = vi.fn();
    render(
      <BottomSheet title="Test" isOpen onClose={onClose}>
        <p>Content</p>
      </BottomSheet>,
    );
    fireEvent.mouseDown(screen.getByText('Content'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('calls onClose when Escape key is pressed', () => {
    const onClose = vi.fn();
    render(
      <BottomSheet title="Test" isOpen onClose={onClose}>
        <p>Content</p>
      </BottomSheet>,
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('locks page scroll while open and restores it on close', () => {
    const { rerender } = render(
      <BottomSheet title="Test" isOpen onClose={vi.fn()}>
        <p>Content</p>
      </BottomSheet>,
    );
    expect(document.documentElement.style.overflowY).toBe('hidden');

    rerender(
      <BottomSheet title="Test" isOpen={false} onClose={vi.fn()}>
        <p>Content</p>
      </BottomSheet>,
    );
    expect(document.documentElement.style.overflowY).toBe('');
  });

  it('traps Tab inside the sheet', () => {
    render(
      <BottomSheet title="Test" isOpen onClose={vi.fn()}>
        <button type="button">Inside</button>
      </BottomSheet>,
    );
    const close = screen.getByRole('button', { name: 'Close' });
    const inside = screen.getByRole('button', { name: 'Inside' });

    inside.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(close).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(inside).toHaveFocus();
  });

  it('restores focus to the opener when it closes', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open sheet
          </button>
          <BottomSheet title="Test" isOpen={open} onClose={() => setOpen(false)}>
            <p>Content</p>
          </BottomSheet>
        </>
      );
    }
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open sheet' });
    opener.focus();
    fireEvent.click(opener);
    await waitFor(() => expect(screen.getByRole('dialog')).toHaveFocus());

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('renders the CTA button and fires its handler when clicked', () => {
    const onCtaClick = vi.fn();
    render(
      <BottomSheet
        title="Confirm"
        isOpen
        onClose={vi.fn()}
        cta={{ label: 'Apply Filters', onClick: onCtaClick }}
      >
        <p>Content</p>
      </BottomSheet>,
    );
    const ctaButton = screen.getByRole('button', { name: /apply filters/i });
    expect(ctaButton).toBeInTheDocument();
    fireEvent.click(ctaButton);
    expect(onCtaClick).toHaveBeenCalledTimes(1);
  });

  // The CTA used to be a hand-rolled copy of Button's primary variant, and it had drifted to a
  // 10px radius after the shared button became a pill. It composes the primitive now, so it also
  // inherits the primitive's accessibility contract — aria-busy, which the hand-roll never had.
  it('builds its CTA from the shared Button, so it carries that button contract', () => {
    render(
      <BottomSheet
        title="Confirm"
        isOpen
        onClose={vi.fn()}
        cta={{ label: 'Done', onClick: vi.fn() }}
      >
        <p>Content</p>
      </BottomSheet>,
    );
    const ctaButton = screen.getByRole('button', { name: 'Done' });
    expect(ctaButton).toHaveAttribute('type', 'button');
    expect(ctaButton).toHaveAttribute('aria-busy', 'false');
  });

  it('renders no CTA when none is given', () => {
    render(
      <BottomSheet title="Test" isOpen onClose={vi.fn()}>
        <p>Content</p>
      </BottomSheet>,
    );
    // Only the close button
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('renders a named Close button that calls onClose', () => {
    const onClose = vi.fn();
    render(
      <BottomSheet title="Test" isOpen onClose={onClose}>
        <p>Content</p>
      </BottomSheet>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('marks the closed sheet inert and removes its controls from the accessibility tree', () => {
    render(
      <BottomSheet title="Test" isOpen={false} onClose={vi.fn()}>
        <button type="button">Inside</button>
      </BottomSheet>,
    );
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog).toHaveAttribute('inert');
    expect(screen.queryByRole('button', { name: 'Inside' })).not.toBeInTheDocument();
  });

  it('keeps children mounted while closed so consumer form state survives', () => {
    render(
      <BottomSheet title="Test" isOpen={false} onClose={vi.fn()}>
        <input defaultValue="draft" aria-label="Note" />
      </BottomSheet>,
    );
    expect(document.querySelector('input')).toHaveValue('draft');
  });

  it('is not inert while open', () => {
    render(
      <BottomSheet title="Test" isOpen onClose={vi.fn()}>
        <p>Content</p>
      </BottomSheet>,
    );
    expect(screen.getByRole('dialog')).not.toHaveAttribute('inert');
  });

  it('focuses initialFocusRef on open instead of the container', async () => {
    function Harness() {
      const firstRef = useRef<HTMLButtonElement>(null);
      return (
        <BottomSheet title="Sign In" isOpen onClose={() => {}} initialFocusRef={firstRef}>
          <button type="button" ref={firstRef}>
            First action
          </button>
        </BottomSheet>
      );
    }
    render(<Harness />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'First action' })).toHaveFocus());
  });

  // Regression: this sheet stays mounted while closed, so before it was gated on useIsMounted the
  // client portalled into #modal-root on its very first render while the server had emitted nothing
  // there — React reported a hydration mismatch and regenerated the whole tree under AppShell.
  // The invariant that keeps hydration sound is that the SERVER renders nothing at all.
  it('renders nothing on the server, so the first client render matches it', () => {
    const closed = renderToString(
      <BottomSheet title="Sign In to Continue" isOpen={false} onClose={() => {}}>
        <button type="button">Continue</button>
      </BottomSheet>,
    );
    expect(closed).toBe('');

    // ...and the same holds for an open sheet: portals never belong in server output.
    const open = renderToString(
      <BottomSheet title="Sign In to Continue" isOpen onClose={() => {}}>
        <button type="button">Continue</button>
      </BottomSheet>,
    );
    expect(open).toBe('');
  });
});

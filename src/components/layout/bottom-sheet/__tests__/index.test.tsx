/// <reference types="@testing-library/jest-dom" />
import { useRef } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import BottomSheet from '../index';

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

describe('BottomSheet', () => {
  it('renders the title when open', () => {
    render(
      <BottomSheet title="Filter Results" isOpen onClose={vi.fn()}>
        <p>Content</p>
      </BottomSheet>,
    );
    expect(screen.getByRole('dialog', { name: /filter results/i })).toBeInTheDocument();
  });

  it('renders children inside the sheet', () => {
    render(
      <BottomSheet title="Sort" isOpen onClose={vi.fn()}>
        <p>Sort options here</p>
      </BottomSheet>,
    );
    expect(screen.getByText('Sort options here')).toBeInTheDocument();
  });

  it('calls onClose when the scrim is clicked', () => {
    const onClose = vi.fn();
    render(
      <BottomSheet title="Test" isOpen onClose={onClose}>
        <p>Content</p>
      </BottomSheet>,
    );
    // The scrim is the direct parent of the dialog
    const dialog = screen.getByRole('dialog');
    const scrim = dialog.parentElement!;
    fireEvent.click(scrim);
    expect(onClose).toHaveBeenCalledTimes(1);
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
        <BottomSheet title="Sign in" isOpen onClose={() => {}} initialFocusRef={firstRef}>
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
      <BottomSheet title="Sign in to continue" isOpen={false} onClose={() => {}}>
        <button type="button">Continue</button>
      </BottomSheet>,
    );
    expect(closed).toBe('');

    // ...and the same holds for an open sheet: portals never belong in server output.
    const open = renderToString(
      <BottomSheet title="Sign in to continue" isOpen onClose={() => {}}>
        <button type="button">Continue</button>
      </BottomSheet>,
    );
    expect(open).toBe('');
  });
});

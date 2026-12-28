/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import SlidePanel from '../index';

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
}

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

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderPanel(isOpen: boolean, onClose = vi.fn()) {
  return render(
    <SlidePanel isOpen={isOpen} onClose={onClose} ariaLabel="Filters">
      <p>Body</p>
    </SlidePanel>,
  );
}

describe('SlidePanel below lg', () => {
  beforeEach(() => stubMatchMedia(false));

  it('renders a modal dialog with the given label when open', () => {
    renderPanel(true);
    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Body')).toBeInTheDocument();
  });

  it('locks page scroll while open and releases it on close', () => {
    const { rerender } = renderPanel(true);
    expect(document.documentElement.style.overflowY).toBe('hidden');
    rerender(
      <SlidePanel isOpen={false} onClose={vi.fn()} ariaLabel="Filters">
        <p>Body</p>
      </SlidePanel>,
    );
    expect(document.documentElement.style.overflowY).toBe('');
  });

  it('calls onClose on Escape', () => {
    const onClose = vi.fn();
    renderPanel(true, onClose);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose on a mousedown outside the panel', () => {
    const onClose = vi.fn();
    renderPanel(true, onClose);
    fireEvent.mouseDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not close on a mousedown inside the panel', () => {
    const onClose = vi.fn();
    renderPanel(true, onClose);
    fireEvent.mouseDown(screen.getByText('Body'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('marks the closed panel inert and removes its controls from the accessibility tree', () => {
    render(
      <SlidePanel isOpen={false} onClose={vi.fn()} ariaLabel="Filters">
        <button type="button">Inside</button>
      </SlidePanel>,
    );
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog).toHaveAttribute('inert');
    expect(screen.queryByRole('button', { name: 'Inside' })).not.toBeInTheDocument();
  });

  it('is not inert while open', () => {
    renderPanel(true);
    expect(screen.getByRole('dialog', { name: 'Filters' })).not.toHaveAttribute('inert');
  });

  it('keeps children mounted while closed so consumer state survives', () => {
    render(
      <SlidePanel isOpen={false} onClose={vi.fn()} ariaLabel="Filters">
        <input defaultValue="draft" aria-label="Note" />
      </SlidePanel>,
    );
    expect(document.querySelector('input')).toHaveValue('draft');
  });

  it('restores focus to the opener when it closes', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const { rerender } = renderPanel(false);
    act(() => {
      rerender(
        <SlidePanel isOpen onClose={vi.fn()} ariaLabel="Filters">
          <p>Body</p>
        </SlidePanel>,
      );
    });
    act(() => {
      rerender(
        <SlidePanel isOpen={false} onClose={vi.fn()} ariaLabel="Filters">
          <p>Body</p>
        </SlidePanel>,
      );
    });

    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});

describe('SlidePanel at lg and up', () => {
  beforeEach(() => stubMatchMedia(true));

  it('renders children inline without a dialog when open', () => {
    renderPanel(true);
    expect(screen.getByText('Body')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is a region named like the dialog it is on a phone', () => {
    renderPanel(true);
    expect(screen.getByRole('region', { name: 'Filters' })).toHaveTextContent('Body');
  });

  it('renders nothing when closed', () => {
    const { container } = renderPanel(false);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Body')).not.toBeInTheDocument();
  });

  it('does not lock page scroll or close on Escape in the static column', () => {
    const onClose = vi.fn();
    renderPanel(true, onClose);
    expect(document.documentElement.style.overflowY).toBe('');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });
});

// A page that is server-rendered with the panel already open (an order link) hydrates before the
// breakpoint is known. The panel used to open as a dialog for that one commit and close again when
// the breakpoint resolved to desktop; closing handed focus "back" to the page heading, which put a
// focus ring around the `<h1>` on every fresh load of an order or a sale at desktop width.
describe('SlidePanel hydrating at lg with the panel already open', () => {
  beforeEach(() => stubMatchMedia(true));

  it('never opens as a dialog, so focus and scroll are left alone', async () => {
    const ui = (
      <main id="main-content">
        <h1>Your orders</h1>
        <SlidePanel isOpen onClose={vi.fn()} ariaLabel="Order details">
          <p>Body</p>
        </SlidePanel>
      </main>
    );
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = renderToString(ui);

    await act(async () => {
      render(ui, { container, hydrate: true });
    });

    const heading = screen.getByRole('heading', { name: 'Your orders' });
    expect(heading).not.toHaveFocus();
    expect(heading).not.toHaveAttribute('tabindex');
    expect(document.documentElement.style.overflowY).toBe('');
    expect(screen.getByRole('region', { name: 'Order details' })).toHaveTextContent('Body');
    container.remove();
  });
});

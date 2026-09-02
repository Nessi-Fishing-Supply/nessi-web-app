/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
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
  document.body.style.overflow = '';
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

  it('locks body scroll while open and releases it on close', () => {
    const { rerender } = renderPanel(true);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(
      <SlidePanel isOpen={false} onClose={vi.fn()} ariaLabel="Filters">
        <p>Body</p>
      </SlidePanel>,
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('calls onClose on Escape', () => {
    const onClose = vi.fn();
    renderPanel(true, onClose);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('SlidePanel at lg and up', () => {
  beforeEach(() => stubMatchMedia(true));

  it('renders children inline without a dialog when open', () => {
    renderPanel(true);
    expect(screen.getByText('Body')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    const { container } = renderPanel(false);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Body')).not.toBeInTheDocument();
  });
});

/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import PhotoViewer, { type PhotoViewerItem } from '../index';

const THREE: PhotoViewerItem[] = [
  { id: 'p1', src: 'https://cdn.test/1.webp', alt: 'Reel, drag knob' },
  { id: 'p2', src: 'https://cdn.test/2.webp', alt: 'Reel, spool' },
  { id: 'p3', src: 'https://cdn.test/3.webp' },
];

const ONE: PhotoViewerItem[] = [{ id: 'p1', src: 'https://cdn.test/1.webp', alt: 'Rod tip' }];

beforeEach(() => {
  cleanup();
  document.body.innerHTML = '';
  const root = document.createElement('div');
  root.id = 'modal-root';
  document.body.appendChild(root);
});

/**
 * The live Swiper instance behind the viewer. Only used for the two assertions below, where the
 * behavior itself needs a layout engine that jsdom/happy-dom does not have.
 */
function swiperOf() {
  const el = document.querySelector('.swiper__photo-viewer') as HTMLElement & { swiper: any };
  if (!el?.swiper) throw new Error('Swiper did not initialize');
  return el.swiper;
}

describe('PhotoViewer', () => {
  it('renders nothing while closed', () => {
    render(<PhotoViewer items={THREE} isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders nothing when there are no items', () => {
    render(<PhotoViewer items={[]} isOpen onClose={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('exposes a modal dialog named by the label prop', () => {
    render(
      <PhotoViewer items={THREE} isOpen onClose={vi.fn()} label="Photo viewer: Shimano Stradic" />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Photo viewer: Shimano Stradic' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('falls back to a generic dialog name when no label is given', () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Photo viewer' })).toBeInTheDocument();
  });

  it("uses each item's own alt text, and a positional fallback when it has none", () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(screen.getByAltText('Reel, drag knob')).toBeInTheDocument();
    expect(screen.getByAltText('Reel, spool')).toBeInTheDocument();
    expect(screen.getByAltText('Photo 3 of 3')).toBeInTheDocument();
  });

  it('announces the position of the photo it opened on', () => {
    render(<PhotoViewer items={THREE} isOpen initialIndex={1} onClose={vi.fn()} />);
    const counter = screen.getByText('2 / 3');
    expect(counter).toHaveAttribute('aria-live', 'polite');
  });

  it('hides the counter and the paging controls for a single photo', () => {
    render(<PhotoViewer items={ONE} isOpen onClose={vi.fn()} />);
    expect(screen.queryByText('1 / 1')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Previous image' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next image' })).not.toBeInTheDocument();
  });

  it('renders labeled prev/next buttons for multiple photos', () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Previous image' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next image' })).toBeInTheDocument();
  });

  it('pages forward from the Next button', async () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(screen.getByText('1 / 3')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    await waitFor(() => expect(screen.getByText('2 / 3')).toBeInTheDocument());
  });

  // ArrowLeft/ArrowRight paging is Swiper's Keyboard module, which the viewer this replaced never
  // loaded. The keypress itself cannot be exercised here: Swiper refuses to advance while
  // `allowSlideNext` is false, and it is always false without a layout engine to give the slides a
  // width. So this asserts the wiring instead — the module is present and armed.
  it('arms keyboard paging for multiple photos, and leaves it off for one', () => {
    const { unmount } = render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(swiperOf().keyboard.enabled).toBe(true);
    unmount();

    render(<PhotoViewer items={ONE} isOpen onClose={vi.fn()} />);
    expect(swiperOf().keyboard.enabled).toBe(false);
  });

  it('pinch-to-zoom is available on the open photo', () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(swiperOf().zoom).toBeTruthy();
    expect(document.querySelectorAll('.swiper-zoom-container').length).toBeGreaterThan(0);
  });

  it('closes from the labeled close button', () => {
    const onClose = vi.fn();
    render(<PhotoViewer items={THREE} isOpen onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close photo viewer' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();
    render(<PhotoViewer items={THREE} isOpen onClose={onClose} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not close on Escape while shut', () => {
    const onClose = vi.fn();
    render(<PhotoViewer items={THREE} isOpen={false} onClose={onClose} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('traps Tab focus inside the dialog, wrapping last -> first', () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    const close = screen.getByRole('button', { name: 'Close photo viewer' });
    const next = screen.getByRole('button', { name: 'Next image' });

    next.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(close).toHaveFocus();

    close.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(next).toHaveFocus();
  });

  it('restores focus to the element that opened it', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const { rerender } = render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    rerender(<PhotoViewer items={THREE} isOpen={false} onClose={vi.fn()} />);

    expect(trigger).toHaveFocus();
  });

  it('locks body scroll while open and restores it on close', () => {
    const { rerender } = render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(<PhotoViewer items={THREE} isOpen={false} onClose={vi.fn()} />);
    expect(document.body.style.overflow).toBe('');
  });

  // The regression the old lightboxes needed a `key` prop to work around: the component is not
  // unmounted when it closes, so an index held in useState survived into the next open.
  it('re-reads initialIndex every time it opens, without a key', () => {
    const { rerender } = render(
      <PhotoViewer items={THREE} isOpen initialIndex={2} onClose={vi.fn()} />,
    );
    expect(screen.getByText('3 / 3')).toBeInTheDocument();

    rerender(<PhotoViewer items={THREE} isOpen={false} initialIndex={2} onClose={vi.fn()} />);
    rerender(<PhotoViewer items={THREE} isOpen initialIndex={0} onClose={vi.fn()} />);

    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    expect(screen.queryByText('3 / 3')).not.toBeInTheDocument();
  });
});

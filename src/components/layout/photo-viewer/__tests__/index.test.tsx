/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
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
      <PhotoViewer items={THREE} isOpen onClose={vi.fn()} label="Photo Viewer: Shimano Stradic" />,
    );
    const dialog = screen.getByRole('dialog', { name: 'Photo Viewer: Shimano Stradic' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('falls back to a generic dialog name when no label is given', () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Photo Viewer' })).toBeInTheDocument();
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
    expect(screen.queryByRole('button', { name: 'Previous Image' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next Image' })).not.toBeInTheDocument();
  });

  it('renders labeled prev/next buttons for multiple photos', () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Previous Image' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next Image' })).toBeInTheDocument();
  });

  it('pages forward from the Next button', async () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(screen.getByText('1 / 3')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next Image' }));
    await waitFor(() => expect(screen.getByText('2 / 3')).toBeInTheDocument());
  });

  it('reports the photo it closed on', async () => {
    const onClose = vi.fn();
    render(<PhotoViewer items={THREE} isOpen onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Next Image' }));
    await waitFor(() => expect(screen.getByText('2 / 3')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Close Photo Viewer' }));

    expect(onClose).toHaveBeenCalledWith(1);
  });

  it('wraps from the first photo to the last with Previous, as the old loop did', () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Previous Image' }));
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next Image' }));
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });

  it('pages with the arrow keys from anywhere in the dialog', () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
  });

  it('leaves the arrow keys alone while shut', () => {
    const { rerender } = render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    rerender(<PhotoViewer items={THREE} isOpen={false} onClose={vi.fn()} />);
    const event = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true });
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it('makes the scrolling photo strip one named keyboard stop', () => {
    render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    const strip = screen.getByRole('group', { name: 'Photos, 3 total' });
    expect(strip).toHaveAttribute('tabindex', '0');
  });

  describe('zoom', () => {
    // A 400x400 frame with the photo filling it (no natural size in happy-dom), at the origin, so
    // a client point (200, 200) is the frame's center.
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 400,
        height: 400,
        right: 400,
        bottom: 400,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      });
    });
    afterEach(() => vi.restoreAllMocks());

    const touch = (id: number, x: number, y = 200) => ({
      pointerId: id,
      pointerType: 'touch',
      clientX: x,
      clientY: y,
    });
    const zoomTarget = () => screen.getByAltText('Reel, drag knob');
    const zoomedSlide = () => zoomTarget().closest('[data-zoomed]') as HTMLElement;
    const box = () => zoomTarget().closest('[data-zoom-box]') as HTMLElement;
    function tap(x = 200, y = 200, type = 'touch') {
      const init = { pointerId: 9, pointerType: type, clientX: x, clientY: y };
      fireEvent.pointerDown(zoomTarget(), init);
      fireEvent.pointerUp(zoomTarget(), init);
    }

    it('asks for the sharpest candidate on first zoom, and not before', () => {
      render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      expect(zoomTarget()).toHaveAttribute('sizes', '100vw');
      tap();
      tap(202, 201);
      expect(zoomTarget()).toHaveAttribute('sizes', '1920px');
      tap();
      tap();
      // Zooming back out keeps the sharper photo it already has.
      expect(zoomTarget()).toHaveAttribute('sizes', '1920px');
    });

    it('zooms in on a double tap and back out on the next', () => {
      render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'false');
      tap();
      tap(202, 201);
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'true');
      tap();
      tap();
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'false');
    });

    it('zooms on a double click with the mouse too', () => {
      render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      tap(200, 200, 'mouse');
      tap(200, 200, 'mouse');
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'true');
    });

    it('pinches open with two fingers, scaling the photo', async () => {
      render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      fireEvent.pointerDown(zoomTarget(), touch(1, 150));
      fireEvent.pointerDown(zoomTarget(), touch(2, 250));
      fireEvent.pointerMove(zoomTarget(), touch(2, 350));
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'true');
      // Distance 100 -> 200 is 2x, around the first midpoint (200, 200): the frame's center.
      await waitFor(() =>
        expect(box().style.transform).toBe('translate3d(50px, 0px, 0px) scale(2)'),
      );
    });

    it('settles back to 1x when a pinch ends barely zoomed', () => {
      render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      fireEvent.pointerDown(zoomTarget(), touch(1, 150));
      fireEvent.pointerDown(zoomTarget(), touch(2, 250));
      fireEvent.pointerMove(zoomTarget(), touch(2, 252));
      fireEvent.pointerUp(zoomTarget(), touch(2, 252));
      fireEvent.pointerUp(zoomTarget(), touch(1, 150));
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'false');
    });

    it('pans a zoomed photo with one pointer, stopping at its edge', async () => {
      render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      tap();
      tap();
      fireEvent.pointerDown(zoomTarget(), touch(3, 200));
      fireEvent.pointerMove(zoomTarget(), touch(3, 260, 230));
      await waitFor(() =>
        expect(box().style.transform).toBe('translate3d(60px, 30px, 0px) scale(3)'),
      );
      // At 3x a 400px photo can move 400px each way, no further.
      fireEvent.pointerMove(zoomTarget(), touch(3, 2000, 200));
      await waitFor(() =>
        expect(box().style.transform).toBe('translate3d(400px, 0px, 0px) scale(3)'),
      );
    });

    it('zooms from the keyboard: + and - step, 0 resets', () => {
      render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      fireEvent.keyDown(document, { key: '+' });
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'true');
      fireEvent.keyDown(document, { key: '-' });
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'false');
      fireEvent.keyDown(document, { key: '=' });
      fireEvent.keyDown(document, { key: '0' });
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'false');
    });

    it('drops the zoom when the photo changes', async () => {
      render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      tap();
      tap();
      fireEvent.click(screen.getByRole('button', { name: 'Next Image' }));
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'false');
      await waitFor(() => expect(box().style.transform).toBe(''));
    });

    it('starts the next open at 1x', () => {
      const { rerender } = render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      tap();
      tap();
      rerender(<PhotoViewer items={THREE} isOpen={false} onClose={vi.fn()} />);
      rerender(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
      expect(zoomedSlide()).toHaveAttribute('data-zoomed', 'false');
    });
  });

  it('closes from the labeled close button', () => {
    const onClose = vi.fn();
    render(<PhotoViewer items={THREE} isOpen onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close Photo Viewer' }));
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
    const close = screen.getByRole('button', { name: 'Close Photo Viewer' });
    // Prev/next follow the photo strip in the Tab order, so Next is the last stop.
    const next = screen.getByRole('button', { name: 'Next Image' });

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

  it('locks page scroll while open and restores it on close', () => {
    const { rerender } = render(<PhotoViewer items={THREE} isOpen onClose={vi.fn()} />);
    expect(document.documentElement.style.overflowY).toBe('hidden');
    rerender(<PhotoViewer items={THREE} isOpen={false} onClose={vi.fn()} />);
    expect(document.documentElement.style.overflowY).toBe('');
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

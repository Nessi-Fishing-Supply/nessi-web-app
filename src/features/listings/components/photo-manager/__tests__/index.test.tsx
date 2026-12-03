/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';

import type { WizardPhoto } from '@/features/listings/stores/wizard-photo-store';
import PhotoManager from '../index';

vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

const photos: WizardPhoto[] = ['a', 'b', 'c'].map((id, position) => ({
  id,
  file: null,
  position,
  previewUrl: `http://x/${id}.webp`,
}));

// happy-dom lays nothing out. Give each tile a place in a row, read from its own label, so the
// keyboard sensor's sortable coordinates have neighbors to move between.
const originalRect = Element.prototype.getBoundingClientRect;
beforeEach(() => {
  Element.prototype.getBoundingClientRect = function () {
    // The tile (the sortable node) carries no label of its own; read it from its drag handle.
    const label =
      this.getAttribute?.('aria-label') ??
      this.querySelector?.('[data-drag-handle]')?.getAttribute('aria-label') ??
      '';
    const match = /^Photo (\d+) of/.exec(label);
    const left = match ? (Number(match[1]) - 1) * 100 : 0;
    return {
      x: left,
      y: 0,
      left,
      top: 0,
      right: left + 80,
      bottom: 80,
      width: match ? 80 : 0,
      height: match ? 80 : 0,
      toJSON: () => ({}),
    } as DOMRect;
  };
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

afterEach(() => {
  Element.prototype.getBoundingClientRect = originalRect;
  cleanup();
});

async function key(target: Element, code: string) {
  await act(async () => {
    fireEvent.keyDown(target, { code, key: code === 'Space' ? ' ' : code });
    await new Promise((r) => setTimeout(r, 0));
  });
}

describe('PhotoManager keyboard reordering', () => {
  it('picks a photo up with Space, moves it with an arrow, drops it with Space', async () => {
    const onPhotosChange = vi.fn();
    render(
      <PhotoManager
        photos={photos}
        onPhotosChange={onPhotosChange}
        onPhotosAdd={vi.fn()}
        onPhotoRemove={vi.fn()}
      />,
    );

    const first = screen.getByLabelText(/^Photo 1 of 3/);
    first.focus();
    await key(first, 'Space');
    await key(document.activeElement ?? first, 'ArrowRight');
    await key(document.activeElement ?? first, 'Space');

    expect(onPhotosChange).toHaveBeenCalledTimes(1);
    expect(onPhotosChange.mock.calls[0][0].map((p: WizardPhoto) => p.id)).toEqual(['b', 'a', 'c']);
  });

  it('does not start a drag when Space is pressed on a tile’s Delete button', async () => {
    const onPhotosChange = vi.fn();
    render(
      <PhotoManager
        photos={photos}
        onPhotosChange={onPhotosChange}
        onPhotosAdd={vi.fn()}
        onPhotoRemove={vi.fn()}
      />,
    );
    const del = screen.getByRole('button', { name: 'Delete photo 1' });
    await key(del, 'Space');
    await key(del, 'ArrowRight');
    await key(del, 'Space');
    expect(onPhotosChange).not.toHaveBeenCalled();
  });

  it('keeps Delete a sibling of the drag handle, never nested in it (A-S8)', () => {
    render(
      <PhotoManager
        photos={photos}
        onPhotosChange={vi.fn()}
        onPhotosAdd={vi.fn()}
        onPhotoRemove={vi.fn()}
      />,
    );
    const del = screen.getByRole('button', { name: 'Delete photo 1' });
    expect(del.parentElement?.closest('[role="button"], button')).toBeNull();
    const handle = screen.getByRole('button', { name: /^Photo 1 of 3/ });
    expect(handle).not.toContainElement(del);
  });

  it('gives every child of the photo list a list item, the add button included', () => {
    render(
      <PhotoManager
        photos={photos}
        onPhotosChange={vi.fn()}
        onPhotosAdd={vi.fn()}
        onPhotoRemove={vi.fn()}
      />,
    );
    const list = screen.getByRole('list');
    [...list.children].forEach((child) => expect(child).toHaveAttribute('role', 'listitem'));
    expect(
      screen.getByRole('button', { name: 'Add more photos' }).closest('[role="listitem"]'),
    ).not.toBeNull();
  });

  it('shows a rejected file inline instead of in a toast', async () => {
    const { container } = render(
      <PhotoManager
        photos={[]}
        onPhotosChange={vi.fn()}
        onPhotosAdd={vi.fn()}
        onPhotoRemove={vi.fn()}
      />,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const bad = new File(['x'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [bad] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/notes\.txt/);
  });
});

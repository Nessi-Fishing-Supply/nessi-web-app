/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';

// The crop itself is react-easy-crop's (a canvas and real layout). Here it is a stand-in that
// shows what the editor asked of it and lets a test make a crop.
vi.mock('@/components/controls/image-cropper', () => ({
  default: (props: {
    imageSrc: string;
    aspects: { value: string; label: string }[];
    minCropSize?: (aspect: number) => { width: number; height: number };
    onCrop: (blob: Blob) => void;
    onSelectionChange?: (selection: unknown) => void;
    children?: ReactNode;
  }) => (
    <div data-testid="cropper" data-src={props.imageSrc}>
      <ul aria-label="Offered Shapes">
        {props.aspects.map((shape) => (
          <li key={shape.value}>{shape.label}</li>
        ))}
      </ul>
      <output aria-label="Smallest Square Crop">
        {props.minCropSize ? props.minCropSize(1).width : 'none'}
      </output>
      <button
        type="button"
        onClick={() =>
          props.onSelectionChange?.({
            // The left three quarters of a 2000×1500 photo: a 1500 square.
            region: { x: 0, y: 0, width: 0.75, height: 1 },
            pixels: { x: 0, y: 0, width: 1500, height: 1500 },
            shape: 'square',
          })
        }
      >
        Move Crop
      </button>
      <button type="button" onClick={() => props.onCrop(new Blob(['x'], { type: 'image/jpeg' }))}>
        Make Crop
      </button>
      {props.children}
    </div>
  ),
}));

import PhotoEditor from '../index';

const originalRect = Element.prototype.getBoundingClientRect;

beforeEach(() => {
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
  // happy-dom lays nothing out: every frame is 200px wide, as tall as its shape makes it.
  Element.prototype.getBoundingClientRect = function () {
    const label = this.getAttribute?.('aria-label') ?? '';
    const ratio = label.startsWith('Shop Page') ? 4 : label.startsWith('Listing Page') ? 1.25 : 1;
    return {
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 200,
      bottom: 200 / ratio,
      width: 200,
      height: 200 / ratio,
      toJSON: () => ({}),
    } as DOMRect;
  };
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => 'blob:cropped'),
    revokeObjectURL: vi.fn(),
  });
});

afterEach(() => {
  Element.prototype.getBoundingClientRect = originalRect;
  cleanup();
  vi.unstubAllGlobals();
});

/** Renders the editor on a photo of the given size, as if its image had loaded. */
function open(
  { width = 400, height = 300, focus = undefined as { x: number; y: number } | undefined } = {},
  isCover = true,
) {
  const onSave = vi.fn();
  const onClose = vi.fn();
  render(
    <PhotoEditor
      isOpen
      onClose={onClose}
      src="http://x/full.webp"
      focus={focus}
      isCover={isCover}
      onSave={onSave}
    />,
  );
  loadPhotos(width, height);
  return { onSave, onClose };
}

function loadPhotos(width: number, height: number) {
  for (const img of document.querySelectorAll('img')) {
    Object.defineProperty(img, 'naturalWidth', { configurable: true, value: width });
    Object.defineProperty(img, 'naturalHeight', { configurable: true, value: height });
    fireEvent.load(img);
  }
}

const frame = (name: string) => screen.getByRole('slider', { name: `${name} Framing` });

function drag(target: Element, dx: number, dy = 0) {
  fireEvent.pointerDown(target, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
  fireEvent.pointerMove(target, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
  fireEvent.pointerUp(target, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
}

describe('PhotoEditor: framing', () => {
  it('shows the photo in the three shapes buyers see, each one a control', () => {
    open();
    expect(screen.getByRole('dialog', { name: 'Edit Photo' })).toBeInTheDocument();
    for (const name of ['Search Results', 'Listing Page', 'Shop Page']) {
      expect(frame(name)).toHaveAttribute('aria-valuetext', '50% from the left, 50% from the top');
    }
    expect(screen.getAllByRole('slider')).toHaveLength(3);
  });

  it('opens on the framing the photo already has', () => {
    open({ focus: { x: 20, y: 80 } });
    expect(frame('Search Results')).toHaveAttribute(
      'aria-valuetext',
      '20% from the left, 80% from the top',
    );
  });

  it('says a cover photo is what buyers see on cards', () => {
    open();
    expect(screen.getByText(/This is your cover photo/)).toBeInTheDocument();
    cleanup();
    open({}, false);
    expect(screen.queryByText(/This is your cover photo/)).not.toBeInTheDocument();
  });

  it('moves the focal point when the photo is dragged, in every frame at once', () => {
    open();
    // A 4:3 photo in a 200px square hangs 66.67px over: dragging it 33px right shows more of
    // its left, which is the focal point moving left by half the way.
    drag(frame('Search Results'), 33.34);
    expect(frame('Search Results')).toHaveAttribute(
      'aria-valuetext',
      '0% from the left, 50% from the top',
    );
    expect(frame('Shop Page')).toHaveAttribute(
      'aria-valuetext',
      '0% from the left, 50% from the top',
    );
  });

  it('drags up and down in the wide strip, where a landscape photo overflows vertically', () => {
    open();
    // In a 200×50 strip the photo is 150 tall: 100px hangs over. 25px up is a quarter of it.
    drag(frame('Shop Page'), 0, -25);
    expect(frame('Shop Page')).toHaveAttribute(
      'aria-valuetext',
      '50% from the left, 75% from the top',
    );
  });

  it('nudges with the arrow keys, further with Shift, and Home centers', () => {
    open();
    const card = frame('Search Results');
    fireEvent.keyDown(card, { key: 'ArrowRight' });
    expect(card).toHaveAttribute('aria-valuetext', '52% from the left, 50% from the top');
    fireEvent.keyDown(card, { key: 'ArrowDown', shiftKey: true });
    expect(card).toHaveAttribute('aria-valuetext', '52% from the left, 60% from the top');
    fireEvent.keyDown(card, { key: 'ArrowLeft', shiftKey: true });
    fireEvent.keyDown(card, { key: 'ArrowUp' });
    expect(card).toHaveAttribute('aria-valuetext', '42% from the left, 58% from the top');
    fireEvent.keyDown(card, { key: 'Home' });
    expect(card).toHaveAttribute('aria-valuetext', '50% from the left, 50% from the top');
  });

  it('never leaves the photo: the keys stop at the edge', () => {
    open({ focus: { x: 98, y: 0 } });
    const card = frame('Search Results');
    fireEvent.keyDown(card, { key: 'ArrowRight', shiftKey: true });
    fireEvent.keyDown(card, { key: 'ArrowUp' });
    expect(card).toHaveAttribute('aria-valuetext', '100% from the left, 0% from the top');
  });

  it('Reset centers the photo, and has nothing to do when it is centered', () => {
    open();
    const reset = screen.getByRole('button', { name: 'Reset' });
    expect(reset).toBeDisabled();
    fireEvent.keyDown(frame('Search Results'), { key: 'ArrowRight', shiftKey: true });
    expect(reset).toBeEnabled();
    fireEvent.click(reset);
    expect(frame('Search Results')).toHaveAttribute(
      'aria-valuetext',
      '50% from the left, 50% from the top',
    );
    expect(reset).toBeDisabled();
  });

  it('Cancel leaves the photo alone', () => {
    const { onSave, onClose } = open({ focus: { x: 20, y: 80 } });
    fireEvent.keyDown(frame('Search Results'), { key: 'ArrowRight', shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closing the dialog leaves the photo alone too', () => {
    const { onSave, onClose } = open();
    fireEvent.keyDown(frame('Search Results'), { key: 'ArrowRight' });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('Save Photo reports the framing once, with no cropped image, then closes', () => {
    const { onSave, onClose } = open();
    fireEvent.keyDown(frame('Search Results'), { key: 'ArrowLeft', shiftKey: true });
    fireEvent.keyDown(frame('Shop Page'), { key: 'ArrowDown' });
    fireEvent.click(screen.getByRole('button', { name: 'Save Photo' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({ focus: { x: 40, y: 52 } });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('PhotoEditor: guardrails', () => {
  it('says how little the wide strip shows of an ordinary photo', () => {
    open();
    expect(screen.getByText('Shows about a third of the photo')).toBeInTheDocument();
  });

  it('does not nag about a 4:3 photo, even measured a pixel off', () => {
    open({ width: 234, height: 175 });
    expect(screen.queryByText('Parts of This Photo Get Cut Off')).not.toBeInTheDocument();
  });

  it('sends a tall photo to the crop, because cards cut too much of it', () => {
    open({ width: 300, height: 400 });
    expect(screen.getByText('Parts of This Photo Get Cut Off')).toBeInTheDocument();
    expect(screen.getByText(/only about half of a photo this tall/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Crop Photo' }));
    expect(screen.getByRole('tab', { name: 'Crop' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('cropper')).toBeInTheDocument();
  });
});

describe('PhotoEditor: crop', () => {
  function openCrop() {
    const handlers = open();
    fireEvent.click(screen.getByRole('tab', { name: 'Crop' }));
    return handlers;
  }

  it('offers only the shapes that suit every frame, the recommended one first', () => {
    openCrop();
    const shapes = within(screen.getByRole('list', { name: 'Offered Shapes' })).getAllByRole(
      'listitem',
    );
    expect(shapes.map((shape) => shape.textContent)).toEqual(['Square', 'Landscape']);
  });

  it('holds the crop to the size the listing page needs', () => {
    openCrop();
    expect(screen.getByLabelText('Smallest Square Crop')).toHaveTextContent('644');
  });

  it('previews the crop in the three shapes, live', () => {
    openCrop();
    const previews = screen.getByRole('region', { name: 'How Buyers Will See It' });
    expect(
      within(previews)
        .getAllByRole('figure')
        .map((figure) => figure.textContent),
    ).toEqual(['Search Results', 'Listing Page', 'Shop Page']);
    // Nothing to draw until the crop reports itself.
    expect(within(previews).queryAllByRole('presentation')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Move Crop' }));
    const photos = within(previews).getAllByRole('presentation');
    expect(photos).toHaveLength(3);
    // The square card shows the whole 1500 square: the photo is 1/0.75 of the frame's width.
    const cardBox = photos[0].parentElement as HTMLElement;
    expect(parseFloat(cardBox.style.width)).toBeCloseTo(133.33, 1);
    expect(parseFloat(cardBox.style.height)).toBeCloseTo(100, 1);
    expect(parseFloat(cardBox.style.left)).toBeCloseTo(0, 5);
    // The wide strip shows a quarter of the square's height, from its middle.
    const stripBox = photos[2].parentElement as HTMLElement;
    expect(parseFloat(stripBox.style.height)).toBeCloseTo(400, 1);
    expect(parseFloat(stripBox.style.top)).toBeCloseTo(-150, 1);
  });

  it('always crops from the original photo', () => {
    openCrop();
    fireEvent.click(screen.getByRole('button', { name: 'Make Crop' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Crop' }));
    expect(screen.getByTestId('cropper')).toHaveAttribute('data-src', 'http://x/full.webp');
  });

  it('a crop returns to the frames, centered, and changes nothing until saved', () => {
    const { onSave } = openCrop();
    fireEvent.click(screen.getByRole('button', { name: 'Move Crop' }));
    fireEvent.click(screen.getByRole('button', { name: 'Make Crop' }));

    expect(screen.getByRole('tab', { name: 'Framing' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Cropped to Square. Nothing changes on your listing until you save.',
    );
    expect(frame('Search Results')).toHaveAttribute(
      'aria-valuetext',
      '50% from the left, 50% from the top',
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it('Undo Crop brings the original photo and its framing back', () => {
    const onSave = vi.fn();
    render(
      <PhotoEditor
        isOpen
        onClose={vi.fn()}
        src="http://x/full.webp"
        focus={{ x: 20, y: 80 }}
        isCover
        onSave={onSave}
      />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Crop' }));
    fireEvent.click(screen.getByRole('button', { name: 'Make Crop' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo Crop' }));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo Crop' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save Photo' }));
    expect(onSave).toHaveBeenCalledWith({ focus: { x: 20, y: 80 } });
  });

  it('Save Photo after a crop reports the cropped image and its framing', () => {
    const { onSave } = openCrop();
    fireEvent.click(screen.getByRole('button', { name: 'Make Crop' }));
    loadPhotos(400, 400);
    fireEvent.keyDown(frame('Listing Page'), { key: 'ArrowUp', shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: 'Save Photo' }));

    expect(onSave).toHaveBeenCalledTimes(1);
    const edit = onSave.mock.calls[0][0];
    expect(edit.focus).toEqual({ x: 50, y: 40 });
    expect(edit.cropped).toBeInstanceOf(Blob);
    expect(edit.cropped.type).toBe('image/jpeg');
  });

  it('Cancel after a crop still leaves the photo alone', () => {
    const { onSave, onClose } = openCrop();
    fireEvent.click(screen.getByRole('button', { name: 'Make Crop' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

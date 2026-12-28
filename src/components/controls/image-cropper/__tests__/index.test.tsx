/// <reference types="@testing-library/jest-dom" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

type Area = { x: number; y: number; width: number; height: number };
interface CropperProps {
  aspect: number;
  zoom: number;
  maxZoom: number;
  onMediaLoaded: (size: { naturalWidth: number; naturalHeight: number }) => void;
  onCropComplete: (area: Area, pixels: Area) => void;
  onCropAreaChange?: (area: Area, pixels: Area) => void;
}

// react-easy-crop needs real layout. The stand-in records what it was given and lets a test play
// the photo loading and the crop box settling.
const cropper = vi.hoisted(() => ({ props: null as CropperProps | null }));
vi.mock('react-easy-crop', () => ({
  default: (props: CropperProps) => {
    cropper.props = props;
    return <div data-testid="crop-area" />;
  },
}));
vi.mock('../crop-image', () => ({
  default: vi.fn(async () => new Blob(['x'], { type: 'image/jpeg' })),
}));

import ImageCropper from '../index';

const SHAPES = [
  { value: 'square', label: 'Square', ratio: 1, hint: 'The shape of every card.' },
  { value: 'landscape', label: 'Landscape', ratio: 4 / 3 },
];

/** The listing rule: 804 wide for a square, 960 for a landscape crop. */
const minCropSize = (aspect: number) =>
  aspect === 1 ? { width: 804, height: 804 } : { width: 960, height: 720 };

/** The photo loads, and the crop box settles on the largest box of the current shape. */
function loadPhoto(width: number, height: number) {
  act(() => {
    cropper.props!.onMediaLoaded({ naturalWidth: width, naturalHeight: height });
  });
  settle(width, height);
}

function settle(width: number, height: number) {
  const aspect = cropper.props!.aspect;
  const boxWidth = Math.min(width, height * aspect);
  const boxHeight = boxWidth / aspect;
  const pixels = {
    x: (width - boxWidth) / 2,
    y: (height - boxHeight) / 2,
    width: boxWidth,
    height: boxHeight,
  };
  const area = {
    x: (pixels.x / width) * 100,
    y: (pixels.y / height) * 100,
    width: (boxWidth / width) * 100,
    height: (boxHeight / height) * 100,
  };
  act(() => {
    cropper.props!.onCropAreaChange?.(area, pixels);
    cropper.props!.onCropComplete(area, pixels);
  });
}

function renderCropper(extra: Partial<React.ComponentProps<typeof ImageCropper>> = {}) {
  const onCrop = vi.fn();
  const onSelectionChange = vi.fn();
  render(
    <ImageCropper
      imageSrc="blob:photo"
      aspects={SHAPES}
      onCrop={onCrop}
      onCancel={vi.fn()}
      applyLabel="Apply Crop"
      requireChange
      hint="Drag the photo to choose what to keep."
      minCropSize={minCropSize}
      tooSmallMessage="This photo is too small to crop to this shape."
      zoomLimitHint="Zoom stops where the photo would look blurry."
      onSelectionChange={onSelectionChange}
      {...extra}
    />,
  );
  return { onCrop, onSelectionChange };
}

beforeEach(() => {
  cropper.props = null;
});
afterEach(cleanup);

describe('ImageCropper: shapes', () => {
  it('offers the shapes it is given and starts on the first', () => {
    renderCropper();
    expect(screen.getByRole('button', { name: 'Square' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Landscape' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(cropper.props!.aspect).toBe(1);
    expect(screen.getByText('The shape of every card.')).toBeInTheDocument();
  });

  it('one shape at a time: choosing another replaces it, pressing the chosen one keeps it', () => {
    renderCropper();
    fireEvent.click(screen.getByRole('button', { name: 'Landscape' }));
    expect(cropper.props!.aspect).toBeCloseTo(4 / 3);
    expect(screen.getByRole('button', { name: 'Square' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Landscape' }));
    expect(cropper.props!.aspect).toBeCloseTo(4 / 3);
  });
});

describe('ImageCropper: the smallest crop', () => {
  it('stops the zoom where the crop would fall under the minimum', () => {
    renderCropper();
    loadPhoto(2400, 1800);
    // A square box starts 1800 wide and may shrink to 804.
    expect(cropper.props!.maxZoom).toBeCloseTo(1800 / 804);
    expect(Number(screen.getByRole('slider', { name: 'Zoom' }).getAttribute('max'))).toBeCloseTo(
      1800 / 804,
    );
    expect(screen.getByRole('button', { name: 'Apply Crop' })).toBeEnabled();
  });

  it('never zooms past 3x, however large the photo is', () => {
    renderCropper();
    loadPhoto(8000, 6000);
    expect(cropper.props!.maxZoom).toBe(3);
  });

  it('says why at the stop, and only there', () => {
    renderCropper();
    loadPhoto(2400, 1800);
    expect(screen.queryByText('Zoom stops where the photo would look blurry.')).toBeNull();
    fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '2.2' } });
    expect(screen.getByText('Zoom stops where the photo would look blurry.')).toBeInTheDocument();
  });

  it('refuses a photo too small for the shape, in words, with the button off', () => {
    const { onCrop } = renderCropper();
    loadPhoto(900, 675);
    expect(screen.getByRole('status')).toHaveTextContent(
      'This photo is too small to crop to this shape.',
    );
    expect(screen.getByRole('button', { name: 'Apply Crop' })).toBeDisabled();
    expect(screen.getByRole('slider', { name: 'Zoom' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Apply Crop' }));
    expect(onCrop).not.toHaveBeenCalled();
  });

  it('judges each shape on its own: a photo may suit one and not the other', () => {
    renderCropper();
    // 950×950: a square crop of 950 passes 804; a landscape crop is 950 wide, under 960.
    loadPhoto(950, 950);
    expect(screen.queryByText('This photo is too small to crop to this shape.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Landscape' }));
    expect(screen.getByText('This photo is too small to crop to this shape.')).toBeInTheDocument();
  });

  it('has no limit when none is asked for (an avatar, a banner)', () => {
    renderCropper({ minCropSize: undefined });
    loadPhoto(300, 300);
    expect(cropper.props!.maxZoom).toBe(3);
    expect(screen.queryByText('This photo is too small to crop to this shape.')).toBeNull();
  });
});

describe('ImageCropper: confirming', () => {
  it('says so when the box holds the whole photo and nothing would be cut', () => {
    renderCropper();
    loadPhoto(2000, 2000);
    expect(screen.getByRole('status')).toHaveTextContent(/nothing would be cut/);
    expect(screen.getByRole('button', { name: 'Apply Crop' })).toBeDisabled();
  });

  it('hands back the cropped image once the box cuts something', async () => {
    const { onCrop } = renderCropper();
    loadPhoto(2400, 1800);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Apply Crop' }));
    });
    expect(onCrop).toHaveBeenCalledTimes(1);
    expect(onCrop.mock.calls[0][0]).toBeInstanceOf(Blob);
  });

  it('reports the crop as it moves, as fractions of the photo, with the shape', () => {
    const { onSelectionChange } = renderCropper();
    loadPhoto(2400, 1800);
    const last = onSelectionChange.mock.calls.at(-1)![0];
    expect(last.shape).toBe('square');
    expect(last.region.x).toBeCloseTo(0.125);
    expect(last.region.width).toBeCloseTo(0.75);
    expect(last.region.height).toBeCloseTo(1);
    expect(last.pixels.width).toBe(1800);
  });

  it('ends the live report when the crop goes away', () => {
    const { onSelectionChange } = renderCropper();
    loadPhoto(2400, 1800);
    cleanup();
    expect(onSelectionChange).toHaveBeenLastCalledWith(null);
  });
});

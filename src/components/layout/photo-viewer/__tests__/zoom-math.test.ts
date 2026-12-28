import { describe, it, expect } from 'vitest';
import {
  IDENTITY,
  clampScale,
  clampPan,
  containedSize,
  pinch,
  stepZoom,
  zoomAround,
} from '../zoom-math';

// Points are relative to the photo frame's center; a transform is translate(x, y) scale(s) with a
// centered origin, so a content point c sits on screen at t + s·c.

describe('clampScale', () => {
  it('keeps the scale between 1x and 4x', () => {
    expect(clampScale(0.4)).toBe(1);
    expect(clampScale(2.5)).toBe(2.5);
    expect(clampScale(9)).toBe(4);
  });
});

describe('containedSize', () => {
  it('fits the photo inside the frame like object-fit: contain', () => {
    expect(containedSize({ width: 400, height: 800 }, { width: 2000, height: 1000 })).toEqual({
      width: 400,
      height: 200,
    });
    expect(containedSize({ width: 400, height: 800 }, { width: 0, height: 0 })).toEqual({
      width: 400,
      height: 800,
    });
  });
});

describe('zoomAround', () => {
  it('keeps the content under the point where it was', () => {
    const next = zoomAround(IDENTITY, { x: 100, y: -50 }, 3);
    expect(next).toEqual({ scale: 3, x: -200, y: 100 });
    // The content point that was at (100, -50) is still there: t + s·c with c = (100, -50).
    expect(next.x + next.scale * 100).toBe(100);
  });

  it('returns to identity at 1x', () => {
    expect(zoomAround({ scale: 3, x: -200, y: 100 }, { x: 10, y: 10 }, 1)).toEqual(IDENTITY);
  });
});

describe('pinch', () => {
  it('scales by the change in finger distance, around their midpoint', () => {
    const next = pinch(
      IDENTITY,
      [
        { x: -50, y: 0 },
        { x: 50, y: 0 },
      ],
      [
        { x: -100, y: 0 },
        { x: 100, y: 0 },
      ],
    );
    expect(next).toEqual({ scale: 2, x: 0, y: 0 });
  });

  it('follows the midpoint as the fingers move together', () => {
    const next = pinch(
      { scale: 2, x: 0, y: 0 },
      [
        { x: -50, y: 0 },
        { x: 50, y: 0 },
      ],
      [
        { x: -30, y: 40 },
        { x: 70, y: 40 },
      ],
    );
    expect(next).toEqual({ scale: 2, x: 20, y: 40 });
  });

  it('clamps the scale', () => {
    const out = pinch(
      IDENTITY,
      [
        { x: -10, y: 0 },
        { x: 10, y: 0 },
      ],
      [
        { x: -500, y: 0 },
        { x: 500, y: 0 },
      ],
    );
    expect(out.scale).toBe(4);
  });
});

describe('clampPan', () => {
  const frame = { width: 400, height: 400 };

  it('stops a pan at the edge of the photo', () => {
    // A 400x400 photo at 2x is 800 wide: it can move 200px either way, no further.
    expect(clampPan({ scale: 2, x: 999, y: -999 }, frame, frame)).toEqual({
      scale: 2,
      x: 200,
      y: -200,
    });
  });

  it('centers an axis the zoomed photo still does not fill', () => {
    // A letterboxed 400x100 photo at 2x is 200 tall: it cannot move vertically at all.
    expect(clampPan({ scale: 2, x: 10, y: 50 }, frame, { width: 400, height: 100 })).toEqual({
      scale: 2,
      x: 10,
      y: 0,
    });
  });
});

describe('stepZoom', () => {
  it('steps one whole zoom level at a time, within range', () => {
    expect(stepZoom(1, 1)).toBe(2);
    expect(stepZoom(2.4, 1)).toBe(3);
    expect(stepZoom(4, 1)).toBe(4);
    expect(stepZoom(2.4, -1)).toBe(2);
    expect(stepZoom(1, -1)).toBe(1);
  });
});

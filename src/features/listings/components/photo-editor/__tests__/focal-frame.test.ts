import { describe, expect, it } from 'vitest';
import { dragFocus, frameOverflow } from '../focal-frame';

describe('frameOverflow', () => {
  it('is how much of the photo hangs outside the frame, on one axis only', () => {
    // A 4:3 photo filling a 200×200 frame is 266.67 wide: 66.67 hangs out sideways.
    const landscape = frameOverflow({ width: 200, height: 200 }, 4 / 3);
    expect(landscape.x).toBeCloseTo(66.67, 1);
    expect(landscape.y).toBe(0);
    // A 3:4 photo in the same frame is 266.67 tall.
    const portrait = frameOverflow({ width: 200, height: 200 }, 3 / 4);
    expect(portrait.x).toBe(0);
    expect(portrait.y).toBeCloseTo(66.67, 1);
  });

  it('is nothing when the photo is the frame’s shape, or nothing is measured yet', () => {
    expect(frameOverflow({ width: 200, height: 200 }, 1)).toEqual({ x: 0, y: 0 });
    expect(frameOverflow({ width: 0, height: 0 }, 4 / 3)).toEqual({ x: 0, y: 0 });
  });
});

describe('dragFocus', () => {
  const overflow = { x: 100, y: 0 };

  it('moves the focal point against the drag: pulling the photo right shows its left', () => {
    expect(dragFocus({ x: 50, y: 50 }, { dx: 25, dy: 0 }, overflow)).toEqual({ x: 25, y: 50 });
    expect(dragFocus({ x: 50, y: 50 }, { dx: -25, dy: 0 }, overflow)).toEqual({ x: 75, y: 50 });
  });

  it('stops at the photo’s edge', () => {
    expect(dragFocus({ x: 50, y: 50 }, { dx: 900, dy: 0 }, overflow).x).toBe(0);
    expect(dragFocus({ x: 50, y: 50 }, { dx: -900, dy: 0 }, overflow).x).toBe(100);
  });

  it('leaves an axis alone when the photo fits it', () => {
    expect(dragFocus({ x: 50, y: 30 }, { dx: 10, dy: 80 }, overflow)).toEqual({ x: 40, y: 30 });
  });
});

import { describe, it, expect } from 'vitest';
import { indexFromScroll, stepIndex, indexForKey } from '../snap-index';

describe('indexFromScroll', () => {
  it('maps a scroll offset to the slide nearest the start edge', () => {
    expect(indexFromScroll(0, 400, 5)).toBe(0);
    expect(indexFromScroll(400, 400, 5)).toBe(1);
    expect(indexFromScroll(1600, 400, 5)).toBe(4);
  });

  it('changes index once a slide is more than half way in', () => {
    expect(indexFromScroll(199, 400, 5)).toBe(0);
    expect(indexFromScroll(201, 400, 5)).toBe(1);
  });

  it('clamps overscroll and sub-pixel offsets into range', () => {
    expect(indexFromScroll(-30, 400, 5)).toBe(0);
    expect(indexFromScroll(9999, 400, 5)).toBe(4);
    expect(indexFromScroll(1599.6, 400, 5)).toBe(4);
  });

  it('reads a negative (RTL) offset by its magnitude', () => {
    expect(indexFromScroll(-800, 400, 5, true)).toBe(2);
  });

  it('returns null when there is no layout to measure', () => {
    expect(indexFromScroll(0, 0, 5)).toBeNull();
    expect(indexFromScroll(100, 400, 0)).toBeNull();
  });
});

describe('stepIndex', () => {
  it('moves one slide and stops at the ends without loop', () => {
    expect(stepIndex(0, 1, 3, false)).toBe(1);
    expect(stepIndex(2, 1, 3, false)).toBe(2);
    expect(stepIndex(0, -1, 3, false)).toBe(0);
  });

  it('wraps around the ends with loop', () => {
    expect(stepIndex(2, 1, 3, true)).toBe(0);
    expect(stepIndex(0, -1, 3, true)).toBe(2);
  });
});

describe('indexForKey', () => {
  it('pages with the arrow keys and jumps with Home and End', () => {
    expect(indexForKey('ArrowRight', 1, 5, false)).toBe(2);
    expect(indexForKey('ArrowLeft', 1, 5, false)).toBe(0);
    expect(indexForKey('Home', 3, 5, false)).toBe(0);
    expect(indexForKey('End', 1, 5, false)).toBe(4);
  });

  it('wraps the arrows only when looping', () => {
    expect(indexForKey('ArrowRight', 4, 5, false)).toBe(4);
    expect(indexForKey('ArrowRight', 4, 5, true)).toBe(0);
  });

  it('ignores every other key', () => {
    expect(indexForKey('Enter', 1, 5, false)).toBeNull();
    expect(indexForKey('ArrowDown', 1, 5, false)).toBeNull();
  });
});

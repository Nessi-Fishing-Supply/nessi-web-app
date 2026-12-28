import { describe, expect, it } from 'vitest';
import {
  clampFocalValue,
  coverFocus,
  isCenteredFocus,
  parseFocalValue,
  photoFocus,
} from '../photo-focus';

describe('parseFocalValue', () => {
  it('accepts whole numbers from 0 to 100, as numbers or form strings', () => {
    expect(parseFocalValue(0)).toBe(0);
    expect(parseFocalValue(100)).toBe(100);
    expect(parseFocalValue('37')).toBe(37);
  });

  it('refuses everything else', () => {
    for (const value of [-1, 101, 12.5, '12.5', 'left', '', null, undefined, NaN, {}, true]) {
      expect(parseFocalValue(value)).toBeNull();
    }
  });
});

describe('clampFocalValue', () => {
  it('rounds and holds a value inside 0–100', () => {
    expect(clampFocalValue(-12)).toBe(0);
    expect(clampFocalValue(140)).toBe(100);
    expect(clampFocalValue(49.6)).toBe(50);
    expect(clampFocalValue(Number.NaN)).toBe(50);
  });
});

describe('photoFocus and coverFocus', () => {
  it('give the stored focal point', () => {
    expect(photoFocus({ focal_x: 20, focal_y: 80 })).toEqual({ x: 20, y: 80 });
    expect(coverFocus({ cover_focal_x: 0, cover_focal_y: 100 })).toEqual({ x: 0, y: 100 });
  });

  it('give nothing for the center, a missing row or a row read without the columns', () => {
    expect(photoFocus({ focal_x: 50, focal_y: 50 })).toBeUndefined();
    expect(photoFocus({})).toBeUndefined();
    expect(photoFocus(null)).toBeUndefined();
    expect(coverFocus(undefined)).toBeUndefined();
    expect(coverFocus({ cover_focal_x: null, cover_focal_y: null })).toBeUndefined();
  });

  it('fill a missing axis with the center', () => {
    expect(photoFocus({ focal_x: 10 })).toEqual({ x: 10, y: 50 });
  });
});

describe('isCenteredFocus', () => {
  it('is true for nothing and for 50 / 50 only', () => {
    expect(isCenteredFocus(null)).toBe(true);
    expect(isCenteredFocus({ x: 50, y: 50 })).toBe(true);
    expect(isCenteredFocus({ x: 50, y: 51 })).toBe(false);
  });
});

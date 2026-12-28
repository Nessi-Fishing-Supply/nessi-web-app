import { describe, expect, it } from 'vitest';
import {
  CROP_SHAPE_CANDIDATES,
  LISTING_CROP_SHAPES,
  LISTING_PHOTO_FRAMES,
  MIN_VISIBLE_SHARE,
  PREVIEW_FRAMES,
  allowedCropShapes,
  describeShare,
  frameView,
  maxCropZoom,
  minimumCropSize,
  visibleShare,
  worstVisibleShare,
  type ListingPhotoFrame,
} from '../photo-frames';

describe('the frames a listing photo is shown in', () => {
  it('previews exactly three: the square card, the listing page and the wide strip', () => {
    expect(PREVIEW_FRAMES.map((frame) => [frame.id, frame.label, frame.aspect])).toEqual([
      ['card', 'Search Results', 1],
      ['stage', 'Listing Page', 5 / 4],
      ['banner', 'Shop Page', 4],
    ]);
  });

  it('previews the narrowest and the widest shape, so every other frame is between them', () => {
    const shapes = LISTING_PHOTO_FRAMES.map((frame) => frame.aspect);
    const previewed = PREVIEW_FRAMES.map((frame) => frame.aspect);
    expect(Math.min(...previewed)).toBe(Math.min(...shapes));
    expect(Math.max(...previewed)).toBe(Math.max(...shapes));
  });
});

describe('visibleShare', () => {
  it('is the share of the photo a frame shows when the photo fills it', () => {
    expect(visibleShare(4 / 3, 1)).toBeCloseTo(0.75);
    expect(visibleShare(1, 4 / 3)).toBeCloseTo(0.75);
    expect(visibleShare(1, 1)).toBe(1);
    expect(visibleShare(4 / 3, 4)).toBeCloseTo(1 / 3);
  });

  it('takes the worst of the everyday frames, and leaves the wide strip out', () => {
    // A square photo: whole on a card, 80% on the listing page, 75% in a 4:3 tile.
    expect(worstVisibleShare(1)).toBeCloseTo(0.75);
    // A 3:4 portrait loses the most in the 4:3 tile.
    expect(worstVisibleShare(3 / 4)).toBeCloseTo(0.5625);
  });
});

describe('allowedCropShapes', () => {
  it('offers Square first, then Landscape, and nothing else', () => {
    expect(LISTING_CROP_SHAPES.map((shape) => shape.label)).toEqual(['Square', 'Landscape']);
    expect(LISTING_CROP_SHAPES[0].ratio).toBe(1);
    expect(LISTING_CROP_SHAPES[1].ratio).toBeCloseTo(4 / 3);
  });

  it('refuses every shape that an everyday frame would cut by more than a quarter', () => {
    const refused = CROP_SHAPE_CANDIDATES.filter((shape) => !LISTING_CROP_SHAPES.includes(shape));
    expect(refused.map((shape) => shape.label)).toEqual(['Wide', 'Widescreen', 'Portrait']);
    for (const shape of refused) {
      expect(worstVisibleShare(shape.ratio)).toBeLessThan(MIN_VISIBLE_SHARE);
    }
    for (const shape of LISTING_CROP_SHAPES) {
      expect(worstVisibleShare(shape.ratio)).toBeGreaterThanOrEqual(MIN_VISIBLE_SHARE - 1e-6);
    }
  });

  it('follows the frames it is given', () => {
    const squareOnly: ListingPhotoFrame[] = [
      {
        id: 'card',
        label: 'Search Results',
        where: '',
        aspect: 1,
        largest: [{ width: 400, height: 400 }],
        preview: true,
        everyday: true,
        surfaces: [],
      },
    ];
    expect(allowedCropShapes(CROP_SHAPE_CANDIDATES, squareOnly).map((s) => s.value)).toEqual([
      'square',
      'landscape',
      'portrait',
    ]);
    // Add a 16:9 frame and only Landscape keeps three quarters in both.
    const strict = [squareOnly[0], { ...squareOnly[0], aspect: 16 / 9 }];
    expect(allowedCropShapes(CROP_SHAPE_CANDIDATES, strict).map((s) => s.value)).toEqual([
      'landscape',
    ]);
  });

  it('ignores a frame that is not everyday', () => {
    const withStrip = LISTING_PHOTO_FRAMES.map((frame) => ({ ...frame }));
    const withoutStrip = withStrip.filter((frame) => frame.everyday);
    expect(allowedCropShapes(CROP_SHAPE_CANDIDATES, withStrip)).toEqual(
      allowedCropShapes(CROP_SHAPE_CANDIDATES, withoutStrip),
    );
  });
});

describe('minimumCropSize', () => {
  it('is four fifths of the listing page photo at its largest', () => {
    expect(minimumCropSize(1)).toEqual({ width: 644, height: 644 });
    expect(minimumCropSize(4 / 3)).toEqual({ width: 768, height: 576 });
  });

  it('never enlarges a crop by more than a quarter, in any everyday frame', () => {
    for (const shape of LISTING_CROP_SHAPES) {
      const min = minimumCropSize(shape.ratio);
      for (const frame of LISTING_PHOTO_FRAMES.filter((f) => f.everyday)) {
        for (const size of frame.largest) {
          expect(size.width / min.width).toBeLessThanOrEqual(1.25);
          expect(size.height / min.height).toBeLessThanOrEqual(1.25);
        }
      }
    }
  });

  it('does not let the wide strip raise it', () => {
    // The strip is 904 wide at its largest; a square crop is still allowed at 644.
    expect(minimumCropSize(1).width).toBeLessThan(904);
  });
});

describe('maxCropZoom', () => {
  it('lets an ordinary 1200×800 photo be cropped to either shape', () => {
    expect(maxCropZoom({ width: 1200, height: 800 }, 1)).toBeGreaterThan(1);
    expect(maxCropZoom({ width: 1200, height: 800 }, 4 / 3)).toBeGreaterThan(1);
  });

  it('is how far a photo can zoom before the crop is too small', () => {
    // 2400×1800 cropped square: the box starts 1800 wide, and may shrink to 644.
    expect(maxCropZoom({ width: 2400, height: 1800 }, 1)).toBeCloseTo(1800 / 644);
    // The same photo cropped 4:3: the box starts at the full 2400.
    expect(maxCropZoom({ width: 2400, height: 1800 }, 4 / 3)).toBeCloseTo(2400 / 768);
  });

  it('is under 1 for a photo too small to crop to the shape at all', () => {
    expect(maxCropZoom({ width: 600, height: 450 }, 1)).toBeLessThan(1);
    expect(maxCropZoom({ width: 600, height: 450 }, 4 / 3)).toBeLessThan(1);
    expect(maxCropZoom({ width: 644, height: 644 }, 1)).toBe(1);
    expect(maxCropZoom({ width: 0, height: 0 }, 1)).toBe(0);
  });
});

describe('frameView', () => {
  it('is the middle of the photo for a centered focal point', () => {
    const view = frameView(4 / 3, 1, { x: 50, y: 50 });
    expect(view.x).toBeCloseTo(0.125);
    expect(view.width).toBeCloseTo(0.75);
    expect(view.y).toBe(0);
    expect(view.height).toBe(1);
  });

  it('slides to the edge the focal point names, like object-position', () => {
    expect(frameView(4 / 3, 1, { x: 0, y: 50 }).x).toBe(0);
    expect(frameView(4 / 3, 1, { x: 100, y: 50 }).x).toBeCloseTo(0.25);
    // A wide strip cuts the top and bottom instead.
    const strip = frameView(4 / 3, 4, { x: 50, y: 100 });
    expect(strip.width).toBe(1);
    expect(strip.height).toBeCloseTo(1 / 3);
    expect(strip.y).toBeCloseTo(2 / 3);
  });

  it('works inside a crop: the frame shows part of the cropped region only', () => {
    // The left half of a 2:1 photo is a square; a square frame shows all of that half.
    const crop = { x: 0, y: 0, width: 0.5, height: 1 };
    expect(frameView(2, 1, null, crop)).toEqual(crop);
    // The listing page (5:4) then trims the top and bottom of that half.
    const stage = frameView(2, 5 / 4, null, crop);
    expect(stage.x).toBe(0);
    expect(stage.width).toBe(0.5);
    expect(stage.height).toBeCloseTo(0.8);
    expect(stage.y).toBeCloseTo(0.1);
  });

  it('never leaves the photo', () => {
    for (const photo of [0.5, 1, 4 / 3, 3]) {
      for (const frame of LISTING_PHOTO_FRAMES) {
        for (const focus of [
          { x: 0, y: 0 },
          { x: 100, y: 100 },
          { x: -20, y: 300 },
        ]) {
          const view = frameView(photo, frame.aspect, focus);
          expect(view.x).toBeGreaterThanOrEqual(0);
          expect(view.y).toBeGreaterThanOrEqual(0);
          expect(view.x + view.width).toBeLessThanOrEqual(1 + 1e-9);
          expect(view.y + view.height).toBeLessThanOrEqual(1 + 1e-9);
        }
      }
    }
  });

  it('shows, in every in-between frame, at least what the narrowest and widest both show', () => {
    // The reason three previews are enough: a subject inside the square and the strip is inside
    // the listing page and the tiles too.
    const focus = { x: 30, y: 70 };
    for (const photo of [3 / 4, 1, 4 / 3, 16 / 9]) {
      const square = frameView(photo, 1, focus);
      const strip = frameView(photo, 4, focus);
      const left = Math.max(square.x, strip.x);
      const right = Math.min(square.x + square.width, strip.x + strip.width);
      const top = Math.max(square.y, strip.y);
      const bottom = Math.min(square.y + square.height, strip.y + strip.height);
      for (const between of [5 / 4, 4 / 3, 3 / 2, 2, 5 / 2]) {
        const view = frameView(photo, between, focus);
        expect(view.x).toBeLessThanOrEqual(left + 1e-9);
        expect(view.x + view.width).toBeGreaterThanOrEqual(right - 1e-9);
        expect(view.y).toBeLessThanOrEqual(top + 1e-9);
        expect(view.y + view.height).toBeGreaterThanOrEqual(bottom - 1e-9);
      }
    }
  });
});

describe('describeShare', () => {
  it('says a share the way a person would', () => {
    expect(describeShare(0.25)).toBe('about a quarter');
    expect(describeShare(1 / 3)).toBe('about a third');
    expect(describeShare(0.5625)).toBe('about half');
    expect(describeShare(0.667)).toBe('about two thirds');
    expect(describeShare(0.75)).toBe('about three quarters');
    expect(describeShare(0.95)).toBe('most');
  });
});

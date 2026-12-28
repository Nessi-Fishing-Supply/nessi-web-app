// @vitest-environment node
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import {
  LISTING_PHOTO_MAX,
  LISTING_THUMBNAIL_EDGE,
  focalCropRegion,
  renderListingPhoto,
  renderListingThumbnail,
} from '../listing-photo-variants';
import { LISTING_THUMBNAIL_SIZE } from '../listing-thumbnail';

function solid(width: number, height: number) {
  return sharp({
    create: { width, height, channels: 3, background: { r: 40, g: 90, b: 60 } },
  })
    .jpeg()
    .toBuffer();
}

describe('listing photo variants', () => {
  it('crops the thumbnail to a 512×512 WebP, large enough for a phone card at 3x', async () => {
    const thumb = await renderListingThumbnail(await solid(3000, 2000));
    const meta = await sharp(thumb).metadata();
    expect(LISTING_THUMBNAIL_EDGE).toBe(512);
    // The client-side srcset split must agree with the file the server writes.
    expect(LISTING_THUMBNAIL_SIZE).toBe(LISTING_THUMBNAIL_EDGE);
    expect([meta.format, meta.width, meta.height]).toEqual(['webp', 512, 512]);
  });

  it('fits the full photo inside 2000px without enlarging a small one', async () => {
    const big = await sharp(await renderListingPhoto(await solid(4000, 3000))).metadata();
    expect([big.format, big.width, big.height]).toEqual(['webp', LISTING_PHOTO_MAX, 1500]);
    const small = await sharp(await renderListingPhoto(await solid(800, 600))).metadata();
    expect([small.width, small.height]).toEqual([800, 600]);
  });
});

describe('focalCropRegion', () => {
  it('cuts the middle square of a landscape photo when the focal point is the center', () => {
    expect(focalCropRegion(3000, 2000, { x: 50, y: 50 })).toEqual({
      left: 500,
      top: 0,
      width: 2000,
      height: 2000,
    });
    expect(focalCropRegion(3000, 2000, null)).toEqual(focalCropRegion(3000, 2000, undefined));
  });

  it('slides a landscape crop sideways only: the vertical focal value changes nothing', () => {
    expect(focalCropRegion(3000, 2000, { x: 0, y: 0 })).toEqual({
      left: 0,
      top: 0,
      width: 2000,
      height: 2000,
    });
    expect(focalCropRegion(3000, 2000, { x: 100, y: 100 })).toEqual({
      left: 1000,
      top: 0,
      width: 2000,
      height: 2000,
    });
    expect(focalCropRegion(3000, 2000, { x: 25, y: 90 }).left).toBe(250);
  });

  it('slides a portrait crop up and down only', () => {
    expect(focalCropRegion(1500, 2000, { x: 0, y: 0 })).toEqual({
      left: 0,
      top: 0,
      width: 1500,
      height: 1500,
    });
    expect(focalCropRegion(1500, 2000, { x: 100, y: 100 })).toEqual({
      left: 0,
      top: 500,
      width: 1500,
      height: 1500,
    });
    expect(focalCropRegion(1500, 2000, { x: 10, y: 20 }).top).toBe(100);
  });

  it('never leaves the photo, whatever the focal point', () => {
    for (const [width, height] of [
      [3000, 2000],
      [1500, 2000],
      [801, 533],
      [1, 5000],
    ]) {
      for (const focus of [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 0, y: 100 },
        { x: 100, y: 100 },
        { x: 33, y: 67 },
        { x: -40, y: 400 },
      ]) {
        const region = focalCropRegion(width, height, focus);
        expect(region.left).toBeGreaterThanOrEqual(0);
        expect(region.top).toBeGreaterThanOrEqual(0);
        expect(region.left + region.width).toBeLessThanOrEqual(width);
        expect(region.top + region.height).toBeLessThanOrEqual(height);
        expect(region.width).toBe(region.height);
      }
    }
  });

  it('keeps the focal point inside the region, at the same percentage across it', () => {
    // The browser's `object-position: x%` rule: the point x% across the photo sits x% across the
    // frame. 30% of 3000 is 900; the region starts at 300, and 900 is 30% across its 2000px.
    const region = focalCropRegion(3000, 2000, { x: 30, y: 50 });
    expect(region.left).toBe(300);
    expect((900 - region.left) / region.width).toBeCloseTo(0.3);
  });

  it('returns the whole photo when it already has the frame’s shape', () => {
    expect(focalCropRegion(1200, 1200, { x: 0, y: 100 })).toEqual({
      left: 0,
      top: 0,
      width: 1200,
      height: 1200,
    });
  });

  it('cuts other shapes too: a 3:2 frame from a square photo slides vertically', () => {
    expect(focalCropRegion(1200, 1200, { x: 50, y: 100 }, 3 / 2)).toEqual({
      left: 0,
      top: 400,
      width: 1200,
      height: 800,
    });
  });
});

/** A landscape photo, red on its left half and blue on its right. */
function leftRedRightBlue(width: number, height: number) {
  const half = Math.floor(width / 2);
  return sharp({ create: { width, height, channels: 3, background: { r: 0, g: 0, b: 255 } } })
    .composite([
      {
        input: {
          create: { width: half, height, channels: 3, background: { r: 255, g: 0, b: 0 } },
        },
        left: 0,
        top: 0,
      },
    ])
    .png()
    .toBuffer();
}

async function centerPixel(image: Buffer) {
  const { data } = await sharp(image)
    .extract({ left: 250, top: 250, width: 1, height: 1 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { r: data[0], b: data[2] };
}

describe('renderListingThumbnail with a focal point', () => {
  it('cuts the square around the focal point: the left of the photo, or the right', async () => {
    const source = await leftRedRightBlue(1200, 400);

    const left = await centerPixel(await renderListingThumbnail(source, { x: 0, y: 50 }));
    expect(left.r).toBeGreaterThan(200);
    expect(left.b).toBeLessThan(60);

    const right = await centerPixel(await renderListingThumbnail(source, { x: 100, y: 50 }));
    expect(right.b).toBeGreaterThan(200);
    expect(right.r).toBeLessThan(60);
  });

  it('is still 512×512, and the same as before when the focal point is the center', async () => {
    const source = await leftRedRightBlue(1200, 400);
    const framed = await sharp(await renderListingThumbnail(source, { x: 80, y: 20 })).metadata();
    expect([framed.format, framed.width, framed.height]).toEqual(['webp', 512, 512]);

    const centered = await renderListingThumbnail(source, { x: 50, y: 50 });
    const plain = await renderListingThumbnail(source);
    expect(centered.equals(plain)).toBe(true);
  });

  it('measures the focal point on the upright photo when EXIF turns it', async () => {
    // Stored pixels are landscape (red left, blue right) with orientation 6: shown upright it is
    // a portrait with red on top and blue at the bottom.
    const turned = await sharp(await leftRedRightBlue(1200, 400))
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();

    const top = await centerPixel(await renderListingThumbnail(turned, { x: 50, y: 0 }));
    expect(top.r).toBeGreaterThan(200);
    const bottom = await centerPixel(await renderListingThumbnail(turned, { x: 50, y: 100 }));
    expect(bottom.b).toBeGreaterThan(200);
  });
});

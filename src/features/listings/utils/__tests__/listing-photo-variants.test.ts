// @vitest-environment node
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import {
  LISTING_PHOTO_MAX,
  LISTING_THUMBNAIL_EDGE,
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

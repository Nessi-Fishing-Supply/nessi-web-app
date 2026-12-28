/**
 * The two files `POST /api/listings/upload` stores for every listing photo, and the one place
 * their sizes live. `scripts/regenerate-thumbnails.mjs` imports this file too (Node strips the
 * types), so a size change here and a regeneration run always agree.
 *
 * - Full: fits inside 2000×2000, never enlarged, WebP q80. The gallery stage and photo viewer.
 * - Thumbnail: a 512×512 cover crop around the photo's focal point (`focalCropRegion`; the
 *   center when the seller never framed it), WebP q68 at effort 6. Everything at or under a
 *   card's width.
 *   512 is a phone card at 3x (about 477px); `listingThumbnail()` sends wider srcset candidates
 *   to the full photo. q68 at effort 6 keeps a typical thumbnail near 23KB (a 400px q70 crop was
 *   about 17KB), and the optimizer re-encodes it at q75 anyway.
 *
 * Keep this file free of path aliases and non-erasable TypeScript: the script loads it directly.
 */
import sharp from 'sharp';

export const LISTING_PHOTO_MAX = 2000;
export const LISTING_PHOTO_QUALITY = 80;
export const LISTING_THUMBNAIL_EDGE = 512;
export const LISTING_THUMBNAIL_QUALITY = 68;

/** The full-size WebP of a listing photo. */
export function renderListingPhoto(input: Buffer): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize(LISTING_PHOTO_MAX, LISTING_PHOTO_MAX, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: LISTING_PHOTO_QUALITY })
    .toBuffer();
}

export interface CropRegion {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The part of a `width` × `height` photograph a frame of `aspect` (width / height) shows when it
 * is filled (`object-fit: cover`) with `object-position: x% y%`: the largest region of that shape,
 * slid along the one axis that overflows so that the point `x%` across the photo sits `x%` across
 * the frame. It is the same arithmetic the browser does, so a thumbnail cut with it and the full
 * photo positioned by CSS show the same framing; the focal point is always in view, and at 0 or
 * 100 the region sits flush against that edge (it can never leave the photo).
 */
export function focalCropRegion(
  width: number,
  height: number,
  focus: { x: number; y: number } | null | undefined,
  aspect = 1,
): CropRegion {
  const x = Math.min(100, Math.max(0, focus?.x ?? 50));
  const y = Math.min(100, Math.max(0, focus?.y ?? 50));

  if (width / height > aspect) {
    // Wider than the frame: full height, slide sideways.
    const regionWidth = Math.max(1, Math.min(width, Math.round(height * aspect)));
    return {
      left: Math.round(((width - regionWidth) * x) / 100),
      top: 0,
      width: regionWidth,
      height,
    };
  }
  // Taller than the frame (or the same shape): full width, slide up and down.
  const regionHeight = Math.max(1, Math.min(height, Math.round(width / aspect)));
  return {
    left: 0,
    top: Math.round(((height - regionHeight) * y) / 100),
    width,
    height: regionHeight,
  };
}

/**
 * The square `thumbs/` WebP of a listing photo, cut around `focus` (`listing_photos.focal_x` /
 * `focal_y`). With no focus, or the center, it is the plain center crop it always was.
 */
export async function renderListingThumbnail(
  input: Buffer,
  focus?: { x: number; y: number } | null,
): Promise<Buffer> {
  const pipeline = sharp(input).rotate();

  if (focus && (focus.x !== 50 || focus.y !== 50)) {
    // The region is in the upright photo's coordinates: EXIF orientations 5–8 turn the stored
    // pixels a quarter, so their width and height swap. `rotate()` before `extract()` makes sharp
    // turn the image first and cut second.
    const meta = await sharp(input).metadata();
    const turned = (meta.orientation ?? 1) >= 5;
    const width = turned ? meta.height : meta.width;
    const height = turned ? meta.width : meta.height;
    if (width && height) pipeline.extract(focalCropRegion(width, height, focus));
  }

  return pipeline
    .resize(LISTING_THUMBNAIL_EDGE, LISTING_THUMBNAIL_EDGE, { fit: 'cover' })
    .webp({ quality: LISTING_THUMBNAIL_QUALITY, effort: 6 })
    .toBuffer();
}

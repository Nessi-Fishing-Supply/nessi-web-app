/**
 * The two files `POST /api/listings/upload` stores for every listing photo, and the one place
 * their sizes live. `scripts/regenerate-thumbnails.mjs` imports this file too (Node strips the
 * types), so a size change here and a regeneration run always agree.
 *
 * - Full: fits inside 2000×2000, never enlarged, WebP q80. The gallery stage and photo viewer.
 * - Thumbnail: a 512×512 cover crop, WebP q68 at effort 6. Everything at or under a card's width.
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

/** The square `thumbs/` WebP of a listing photo. */
export function renderListingThumbnail(input: Buffer): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize(LISTING_THUMBNAIL_EDGE, LISTING_THUMBNAIL_EDGE, { fit: 'cover' })
    .webp({ quality: LISTING_THUMBNAIL_QUALITY, effort: 6 })
    .toBuffer();
}

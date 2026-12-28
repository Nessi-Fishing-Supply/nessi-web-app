import type { PhotoFocus } from '@/components/media/photo';

/**
 * A listing photo's focal point: the part of the photograph that stays in view wherever a frame
 * crops it. Stored as `listing_photos.focal_x` / `focal_y` (percent from the left and the top,
 * 0–100, default 50 / 50) and, for the cover, copied to `listings.cover_focal_x` /
 * `cover_focal_y` by a database trigger so anything that reads a listing without its photos (a
 * cart line, an order, a message thread) can still frame the cover.
 *
 * Every cropped rendering passes one of these to `Photo`'s `focus`:
 *
 *   <Photo {...listingThumbnail(photo.image_url, photo.thumbnail_url)!} focus={photoFocus(photo)} />
 *   <Photo {...listingThumbnail(listing.cover_photo_url)!} focus={coverFocus(listing)} />
 */
export type { PhotoFocus };

export const FOCAL_CENTER: PhotoFocus = { x: 50, y: 50 };

export function isCenteredFocus(focus: PhotoFocus | null | undefined): boolean {
  return !focus || (focus.x === 50 && focus.y === 50);
}

/** A whole number from 0 to 100, or null: the only values the database accepts. */
export function parseFocalValue(value: unknown): number | null {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isInteger(number)) return null;
  return number >= 0 && number <= 100 ? number : null;
}

/** Keeps a focal value a whole number inside 0–100 (pointer and keyboard arithmetic). */
export function clampFocalValue(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function toFocus(x: number | null | undefined, y: number | null | undefined) {
  const focus = { x: x ?? 50, y: y ?? 50 };
  return isCenteredFocus(focus) ? undefined : focus;
}

/** The focal point of one `listing_photos` row; undefined when it is the center. */
export function photoFocus(
  photo: { focal_x?: number | null; focal_y?: number | null } | null | undefined,
): PhotoFocus | undefined {
  return photo ? toFocus(photo.focal_x, photo.focal_y) : undefined;
}

/** The focal point of a listing's cover (`cover_photo_url`); undefined when it is the center. */
export function coverFocus(
  listing: { cover_focal_x?: number | null; cover_focal_y?: number | null } | null | undefined,
): PhotoFocus | undefined {
  return listing ? toFocus(listing.cover_focal_x, listing.cover_focal_y) : undefined;
}

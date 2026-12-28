/**
 * The 512×512 thumbnail of a listing photo, for anything that renders a photo small.
 *
 * `POST /api/listings/upload` writes two objects per photo: the full image at
 * `listing-images/{user_id}/{listing_id}/{uuid}.webp` (up to 2000px) and a 512×512 cover crop at
 * `listing-images/{user_id}/{listing_id}/thumbs/{uuid}.webp`. `listing_photos.thumbnail_url` holds
 * the second, but `listings.cover_photo_url` (what carts, orders, checkout, the ticker and thread
 * headers carry) is the full image. Rendering a 64px row from it makes the optimizer fetch and
 * shrink a 2000px source for every thumbnail; the `thumbs/` object is already the right size.
 *
 * Use it for every rendering at or under a card's width: cards, rows, cart lines, order and sale
 * thumbnails, the gallery's thumbnail rail, message context. Never for the listing page's gallery
 * stage or the photo viewer, which need the full image.
 *
 * The thumbnail is used wherever the rendered width × device pixel ratio is at most 512px (a
 * phone card at 3x is ~477px). Wider candidates still need the full photo, so the source also
 * carries `largeSrc` + `srcMaxWidth`: `Photo` builds its srcset so every candidate up to 512w
 * comes from the thumbnail and every wider one from the full image, both through the optimizer.
 * Spread the whole result into `Photo`; never pass `src` alone to a surface that can render wider
 * than 512 device pixels (a tablet card at 2x is ~600).
 *
 * Seed photography (Unsplash) and anything outside `listing-images` has no thumbnail: those
 * return the full URL with no fallback. A derived URL is a guess about storage (a photo uploaded
 * before thumbnails existed would 404), so `listingThumbnail` pairs it with the full image as
 * `fallbackSrc`, which `Photo` swaps to on error.
 */

const LISTING_IMAGES = '/storage/v1/object/public/listing-images/';

/** The edge of the square `thumbs/` object `POST /api/listings/upload` writes, in pixels. */
export const LISTING_THUMBNAIL_SIZE = 512;

/** The `thumbs/` URL for a full listing photo in Storage, or null when there is none to derive. */
export function listingThumbnailUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  const at = parsed.pathname.indexOf(LISTING_IMAGES);
  if (at === -1) return null;

  const objectPath = parsed.pathname.slice(at + LISTING_IMAGES.length);
  const segments = objectPath.split('/');
  if (segments.length === 4 && segments[2] === 'thumbs') return url;
  // {user_id}/{listing_id}/{file}: the shape the upload route writes, and nothing else.
  if (segments.length !== 3 || segments.some((segment) => segment === '')) return null;

  const [userId, listingId, file] = segments;
  parsed.pathname = `${parsed.pathname.slice(0, at)}${LISTING_IMAGES}${userId}/${listingId}/thumbs/${file}`;
  return parsed.toString();
}

export interface ThumbnailSource {
  src: string;
  /** The full image, to load if the thumbnail does not exist. */
  fallbackSrc?: string;
  /** The full image, for srcset candidates wider than the thumbnail. */
  largeSrc?: string;
  /** The widest candidate `src` serves without upscaling (the thumbnail's edge). */
  srcMaxWidth?: number;
}

/**
 * What to render for a small listing photo: the stored thumbnail, else one derived from the full
 * URL, else the full URL itself. Null when there is no photo.
 */
export function listingThumbnail(
  fullUrl: string | null | undefined,
  storedThumbnailUrl?: string | null,
): ThumbnailSource | null {
  const thumbnail = storedThumbnailUrl || listingThumbnailUrl(fullUrl);
  if (thumbnail) {
    if (fullUrl && fullUrl !== thumbnail) {
      return {
        src: thumbnail,
        fallbackSrc: fullUrl,
        largeSrc: fullUrl,
        srcMaxWidth: LISTING_THUMBNAIL_SIZE,
      };
    }
    return { src: thumbnail, fallbackSrc: undefined };
  }
  return fullUrl ? { src: fullUrl, fallbackSrc: undefined } : null;
}

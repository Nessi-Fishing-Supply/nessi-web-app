/**
 * Planning `PUT /api/listings/[id]/photos`: the seller's final photo order for a listing. Every
 * photo the order leaves out is deleted (its row and both storage objects, full size and
 * `thumbs/`), the rest take positions 0..n-1, and the first becomes the cover.
 *
 * Pure so it can be tested without a database; the route carries the plan out.
 */

export const MAX_LISTING_PHOTOS = 12;

const STORAGE_MARKER = '/storage/v1/object/public/listing-images/';

interface StoredPhoto {
  id: string;
  image_url: string;
  thumbnail_url: string | null;
}

export type PhotoSyncPlan =
  | {
      ok: true;
      positions: { id: string; position: number }[];
      removeIds: string[];
      /** Paths in the `listing-images` bucket, only ever under the seller's own `{user_id}/`. */
      removePaths: string[];
      coverUrl: string | null;
    }
  | { ok: false; error: string };

/** The object path of a public `listing-images` URL (`{user_id}/{listing_id}/…`), or null. */
export function listingPhotoStoragePath(publicUrl: string | null): string | null {
  if (!publicUrl) return null;
  try {
    const { pathname } = new URL(publicUrl);
    const at = pathname.indexOf(STORAGE_MARKER);
    return at === -1 ? null : decodeURIComponent(pathname.slice(at + STORAGE_MARKER.length));
  } catch {
    return null;
  }
}

export function planPhotoSync(
  existing: StoredPhoto[],
  order: string[],
  userId: string,
): PhotoSyncPlan {
  if (order.length > MAX_LISTING_PHOTOS) {
    return { ok: false, error: `A listing can have at most ${MAX_LISTING_PHOTOS} photos.` };
  }
  if (new Set(order).size !== order.length) {
    return { ok: false, error: 'A photo appears twice.' };
  }
  const byId = new Map(existing.map((p) => [p.id, p]));
  if (order.some((id) => !byId.has(id))) {
    return { ok: false, error: 'A photo is not on this listing.' };
  }

  const keep = new Set(order);
  const removed = existing.filter((p) => !keep.has(p.id));
  const removePaths = removed
    .flatMap((p) => [
      listingPhotoStoragePath(p.image_url),
      listingPhotoStoragePath(p.thumbnail_url),
    ])
    .filter((path): path is string => !!path && path.startsWith(`${userId}/`));

  const cover = order.length > 0 ? byId.get(order[0])! : null;

  return {
    ok: true,
    positions: order.map((id, position) => ({ id, position })),
    removeIds: removed.map((p) => p.id),
    removePaths,
    coverUrl: cover ? (cover.thumbnail_url ?? cover.image_url) : null,
  };
}

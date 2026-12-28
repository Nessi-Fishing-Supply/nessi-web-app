import { createClient } from '@/libs/supabase/server';
import { canManageListing } from '@/libs/shop-permissions';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import { renderListingThumbnail } from '@/features/listings/utils/listing-photo-variants';
import { parseFocalValue } from '@/features/listings/utils/photo-focus';
import { listingPhotoStoragePath } from '@/features/listings/utils/photo-sync';

export const runtime = 'nodejs';

const BUCKET = 'listing-images';

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: AUTH_CACHE_HEADERS });
}

/**
 * A new thumbnail for a re-framed photo, or null when the photo has none to redo (seed
 * photography outside the bucket) or the full image could not be read. It is a NEW object under
 * the acting member's own folder, so its URL changes with its content (images are cached for 31
 * days) and Storage's per-member policies allow the write whoever uploaded the original.
 */
async function writeFramedThumbnail(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  listingId: string,
  imageUrl: string,
  focus: { x: number; y: number },
): Promise<{ url: string; path: string } | null> {
  const fullPath = listingPhotoStoragePath(imageUrl);
  if (!fullPath) return null;

  // Read through the bucket's own public URL, rebuilt from the object path: never a URL taken
  // from the row as it stands.
  const {
    data: { publicUrl: source },
  } = supabase.storage.from(BUCKET).getPublicUrl(fullPath);
  const response = await fetch(source);
  if (!response.ok) return null;

  const thumbnail = await renderListingThumbnail(Buffer.from(await response.arrayBuffer()), focus);
  const path = `${userId}/${listingId}/thumbs/${crypto.randomUUID()}.webp`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, thumbnail, { contentType: 'image/webp', upsert: false });
  if (error) {
    console.error('Framed thumbnail upload error:', error);
    return null;
  }

  const {
    data: { publicUrl: url },
  } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return { url, path };
}

// Saves where a seller framed one listing photo, so cards and thumbnails keep that part in view.
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string; photoId: string }> },
) {
  const { id, photoId } = await context.params;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return json({ error: 'Unauthorized' }, 401);

    const body = await req.json().catch(() => null);
    const focalX = parseFocalValue(body?.focal_x);
    const focalY = parseFocalValue(body?.focal_y);
    if (focalX === null || focalY === null) {
      return json({ error: 'focal_x and focal_y must be whole numbers from 0 to 100' }, 400);
    }

    const { data: listing } = await supabase
      .from('listings')
      .select('id, seller_id, shop_id, cover_photo_url')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();
    if (!listing) return json({ error: 'Listing not found' }, 404);
    if (!(await canManageListing(user.id, listing))) return json({ error: 'Forbidden' }, 403);

    const { data: photo } = await supabase
      .from('listing_photos')
      .select('id, listing_id, image_url, thumbnail_url, focal_x, focal_y')
      .eq('id', photoId)
      .eq('listing_id', id)
      .maybeSingle();
    if (!photo) return json({ error: 'Photo not found' }, 404);

    if (photo.focal_x === focalX && photo.focal_y === focalY) return json({ photo });

    // The thumbnail is a crop, so it is cut again around the new point. If that fails the photo
    // keeps its old thumbnail and only the focal point moves: the full image still frames right.
    const framed = await writeFramedThumbnail(supabase, user.id, id, photo.image_url, {
      x: focalX,
      y: focalY,
    }).catch((error) => {
      console.error('Framed thumbnail error:', error);
      return null;
    });

    const { data: updated, error: updateError } = await supabase
      .from('listing_photos')
      .update({
        focal_x: focalX,
        focal_y: focalY,
        ...(framed && { thumbnail_url: framed.url }),
      })
      .eq('id', photoId)
      .eq('listing_id', id)
      .select()
      .single();

    if (updateError || !updated) {
      console.error('Listing photo focal point error:', updateError);
      if (framed) await supabase.storage.from(BUCKET).remove([framed.path]);
      return json({ error: 'Couldn’t save the framing' }, 500);
    }

    if (framed) {
      // The cover is stored on the listing as its thumbnail's URL: move it to the new object.
      if (photo.thumbnail_url && listing.cover_photo_url === photo.thumbnail_url) {
        await supabase.from('listings').update({ cover_photo_url: framed.url }).eq('id', id);
      }
      // Only ever under the acting member's own folder (Storage's policy says the same); another
      // member's stray thumbnail is only storage, and nothing points at it any more.
      const oldPath = listingPhotoStoragePath(photo.thumbnail_url);
      if (oldPath && oldPath.startsWith(`${user.id}/`) && oldPath.includes('/thumbs/')) {
        const { error } = await supabase.storage.from(BUCKET).remove([oldPath]);
        if (error) console.warn('Old thumbnail cleanup:', error.message);
      }
    }

    return json({ photo: updated });
  } catch (error) {
    console.error('Listing photo framing error:', error);
    return json({ error: 'Couldn’t save the framing' }, 500);
  }
}

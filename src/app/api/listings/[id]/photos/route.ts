import { createClient } from '@/libs/supabase/server';
import { canManageListing } from '@/libs/shop-permissions';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import { planPhotoSync } from '@/features/listings/utils/photo-sync';

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: AUTH_CACHE_HEADERS });
}

// Saves the seller's photo order for a listing and removes the photos they took out.
export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return json({ error: 'Unauthorized' }, 401);

    const body = await req.json().catch(() => null);
    const order = body?.order;
    if (!Array.isArray(order) || order.some((v: unknown) => typeof v !== 'string')) {
      return json({ error: 'order must be a list of photo ids' }, 400);
    }

    const { data: listing } = await supabase
      .from('listings')
      .select('id, seller_id, shop_id')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();
    if (!listing) return json({ error: 'Listing not found' }, 404);
    if (!(await canManageListing(user.id, listing))) return json({ error: 'Forbidden' }, 403);

    const { data: existing, error: photosError } = await supabase
      .from('listing_photos')
      .select('id, image_url, thumbnail_url')
      .eq('listing_id', id);
    if (photosError) {
      console.error('Listing photos read error:', photosError);
      return json({ error: 'Failed to read photos' }, 500);
    }

    const plan = planPhotoSync(existing ?? [], order as string[], user.id);
    if (!plan.ok) return json({ error: plan.error }, 400);

    if (plan.removeIds.length > 0) {
      const { error } = await supabase.from('listing_photos').delete().in('id', plan.removeIds);
      if (error) {
        console.error('Listing photos delete error:', error);
        return json({ error: 'Failed to remove photos' }, 500);
      }
      if (plan.removePaths.length > 0) {
        const { error: storageError } = await supabase.storage
          .from('listing-images')
          .remove(plan.removePaths);
        // The rows are gone, so the listing is right; a stray object is only storage.
        if (storageError) console.warn('Listing photo storage cleanup:', storageError.message);
      }
    }

    for (const { id: photoId, position } of plan.positions) {
      const { error } = await supabase
        .from('listing_photos')
        .update({ position })
        .eq('id', photoId)
        .eq('listing_id', id);
      if (error) {
        console.error('Listing photo position error:', error);
        return json({ error: 'Failed to save the photo order' }, 500);
      }
    }

    await supabase.from('listings').update({ cover_photo_url: plan.coverUrl }).eq('id', id);

    const { data: photos } = await supabase
      .from('listing_photos')
      .select('*')
      .eq('listing_id', id)
      .order('position', { ascending: true });

    return json({ photos: photos ?? [] });
  } catch (error) {
    console.error('Listing photos sync error:', error);
    return json({ error: 'Failed to save photos' }, 500);
  }
}

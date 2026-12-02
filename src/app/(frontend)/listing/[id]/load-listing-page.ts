import { cache } from 'react';
import { getListingWithSellerServer } from '@/features/listings/services/listing-server';
import { isBlockedByServer } from '@/features/blocks';
import { createClient } from '@/libs/supabase/server';

/**
 * Everything that decides whether `/listing/[id]` exists for this viewer: the row, a public
 * status, and no block between viewer and seller. `null` means 404.
 *
 * Cached per request, so the segment layout (which 404s before anything streams) and the page
 * share one lookup.
 */
export const loadListingPage = cache(async (id: string) => {
  const listing = await getListingWithSellerServer(id);
  if (!listing || (listing.status !== 'active' && listing.status !== 'sold')) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const currentUserId = user?.id ?? null;

  if (await isBlockedByServer(currentUserId, listing.seller_id)) return null;
  return { listing, currentUserId };
});

import { cache } from 'react';
import { getListingWithSellerServer } from '@/features/listings/services/listing-server';
import { isBlockedByServer } from '@/features/blocks';
import { isBlockedEitherWayServer } from '@/features/blocks/services/block-server';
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
  // The seller did not block the viewer (that 404s above), but the viewer may have blocked the
  // seller: the listing stays readable, while offers and messages to them are closed. The page
  // says so on "Make an offer" instead of failing after the offer is submitted.
  const offersUnavailable = currentUserId
    ? await isBlockedEitherWayServer(currentUserId, [listing.seller_id], supabase)
    : false;
  return { listing, currentUserId, offersUnavailable };
});

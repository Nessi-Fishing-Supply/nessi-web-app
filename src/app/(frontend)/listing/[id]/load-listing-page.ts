import { cache } from 'react';
import { getListingWithSellerServer } from '@/features/listings/services/listing-server';
import { isBlockedByServer } from '@/features/blocks';
import {
  blockedListingIdsForBuyer,
  listingAnswererServer,
} from '@/features/blocks/services/trade-access-server';
import { createClient } from '@/libs/supabase/server';

/**
 * Everything that decides whether `/listing/[id]` exists for this viewer: the row, a public
 * status, and no block of the viewer by the person the listing answers to: its shop's owner for a
 * shop listing (whoever on the staff listed it), else its seller — the shared trade-access rule
 * (`src/features/blocks/services/trade-access-server.ts`). `null` means 404. A buyer with an
 * unfinished order from a seller who has since blocked them keeps the order and its conversation
 * (blocks AGENTS.md), but their order does not link here, so the 404 stands.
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

  if (currentUserId) {
    const answerer = await listingAnswererServer(listing);
    if (answerer && (await isBlockedByServer(currentUserId, answerer))) return null;
  }
  // The other side did not block the viewer (that 404s above), but the viewer may have blocked
  // them: the listing stays readable, while offers and messages are closed. The page says so on
  // "Make an offer" instead of failing after the offer is submitted.
  const offersUnavailable = currentUserId
    ? (await blockedListingIdsForBuyer(currentUserId, [listing])).has(listing.id)
    : false;
  return { listing, currentUserId, offersUnavailable };
});

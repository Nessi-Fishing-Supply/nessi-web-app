import { createAdminClient } from '@/libs/supabase/admin';
import {
  listingOfferOutcomeText,
  type ListingOfferOutcome,
} from '@/features/messaging/utils/offer-state';

/**
 * The listing sold (to someone other than `buyerId`), was marked sold by hand, or was taken down:
 * every offer on it that was still open — pending, or accepted and not used — can no longer happen.
 *
 * `end_listing_offers()` ends each offer row (`ended_at`, `ended_reason`) and rewrites its
 * notifications to say how it ended (marked read) in one transaction, so what the buyer reads and
 * what checkout allows agree: an ended offer cannot be answered or priced at checkout, and
 * reactivating the listing does not revive it. Server-only; never throws.
 */
export async function settleListingOffersServer(
  listingId: string,
  outcome: ListingOfferOutcome,
  { buyerId }: { buyerId?: string } = {},
): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: listing } = await admin
      .from('listings')
      .select('title')
      .eq('id', listingId)
      .maybeSingle();
    const bodies = listingOfferOutcomeText(listing?.title ?? 'A listing', outcome);

    // The buyer who just bought it is told by the order, not by "sold to another buyer".
    const { error } = await admin.rpc('end_listing_offers', {
      p_listing_id: listingId,
      p_reason: outcome,
      p_except_buyer: (buyerId ?? null) as string,
      p_buyer_body: bodies.buyer,
      p_seller_body: bodies.seller,
    });
    if (error) console.error('[settleListingOffers] end_listing_offers failed', error.message);
  } catch (error) {
    console.error('[settleListingOffers] failed', String(error));
  }
}

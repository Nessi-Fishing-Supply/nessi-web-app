import { createAdminClient } from '@/libs/supabase/admin';
import { resolveNotificationsServer } from '@/features/notifications/services/resolve-notifications';
import type { NotificationType } from '@/features/notifications/types/notification';

/** Every notification an offer can leave behind, on either side. */
const OFFER_NOTIFICATION_TYPES: NotificationType[] = [
  'offer_received',
  'offer_countered',
  'offer_accepted',
];

/** How the listing left the market. */
export type ListingOfferOutcome = 'sold' | 'unavailable';

function outcomeBodies(title: string, outcome: ListingOfferOutcome) {
  if (outcome === 'sold') {
    return {
      buyer: `${title}. It sold to another buyer, so this offer has ended.`,
      seller: `${title}. Sold to another buyer.`,
    };
  }
  const ended = `${title}. No longer listed, so this offer has ended.`;
  return { buyer: ended, seller: ended };
}

/**
 * The listing sold (to someone other than `buyerId`) or was taken down: every offer on it that was
 * still open — pending, or accepted and not used — can no longer happen. Their notifications stop
 * saying "accepted, check out within 4 hours" or "offered $X", say how it ended, and are marked
 * read, the same way an answered or consumed offer's are. Server-only; never throws.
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
    const title = listing?.title ?? 'A listing';

    let query = admin
      .from('offers')
      .select('id, buyer_id, status')
      .eq('listing_id', listingId)
      .in('status', ['pending', 'accepted'])
      .is('consumed_at', null);
    // The buyer who just bought it is told by the order, not by "sold to another buyer".
    if (buyerId) query = query.neq('buyer_id', buyerId);
    const { data: offers, error } = await query;
    if (error) {
      console.error('[settleListingOffers] offers lookup failed', error.message);
      return;
    }

    const bodies = outcomeBodies(title, outcome);
    for (const offer of offers ?? []) {
      await resolveNotificationsServer(
        { types: OFFER_NOTIFICATION_TYPES, offerId: offer.id, userId: offer.buyer_id },
        { body: bodies.buyer },
      );
      await resolveNotificationsServer(
        { types: OFFER_NOTIFICATION_TYPES, offerId: offer.id, excludeUserId: offer.buyer_id },
        { body: bodies.seller },
      );
    }
  } catch (error) {
    console.error('[settleListingOffers] failed', String(error));
  }
}

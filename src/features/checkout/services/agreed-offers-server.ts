import type { SupabaseClient } from '@supabase/supabase-js';

export type AgreedOffer = { offerId: string; amountCents: number };

/**
 * The offers that price a line right now, per listing: accepted for this buyer, inside the
 * checkout window, and not yet used by an order (`consumed_at`). An accepted offer buys one unit,
 * once — `create_checkout_order()` consumes it in the transaction that creates the order. The cart
 * and checkout both read it here, so they show the same price. The lowest wins if there are two.
 *
 * Works with the buyer's own client (offers RLS lets a buyer read their offers) or the service
 * role (always scoped by `buyerId`).
 */
export async function getAgreedOffers(
  client: SupabaseClient,
  buyerId: string,
  listingIds: string[],
): Promise<Map<string, AgreedOffer>> {
  const agreed = new Map<string, AgreedOffer>();
  if (listingIds.length === 0) return agreed;
  const { data } = await client
    .from('offers')
    .select('id, listing_id, amount_cents')
    .eq('buyer_id', buyerId)
    .eq('status', 'accepted')
    .is('consumed_at', null)
    // Ended with its listing (sold elsewhere, marked sold, taken down): never revived.
    .is('ended_at', null)
    .gt('expires_at', new Date().toISOString())
    .in('listing_id', listingIds);
  for (const o of (data ?? []) as { id: string; listing_id: string; amount_cents: number }[]) {
    const prior = agreed.get(o.listing_id);
    if (!prior || o.amount_cents < prior.amountCents) {
      agreed.set(o.listing_id, { offerId: o.id, amountCents: o.amount_cents });
    }
  }
  return agreed;
}

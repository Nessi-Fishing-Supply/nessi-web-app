import { createClient } from '@/libs/supabase/server';
import type {
  ListingStatus,
  ListingWithPhotos,
  SellerListing,
} from '@/features/listings/types/listing';

export type SellerListingsScope =
  | { type: 'member'; userId: string }
  | { type: 'shop'; shopId: string };

/**
 * The listing manager's rows, as `GET /api/listings/seller` sends them: the member's own listings
 * (not made as a shop), or a shop's. Read with the request's session, so RLS decides: a member
 * reads their own drafts (`seller_id = auth.uid()`), shop staff with Listings (view) read every
 * listing of their shop, drafts included (`shop_member_has_permission`). The caller still checks
 * the shop permission first so a refusal is a 403, not an empty list.
 *
 * A buyer's live checkout hold ("held until 3:42 PM") comes from `listing_hold_ends`, which
 * returns only the end time of holds on listings the caller manages, never who holds them. The
 * whole read is user-scoped, so the dashboard can prefetch it on the server.
 */
export async function getSellerListingsServer(
  scope: SellerListingsScope,
  status?: ListingStatus | null,
): Promise<SellerListing[]> {
  const supabase = await createClient();
  let query = supabase.from('listings').select('*, listing_photos(*)').is('deleted_at', null);
  query =
    scope.type === 'shop'
      ? query.eq('shop_id', scope.shopId)
      : query.eq('seller_id', scope.userId).is('shop_id', null);
  if (status) query = query.eq('status', status);

  const { data, error } = await query
    .order('updated_at', { ascending: false })
    .order('position', { referencedTable: 'listing_photos', ascending: true });
  if (error) throw new Error(`Couldn’t fetch seller listings: ${error.message}`);

  const rows = (data ?? []) as ListingWithPhotos[];
  const reservedIds = rows.filter((l) => l.status === 'reserved').map((l) => l.id);
  const holdUntil = new Map<string, string>();
  if (reservedIds.length > 0) {
    const { data: holds, error: holdError } = await supabase.rpc('listing_hold_ends', {
      p_listing_ids: reservedIds,
    });
    // The hold time is a courtesy: without it the row still says "Reserved".
    if (holdError) console.error('Seller listings hold lookup error:', holdError);
    for (const hold of holds ?? []) holdUntil.set(hold.listing_id, hold.reserved_until);
  }

  return rows.map((l) => ({ ...l, hold_until: holdUntil.get(l.id) ?? null }));
}

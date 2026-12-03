import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import type {
  ListingStatus,
  ListingWithPhotos,
  SellerListing,
} from '@/features/listings/types/listing';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import { requireShopPermission } from '@/libs/shop-permissions';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Returns the seller's own listings, or the shop's, optionally filtered by status.
export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: AUTH_CACHE_HEADERS },
      );
    }

    const status = new URL(req.url).searchParams.get('status') as ListingStatus | null;
    const contextHeader = req.headers.get('X-Nessi-Context') ?? 'member';
    const isShopContext = contextHeader.startsWith('shop:');
    const shopId = isShopContext ? contextHeader.replace('shop:', '') : null;

    // Shop context: the shop's listings, whoever on the staff listed them, for anyone whose role
    // includes Listings (view). Staff may not read another member's drafts under RLS, so the rows
    // come through the admin client once the permission check has passed.
    let query;
    if (isShopContext && shopId) {
      if (!UUID_RE.test(shopId)) {
        return NextResponse.json(
          { error: 'Invalid shop ID format' },
          { status: 400, headers: AUTH_CACHE_HEADERS },
        );
      }
      const permitted = await requireShopPermission(req, 'listings', 'view');
      if (permitted instanceof NextResponse) return permitted;

      query = createAdminClient()
        .from('listings')
        .select('*, listing_photos(*)')
        .eq('shop_id', shopId)
        .is('deleted_at', null);
    } else {
      query = supabase
        .from('listings')
        .select('*, listing_photos(*)')
        .eq('seller_id', user.id)
        .is('shop_id', null)
        .is('deleted_at', null);
    }

    if (status) {
      query = query.eq('status', status);
    }

    query = query
      .order('updated_at', { ascending: false })
      .order('position', { referencedTable: 'listing_photos', ascending: true });

    const { data: listings, error } = await query;

    if (error) {
      console.error('Seller listings fetch error:', error);
      return NextResponse.json(
        { error: 'Failed to fetch seller listings' },
        { status: 500, headers: AUTH_CACHE_HEADERS },
      );
    }

    const rows = (listings ?? []) as ListingWithPhotos[];

    // A buyer's live checkout hold, so the manager can say "held until 3:42 PM". A seller cannot
    // read a buyer's reservation row under RLS, so the end time comes through the admin client,
    // and only for the seller's own `reserved` rows. A lapsed hold is left out: it is no hold.
    const reservedIds = rows.filter((l) => l.status === 'reserved').map((l) => l.id);
    const holdUntil = new Map<string, string>();
    if (reservedIds.length > 0) {
      const { data: holds, error: holdError } = await createAdminClient()
        .from('reservations')
        .select('listing_id, reserved_until')
        .in('listing_id', reservedIds)
        .gt('reserved_until', new Date().toISOString());
      if (holdError) console.error('Seller listings hold lookup error:', holdError);
      for (const hold of holds ?? []) holdUntil.set(hold.listing_id, hold.reserved_until);
    }

    const body: SellerListing[] = rows.map((l) => ({
      ...l,
      hold_until: holdUntil.get(l.id) ?? null,
    }));

    return NextResponse.json(body, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error fetching seller listings:', error);
    return NextResponse.json(
      { error: 'Failed to fetch seller listings' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

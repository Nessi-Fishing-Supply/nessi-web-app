import { createClient } from '@/libs/supabase/server';
import type { ListingStatus } from '@/features/listings/types/listing';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import { requireShopPermission } from '@/libs/shop-permissions';
import { getSellerListingsServer } from '@/features/listings/services/seller-listings-server';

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
    // includes Listings (view). RLS lets exactly those staff read the shop's drafts too, so the
    // rows come through the caller's own session (the same read the dashboard prefetches).
    if (isShopContext && shopId) {
      if (!UUID_RE.test(shopId)) {
        return NextResponse.json(
          { error: 'Invalid shop ID format' },
          { status: 400, headers: AUTH_CACHE_HEADERS },
        );
      }
      const permitted = await requireShopPermission(req, 'listings', 'view');
      if (permitted instanceof NextResponse) return permitted;
    }

    const body = await getSellerListingsServer(
      isShopContext && shopId ? { type: 'shop', shopId } : { type: 'member', userId: user.id },
      status,
    );
    return NextResponse.json(body, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error fetching seller listings:', error);
    return NextResponse.json(
      { error: 'Couldn’t fetch seller listings' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

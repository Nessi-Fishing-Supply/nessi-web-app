import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { getWatchedListingIdsServer } from '@/features/watchlist/services/watchlist-server';
import { NextResponse } from 'next/server';

// List just the ids of the listings the signed-in member is watching, so every listing card can show its saved heart from one request
export async function GET() {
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

    const listingIds = await getWatchedListingIdsServer(user.id);

    return NextResponse.json(
      { listing_ids: listingIds },
      { status: 200, headers: AUTH_CACHE_HEADERS },
    );
  } catch (error) {
    console.error('Error fetching watched listing ids:', error);
    return NextResponse.json(
      { error: 'Failed to fetch watched listings' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

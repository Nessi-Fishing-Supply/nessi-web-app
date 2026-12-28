import { createClient } from '@/libs/supabase/server';
import {
  SearchListingsError,
  searchListingsServer,
} from '@/features/listings/services/search-server';
import {
  getViewerLocation,
  getViewerPreferences,
} from '@/features/personalization/services/viewer-preferences';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';

// Search listings by keyword, best match first, with category, condition, price, location and gear-spec filters, nearest first, or what fits the visitor's picks first
export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(req.url);
    // "Near me" is measured from where the visitor has said they are (their preference cookie).
    const sort = searchParams.get('sort');
    const viewer = sort === 'near' ? await getViewerLocation() : null;
    // "For you" is ranked from what the visitor told the "Just for you" picker (the same cookie).
    const preferences = sort === 'for_you' ? await getViewerPreferences() : null;
    return NextResponse.json(
      await searchListingsServer(supabase, searchParams, { viewer, preferences }),
      // One visitor's order: never stored by anything between here and them.
      viewer || preferences ? { headers: AUTH_CACHE_HEADERS } : undefined,
    );
  } catch (error) {
    if (error instanceof SearchListingsError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Error searching listings:', error);
    return NextResponse.json({ error: 'Couldn’t fetch listings' }, { status: 500 });
  }
}

import { createClient } from '@/libs/supabase/server';
import {
  SearchListingsError,
  searchListingsServer,
} from '@/features/listings/services/search-server';
import { NextResponse } from 'next/server';

// Search listings by keyword, best match first, with category, condition, price and location filters
export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(req.url);
    return NextResponse.json(await searchListingsServer(supabase, searchParams));
  } catch (error) {
    if (error instanceof SearchListingsError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Error searching listings:', error);
    return NextResponse.json({ error: 'Couldn’t fetch listings' }, { status: 500 });
  }
}

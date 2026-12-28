import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { getFacetCountsServer } from '@/features/listings/services/facet-counts-server';

// Count how many listings each filter option would show (reel type, rod length, brand and so on)
export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(req.url);
    return NextResponse.json(await getFacetCountsServer(supabase, searchParams));
  } catch (error) {
    console.error('Error counting filter options:', error);
    return NextResponse.json({ error: 'Couldn’t count filter options' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { getPriceHistogramServer } from '@/features/listings/services/price-histogram-server';

// Count how many listings sit in each price band, for the little chart above the price slider
export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(req.url);
    return NextResponse.json(await getPriceHistogramServer(supabase, searchParams));
  } catch (error) {
    console.error('Error reading the price histogram:', error);
    return NextResponse.json({ error: 'Couldn’t read prices' }, { status: 500 });
  }
}

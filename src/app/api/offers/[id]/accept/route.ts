import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { OfferError, acceptOfferServer } from '@/features/messaging/services/offers-server';

// Accept an offer sent to you, by the buyer or the seller
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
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

    const offer = await acceptOfferServer(user.id, id);

    return NextResponse.json(offer, { status: 200, headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    if (error instanceof OfferError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: AUTH_CACHE_HEADERS },
      );
    }
    console.error('Failed to accept offer:', error);
    return NextResponse.json(
      { error: 'Failed to accept offer' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

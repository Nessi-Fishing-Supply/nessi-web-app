import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  OfferError,
  createOfferServer,
  getOffersForThreadServer,
  getLiveOffersForMemberServer,
} from '@/features/messaging/services/offers-server';

// List every offer in a conversation, or (scope=live) the member's offers still waiting on someone
export async function GET(request: NextRequest) {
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

    if (request.nextUrl.searchParams.get('scope') === 'live') {
      const offers = await getLiveOffersForMemberServer(user.id);
      return NextResponse.json(offers, { headers: AUTH_CACHE_HEADERS });
    }

    const threadId = request.nextUrl.searchParams.get('threadId');
    if (!threadId) {
      return NextResponse.json(
        { error: 'threadId is required' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    const offers = await getOffersForThreadServer(threadId);
    return NextResponse.json(offers, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Failed to list offers:', error);
    return NextResponse.json(
      { error: 'Failed to list offers' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

// Submit a new offer on a listing
export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { listingId, sellerId, amountCents } = body;

    if (!listingId || !sellerId || typeof amountCents !== 'number') {
      return NextResponse.json(
        { error: 'listingId, sellerId, and amountCents are required' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    const offer = await createOfferServer(user.id, { listingId, sellerId, amountCents });
    return NextResponse.json(offer, { status: 201, headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    if (error instanceof OfferError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: AUTH_CACHE_HEADERS },
      );
    }
    console.error('Failed to create offer:', error);
    return NextResponse.json(
      { error: 'Failed to create offer' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { OfferError, counterOfferServer } from '@/features/messaging/services/offers-server';

// Answer an offer sent to you with a different amount
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

    const body = await request.json().catch(() => ({}));
    const amountCents = (body as { amountCents?: unknown }).amountCents;

    if (typeof amountCents !== 'number') {
      return NextResponse.json(
        { error: 'amountCents is required' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    const offer = await counterOfferServer(user.id, id, { amountCents });

    return NextResponse.json(offer, { status: 201, headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    if (error instanceof OfferError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: AUTH_CACHE_HEADERS },
      );
    }
    console.error('Failed to counter offer:', error);
    return NextResponse.json(
      { error: 'Failed to counter offer' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

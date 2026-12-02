import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
// Holds are created only by starting a checkout (POST /api/checkout); there is no public POST.
import {
  getActiveReservationsServer,
  releaseAllReservationsServer,
} from '@/features/reservations/services/reservation-server';
import { NextResponse } from 'next/server';

// Get all active reservations for the current user.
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

    const reservations = await getActiveReservationsServer(user.id);

    return NextResponse.json(reservations, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error fetching reservations:', error);
    return NextResponse.json(
      { error: 'Failed to fetch reservations' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

// Release all of the user's active reservations at once.
export async function DELETE() {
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

    await releaseAllReservationsServer(user.id);

    return NextResponse.json({ success: true }, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error releasing reservations:', error);
    return NextResponse.json(
      { error: 'Failed to release reservations' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

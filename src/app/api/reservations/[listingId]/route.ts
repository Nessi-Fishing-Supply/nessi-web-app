import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import { releaseReservationServer } from '@/features/reservations/services/reservation-server';

// Release a specific reservation for the authenticated user
export async function DELETE(req: Request, context: { params: Promise<{ listingId: string }> }) {
  const { listingId } = await context.params;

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

    await releaseReservationServer(user.id, listingId);

    return NextResponse.json({ success: true }, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    if (error instanceof Error && error.message === 'Reservation not found') {
      return NextResponse.json(
        { error: 'Reservation not found' },
        { status: 404, headers: AUTH_CACHE_HEADERS },
      );
    }
    console.error('Error releasing reservation:', error);
    return NextResponse.json(
      { error: 'Failed to release reservation' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

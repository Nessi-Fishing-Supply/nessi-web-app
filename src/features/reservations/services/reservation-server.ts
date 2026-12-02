import { createClient } from '@/libs/supabase/server';
import { isHoldLive } from '@/features/reservations/utils/checkout-hold';
import { createAdminClient } from '@/libs/supabase/admin';
import type {
  Reservation,
  ReservationResult,
  ReservationWithListing,
  ReservationCheck,
} from '@/features/reservations/types/reservation';

// ---------- Cleanup ----------

export async function cleanupExpiredReservationsServer(): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.rpc('release_expired_reservations');
  if (error) {
    console.error('[cleanupExpiredReservationsServer] cleanup failed:', error.message);
  }
}

/**
 * The live checkout hold on a listing, if any: unexpired, whoever holds it. Read with the admin
 * client because a seller cannot see a buyer's reservation row. Used to refuse the seller's own
 * mark-sold, deactivate and delete while a buyer may be paying (`utils/checkout-hold.ts`).
 */
export async function getLiveCheckoutHoldServer(
  listingId: string,
): Promise<{ reservedUntil: string } | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('reservations')
    .select('reserved_until')
    .eq('listing_id', listingId)
    .gt('reserved_until', new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(`Failed to read the hold on ${listingId}: ${error.message}`);
  return data && isHoldLive(data.reserved_until) ? { reservedUntil: data.reserved_until } : null;
}

// ---------- Reserve ----------

const HOLD_MINUTES = 10;

const FAILURE_REASONS = new Set(['sold', 'not_active', 'already_reserved']);

/**
 * Hold each listing for the buyer, one at a time, through `try_reserve_listing()`: it locks the
 * listing row, drops a lapsed hold (anyone's) and the buyer's own earlier hold, and refuses a
 * listing that is sold, off sale or held live by someone else. A listing left `reserved` by a hold
 * that lapsed is treated as on sale, so availability never waits on the sweep.
 */
export async function reserveListingsServer(
  userId: string,
  listingIds: string[],
): Promise<ReservationResult> {
  const admin = createAdminClient();
  const result: ReservationResult = { reserved: [], failed: [] };

  for (const listingId of listingIds) {
    const { data, error } = await admin.rpc('try_reserve_listing', {
      p_listing_id: listingId,
      p_buyer_id: userId,
      p_minutes: HOLD_MINUTES,
    });
    const row = Array.isArray(data) ? data[0] : null;

    if (error || !row) {
      if (error) console.error(`[reserveListingsServer] ${listingId}:`, error.message);
      result.failed.push({ listingId, reason: 'not_active' });
    } else if (row.failure || !row.reserved_until) {
      const reason = FAILURE_REASONS.has(row.failure ?? '')
        ? (row.failure as ReservationResult['failed'][number]['reason'])
        : 'not_active';
      result.failed.push({ listingId, reason });
    } else {
      result.reserved.push({ listingId, reservedUntil: row.reserved_until });
    }
  }

  return result;
}

// ---------- Release ----------

export async function releaseReservationServer(userId: string, listingId: string): Promise<void> {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from('reservations')
    .delete()
    .eq('reserved_by', userId)
    .eq('listing_id', listingId)
    .select('id')
    .single();

  if (error || !data) {
    throw new Error('Reservation not found');
  }

  await admin
    .from('listings')
    .update({ status: 'active' })
    .eq('id', listingId)
    .eq('status', 'reserved');
}

export async function releaseAllReservationsServer(userId: string): Promise<void> {
  const admin = createAdminClient();

  const { data: reservations } = await admin
    .from('reservations')
    .select('listing_id')
    .eq('reserved_by', userId);

  if (!reservations || reservations.length === 0) {
    return;
  }

  const listingIds = reservations.map((r) => r.listing_id);

  await admin.from('reservations').delete().eq('reserved_by', userId);

  await admin
    .from('listings')
    .update({ status: 'active' })
    .in('id', listingIds)
    .eq('status', 'reserved');
}

// ---------- Read ----------

export async function getActiveReservationsServer(
  userId: string,
): Promise<ReservationWithListing[]> {
  await cleanupExpiredReservationsServer();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('reservations')
    .select('*, listing:listings(title, price_cents, cover_photo_url, condition)')
    .eq('reserved_by', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch reservations: ${error.message}`);
  }

  return (data ?? []) as ReservationWithListing[];
}

// ---------- Extend ----------

export async function extendReservationServer(
  userId: string,
  listingId: string,
  minutes: number,
): Promise<Reservation> {
  if (minutes <= 0 || minutes > 10) {
    throw new Error('Extension must be between 1 and 10 minutes');
  }

  const admin = createAdminClient();

  const { data: reservation, error } = await admin
    .from('reservations')
    .select('*')
    .eq('reserved_by', userId)
    .eq('listing_id', listingId)
    .single();

  if (error || !reservation) {
    throw new Error('Reservation not found');
  }

  // Add 30s tolerance for JS/Postgres clock skew
  const CLOCK_SKEW_TOLERANCE_MS = 30 * 1000;
  const initialExpiry = new Date(
    new Date(reservation.created_at).getTime() + 10 * 60 * 1000 + CLOCK_SKEW_TOLERANCE_MS,
  );

  if (new Date(reservation.reserved_until) > initialExpiry) {
    throw new Error('Reservation already extended');
  }

  const newReservedUntil = new Date(
    new Date(reservation.reserved_until).getTime() + minutes * 60 * 1000,
  ).toISOString();

  const { data: updated, error: updateError } = await admin
    .from('reservations')
    .update({ reserved_until: newReservedUntil })
    .eq('reserved_by', userId)
    .eq('listing_id', listingId)
    .select()
    .single();

  if (updateError || !updated) {
    throw new Error(`Failed to extend reservation: ${updateError?.message}`);
  }

  return updated as Reservation;
}

// ---------- Status check ----------

export async function isListingReservedServer(listingId: string): Promise<ReservationCheck> {
  await cleanupExpiredReservationsServer();

  const admin = createAdminClient();

  const { data, error } = await admin
    .from('reservations')
    .select('id, reserved_by, reserved_until')
    .eq('listing_id', listingId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to check reservation status: ${error.message}`);
  }

  if (!data) {
    return { reserved: false };
  }

  return {
    reserved: true,
    reservedBy: data.reserved_by,
    reservedUntil: data.reserved_until,
  };
}

// ---------- Checkout helpers ----------

/**
 * Release the buyer's holds on specific listings (a checkout's lines), reverting each to `active`.
 * Unlike `releaseReservationServer`, a listing the buyer no longer holds is not an error — the
 * hold may already have lapsed and been swept.
 */
export async function releaseReservationsForListingsServer(
  userId: string,
  listingIds: string[],
): Promise<void> {
  if (listingIds.length === 0) return;
  const admin = createAdminClient();

  const { data: released } = await admin
    .from('reservations')
    .delete()
    .eq('reserved_by', userId)
    .in('listing_id', listingIds)
    .select('listing_id');

  const ids = (released ?? []).map((r) => r.listing_id);
  if (ids.length === 0) return;

  await admin.from('listings').update({ status: 'active' }).in('id', ids).eq('status', 'reserved');
}

/**
 * Give each of the buyer's holds on these listings its one 10-minute extension (holds already
 * extended are left alone). Returns the earliest expiry among the holds that remain, or null.
 */
export async function extendReservationsForListingsServer(
  userId: string,
  listingIds: string[],
): Promise<string | null> {
  for (const listingId of listingIds) {
    try {
      await extendReservationServer(userId, listingId, 10);
    } catch {
      // Already extended, or the hold is gone; the expiry read below tells the truth either way.
    }
  }

  const admin = createAdminClient();
  const { data } = await admin
    .from('reservations')
    .select('reserved_until')
    .eq('reserved_by', userId)
    .in('listing_id', listingIds)
    .order('reserved_until', { ascending: true })
    .limit(1);

  return data?.[0]?.reserved_until ?? null;
}

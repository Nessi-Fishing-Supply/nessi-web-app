import { LISTING_TEXT_FIELDS } from '@/features/listings/constants/moderated-fields';
import { findRefusedField } from '@/libs/moderation';
import { createClient } from '@/libs/supabase/server';
import { settleListingOffersServer } from '@/features/messaging/services/settle-listing-offers';
import { canManageListing } from '@/libs/shop-permissions';
import type { ListingStatus } from '@/features/listings/types/listing';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import {
  findListingProblem,
  listingRowToWizardData,
} from '@/features/listings/validations/listing';
import {
  cleanupExpiredReservationsServer,
  getLiveCheckoutHoldServer,
} from '@/features/reservations/services/reservation-server';
import {
  CHECKOUT_HOLD_CODE,
  CHECKOUT_HOLD_MESSAGE,
} from '@/features/reservations/utils/checkout-hold';

// Note: Active listings can be deleted via DELETE /api/listings/[id] (soft delete),
// not through status transitions. This map only covers status-to-status changes.
// Note: 'reserved' is a buyer's checkout hold, never a seller's choice, so nothing transitions
// to it. A listing that is `reserved` is refused while the hold is live (the buyer may be paying)
// and treated as `active` once it has lapsed. See `checkoutHoldResponse` below.
const VALID_TRANSITIONS: Partial<Record<ListingStatus, ListingStatus[]>> = {
  draft: ['active', 'deleted'],
  active: ['archived', 'sold'],
  archived: ['active'],
  sold: [],
  deleted: [],
};

function checkoutHoldResponse() {
  return NextResponse.json(
    { error: CHECKOUT_HOLD_MESSAGE, code: CHECKOUT_HOLD_CODE },
    { status: 409, headers: AUTH_CACHE_HEADERS },
  );
}

// Changes a listing's status — such as publishing, archiving, or marking it sold.
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;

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

    const { data: listing, error: fetchError } = await supabase
      .from('listings')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (fetchError || !listing) {
      return NextResponse.json(
        { error: 'Listing not found' },
        { status: 404, headers: AUTH_CACHE_HEADERS },
      );
    }

    if (!(await canManageListing(user.id, listing))) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: AUTH_CACHE_HEADERS },
      );
    }

    const { status, sold_price_cents } = await req.json();

    // A buyer's live checkout hold blocks every seller change: they may be paying right now.
    if (await getLiveCheckoutHoldServer(id)) return checkoutHoldResponse();

    let currentStatus = listing.status as ListingStatus;
    if (currentStatus === 'reserved') {
      // The hold lapsed but no sweep has run: the sweep reverts the listing to `active`.
      await cleanupExpiredReservationsServer();
      currentStatus = 'active';
    }
    const allowed = VALID_TRANSITIONS[currentStatus] ?? [];

    if (!allowed.includes(status as ListingStatus)) {
      return NextResponse.json(
        {
          error: `Invalid status transition from '${currentStatus}' to '${status}'. Allowed transitions: ${allowed.length > 0 ? allowed.join(', ') : 'none'}.`,
        },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    // Publishing a draft runs the create wizard's whole check: an incomplete draft cannot go live
    // by calling this route directly. (Reactivating an archived listing changes no content.)
    if (currentStatus === 'draft' && status === 'active') {
      const { count } = await supabase
        .from('listing_photos')
        .select('id', { count: 'exact', head: true })
        .eq('listing_id', id);
      const problem = findListingProblem(
        listingRowToWizardData({ ...listing, photoCount: count ?? 0 }),
      );
      if (problem) {
        const [field, message] = Object.entries(problem.errors)[0];
        return NextResponse.json(
          { error: message, field, step: problem.step },
          { status: 400, headers: AUTH_CACHE_HEADERS },
        );
      }
    }

    // Going live is checked whatever the listing was before: a draft or an archived listing may have
    // been written before a word was refused.
    if (status === 'active') {
      const refused = findRefusedField(listing, {
        labels: LISTING_TEXT_FIELDS,
        context: 'listing',
        memberId: user.id,
        sourceId: id,
      });
      if (refused) {
        return NextResponse.json({ error: refused }, { status: 422, headers: AUTH_CACHE_HEADERS });
      }
    }

    const updatePayload: Record<string, string | number | null> = { status };

    if (status === 'active' && !listing.published_at) {
      updatePayload.published_at = new Date().toISOString();
    }

    if (status === 'sold') {
      updatePayload.sold_at = new Date().toISOString();
      if (typeof sold_price_cents === 'number' && sold_price_cents > 0) {
        updatePayload.price_cents = sold_price_cents;
      }
    }

    if (status === 'deleted') {
      updatePayload.deleted_at = new Date().toISOString();
    }

    // Compare-and-set on the status just checked. `try_reserve_listing()` moves a listing to
    // `reserved` under a row lock, so a hold taken since the check above makes this match nothing.
    const { data: updated, error: updateError } = await supabase
      .from('listings')
      .update(updatePayload)
      .eq('id', id)
      .eq('status', currentStatus)
      .select('*, listing_photos(*)')
      .order('position', { referencedTable: 'listing_photos', ascending: true })
      .maybeSingle();

    if (!updateError && !updated) {
      if (await getLiveCheckoutHoldServer(id)) return checkoutHoldResponse();
      return NextResponse.json(
        { error: 'This listing changed. Refresh and try again.' },
        { status: 409, headers: AUTH_CACHE_HEADERS },
      );
    }

    if (updateError) {
      console.error('Listing status update error:', updateError);
      return NextResponse.json(
        { error: 'Couldn’t update listing status' },
        { status: 500, headers: AUTH_CACHE_HEADERS },
      );
    }

    // Off the market: every open offer on it has ended, and its notifications should say so. Marked
    // sold by hand, the app cannot know who bought it, so the wording says only that.
    if (status === 'sold' || status === 'archived' || status === 'deleted') {
      await settleListingOffersServer(id, status === 'sold' ? 'marked_sold' : 'unavailable');
    }

    return NextResponse.json(updated, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error updating listing status:', error);
    return NextResponse.json(
      { error: 'Couldn’t update listing status' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

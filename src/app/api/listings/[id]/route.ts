import { createClient } from '@/libs/supabase/server';
import { settleListingOffersServer } from '@/features/messaging/services/settle-listing-offers';
import { canManageListing } from '@/libs/shop-permissions';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { findRefusedField, scanText, logModerationFlag } from '@/libs/moderation';
import { LISTING_TEXT_FIELDS } from '@/features/listings/constants/moderated-fields';
import { checkListingWriteFields } from '@/features/listings/validations/listing-write';
import {
  findChangedListingProblem,
  listingRowToWizardData,
} from '@/features/listings/validations/listing';
import { NextResponse } from 'next/server';
import {
  cleanupExpiredReservationsServer,
  getLiveCheckoutHoldServer,
} from '@/features/reservations/services/reservation-server';
import {
  CHECKOUT_HOLD_CODE,
  CHECKOUT_HOLD_MESSAGE,
} from '@/features/reservations/utils/checkout-hold';

function parseStoragePath(publicUrl: string): string | null {
  try {
    const url = new URL(publicUrl);
    const marker = '/storage/v1/object/public/listing-images/';
    const idx = url.pathname.indexOf(marker);
    if (idx === -1) return null;
    return url.pathname.slice(idx + marker.length);
  } catch {
    return null;
  }
}

/** A buyer's live checkout hold refuses the seller's delete (`utils/checkout-hold.ts`). */
function checkoutHoldResponse() {
  return NextResponse.json(
    { error: CHECKOUT_HOLD_MESSAGE, code: CHECKOUT_HOLD_CODE },
    { status: 409, headers: AUTH_CACHE_HEADERS },
  );
}

// Returns the full details of a single listing, including photos.
export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;

  try {
    const supabase = await createClient();

    const { data: listing, error } = await supabase
      .from('listings')
      .select('*, listing_photos(*)')
      .eq('id', id)
      .is('deleted_at', null)
      .order('position', { referencedTable: 'listing_photos' })
      .single();

    if (error || !listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    // Don't expose draft/archived/deleted listings to non-owners
    if (listing.status !== 'active' && listing.status !== 'sold') {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !(await canManageListing(user.id, listing))) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
      }
    }

    return NextResponse.json(listing);
  } catch (error) {
    console.error('Error fetching listing:', error);
    return NextResponse.json({ error: 'Couldn’t fetch listing' }, { status: 500 });
  }
}

// Updates the details of an existing listing owned by the seller.
export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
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

    const { data: existing, error: fetchError } = await supabase
      .from('listings')
      .select('*, listing_photos(id)')
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: 'Listing not found' },
        { status: 404, headers: AUTH_CACHE_HEADERS },
      );
    }

    if (!(await canManageListing(user.id, existing))) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: AUTH_CACHE_HEADERS },
      );
    }

    const body = await req.json();

    // Whitelist: only allow fields that sellers can modify
    const ALLOWED_FIELDS = [
      'title',
      'description',
      'price_cents',
      'category',
      'condition',
      'brand',
      'model',
      'quantity',
      'weight_oz',
      'shipping_paid_by',
      'shipping_price_cents',
      'cover_photo_url',
      'location_city',
      'location_state',
      'is_visible',
      'length_inches',
      'width_inches',
      'height_inches',
      'attributes',
      'local_pickup',
    ] as const;

    const whitelisted = Object.fromEntries(
      Object.entries(body).filter(([key]) => (ALLOWED_FIELDS as readonly string[]).includes(key)),
    );

    if (Object.keys(whitelisted).length === 0) {
      return NextResponse.json(
        { error: 'No valid fields to update' },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }

    // Gear attributes are checked against the category's schema; a category change clears them.
    const checked = checkListingWriteFields(
      whitelisted,
      (existing as { category?: string | null }).category ?? null,
    );
    if (!checked.ok) {
      return NextResponse.json(
        { error: checked.error },
        { status: 400, headers: AUTH_CACHE_HEADERS },
      );
    }
    const filteredBody = checked.fields;

    // First, so refused language is always recorded, whatever else is wrong with the write.
    const refused = findRefusedField(filteredBody, {
      labels: LISTING_TEXT_FIELDS,
      context: 'listing',
      memberId: user.id,
      sourceId: id,
    });
    if (refused) {
      return NextResponse.json({ error: refused }, { status: 422, headers: AUTH_CACHE_HEADERS });
    }

    // A live listing stays one the wizards would publish: the same per-step check the edit wizard
    // runs, refusing what this write breaks (a cleared weight, an empty price) but not an older
    // gap it leaves alone. Drafts are allowed to be incomplete.
    if (existing.status === 'active' || existing.status === 'reserved') {
      const photoCount = (existing.listing_photos ?? []).length;
      const before = listingRowToWizardData({ ...existing, photoCount });
      const after = listingRowToWizardData({
        ...existing,
        ...(filteredBody as Partial<typeof existing>),
        photoCount,
      });
      const problem = findChangedListingProblem(before, after);
      if (problem) {
        const [field, message] = Object.entries(problem.errors)[0];
        return NextResponse.json(
          { error: message, field, step: problem.step },
          { status: 400, headers: AUTH_CACHE_HEADERS },
        );
      }
    }

    // Contact details are taken out of the title and description if present
    const textFields = ['title', 'description'] as const;
    for (const field of textFields) {
      const value = filteredBody[field];
      if (typeof value !== 'string' || value.trim().length === 0) continue;

      const scanResult = scanText(value, 'listing');

      if (scanResult.action === 'redact') {
        filteredBody[field] = scanResult.filteredContent;
        void logModerationFlag({
          memberId: user.id,
          context: 'listing',
          action: 'redact',
          originalContent: scanResult.originalContent,
          filteredContent: scanResult.filteredContent,
          sourceId: id,
        });
      }
      // nudge_off_platform and nudge_negotiation are treated as 'pass' for listings
    }

    const { error: updateError } = await supabase
      .from('listings')
      .update(filteredBody)
      .eq('id', id);

    if (updateError) {
      console.error('Listing update error:', updateError);
      return NextResponse.json(
        { error: 'Couldn’t update listing' },
        { status: 500, headers: AUTH_CACHE_HEADERS },
      );
    }

    const { data: listing, error } = await supabase
      .from('listings')
      .select('*, listing_photos(*)')
      .eq('id', id)
      .is('deleted_at', null)
      .order('position', { referencedTable: 'listing_photos' })
      .single();

    if (error) {
      console.error('Listing refetch error:', error);
      return NextResponse.json(
        { error: 'Couldn’t update listing' },
        { status: 500, headers: AUTH_CACHE_HEADERS },
      );
    }

    return NextResponse.json(listing, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error updating listing:', error);
    return NextResponse.json(
      { error: 'Couldn’t update listing' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

// Permanently removes a listing and its photos from the seller's account.
export async function DELETE(_: Request, context: { params: Promise<{ id: string }> }) {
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

    const { data: existing, error: fetchError } = await supabase
      .from('listings')
      .select('seller_id, shop_id, status')
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        { error: 'Listing not found' },
        { status: 404, headers: AUTH_CACHE_HEADERS },
      );
    }

    if (!(await canManageListing(user.id, existing))) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: AUTH_CACHE_HEADERS },
      );
    }

    // A buyer's live checkout hold blocks the delete: they may be paying right now.
    if (await getLiveCheckoutHoldServer(id)) return checkoutHoldResponse();
    if (existing.status === 'reserved') {
      // The hold lapsed but no sweep has run: the sweep reverts the listing to `active`.
      await cleanupExpiredReservationsServer();
    }

    // Soft-delete first, conditional on no hold: `try_reserve_listing()` sets `reserved` under a
    // row lock, so a hold taken since the check above makes this match nothing. Photos go only
    // once the listing is really gone.
    const { data: deleted, error } = await supabase
      .from('listings')
      .update({ deleted_at: new Date().toISOString(), status: 'deleted' })
      .eq('id', id)
      .in('status', ['draft', 'active', 'archived', 'sold'])
      .select('id');

    if (error) {
      console.error('Listing delete error:', error);
      return NextResponse.json(
        { error: 'Couldn’t delete listing' },
        { status: 500, headers: AUTH_CACHE_HEADERS },
      );
    }
    if (!deleted?.length) {
      if (await getLiveCheckoutHoldServer(id)) return checkoutHoldResponse();
      return NextResponse.json(
        { error: 'This listing changed. Refresh and try again.' },
        { status: 409, headers: AUTH_CACHE_HEADERS },
      );
    }

    // Off the market: its open offers have ended, and their notifications should say so.
    await settleListingOffersServer(id, 'unavailable');

    // Clean up listing photos from storage (best-effort)
    try {
      const { data: photos } = await supabase
        .from('listing_photos')
        .select('image_url, thumbnail_url')
        .eq('listing_id', id);

      if (photos && photos.length > 0) {
        const paths = photos.flatMap((photo) => {
          const results: string[] = [];
          const imgPath = parseStoragePath(photo.image_url);
          if (imgPath) results.push(imgPath);
          if (photo.thumbnail_url) {
            const thumbPath = parseStoragePath(photo.thumbnail_url);
            if (thumbPath) results.push(thumbPath);
          }
          return results;
        });

        if (paths.length > 0) {
          await supabase.storage.from('listing-images').remove(paths);
        }
      }
    } catch (storageError) {
      console.error('Listing storage cleanup error (non-blocking):', storageError);
    }

    return NextResponse.json({ success: true }, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Error deleting listing:', error);
    return NextResponse.json(
      { error: 'Couldn’t delete listing' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

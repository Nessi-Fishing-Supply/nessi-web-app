import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { resolveNotificationsServer } from '@/features/notifications/services/resolve-notifications';
import { notificationLinks } from '@/features/notifications/utils/notification-links';
import { NextResponse } from 'next/server';
import { requireShopPermission } from '@/libs/shop-permissions';

// Returns the pending ownership transfer request for a shop, or null when there is none.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: shopId } = await params;

  const result = await requireShopPermission(request, 'members', 'view', {
    expectedShopId: shopId,
  });
  if (result instanceof NextResponse) return result;

  const admin = createAdminClient();

  const { data: transfer, error } = await admin
    .from('shop_ownership_transfers')
    .select('*')
    .eq('shop_id', shopId)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error) {
    console.error('[api/shops/ownership-transfer] lookup failed', error.message);
    return NextResponse.json(
      { error: "We couldn't check for a pending transfer." },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  // "No pending transfer" is an answer, not a missing resource (audit SS-P12: every Settings and
  // Roles load logged a 404).
  return NextResponse.json(transfer ?? null, { headers: AUTH_CACHE_HEADERS });
}

// Cancels a pending shop ownership transfer before it is accepted.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: shopId } = await params;

  const result = await requireShopPermission(request, 'members', 'full', {
    expectedShopId: shopId,
  });
  if (result instanceof NextResponse) return result;

  const admin = createAdminClient();

  const { data: transfer } = await admin
    .from('shop_ownership_transfers')
    .select('id, token')
    .eq('shop_id', shopId)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (!transfer) {
    return NextResponse.json(
      { error: 'No pending ownership transfer found' },
      { status: 404, headers: AUTH_CACHE_HEADERS },
    );
  }

  const { error: updateError } = await admin
    .from('shop_ownership_transfers')
    .update({ status: 'cancelled' })
    .eq('id', transfer.id);

  if (updateError) {
    console.error('[api/shops/ownership-transfer] cancel failed', updateError.message);
    return NextResponse.json(
      { error: "We couldn't cancel the transfer. Please try again." },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  await resolveNotificationsServer(
    { types: ['shop_ownership_transfer'], link: notificationLinks.shopTransfer(transfer.token) },
    { body: 'The owner canceled this request. Nothing changed.' },
  );

  return NextResponse.json({ success: true }, { headers: AUTH_CACHE_HEADERS });
}

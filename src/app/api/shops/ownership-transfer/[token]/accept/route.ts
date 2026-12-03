import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { resolveNotificationsServer } from '@/features/notifications/services/resolve-notifications';
import { notificationLinks } from '@/features/notifications/utils/notification-links';
import { SYSTEM_ROLE_IDS } from '@/features/shops/constants/roles';

const TRANSFER_FAILED = 'We couldn’t complete the transfer. Nothing has changed; please try again.';

// Accepts a shop ownership transfer, making the recipient the new owner.
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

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

  const admin = createAdminClient();

  const { data: transfer, error: transferError } = await admin
    .from('shop_ownership_transfers')
    .select('*, shops(shop_name)')
    .eq('token', token)
    .maybeSingle();

  if (transferError) {
    console.error('[api/shops/ownership-transfer] lookup failed', transferError.message);
    return NextResponse.json(
      { error: TRANSFER_FAILED },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  const transferSubject = {
    types: ['shop_ownership_transfer' as const],
    link: notificationLinks.shopTransfer(token),
  };

  if (!transfer || transfer.status !== 'pending') {
    await resolveNotificationsServer(
      { ...transferSubject, userId: user.id },
      { body: 'This request was already answered or canceled.' },
    );
    return NextResponse.json(
      { error: 'This request was already answered or cancelled.' },
      { status: 404, headers: AUTH_CACHE_HEADERS },
    );
  }

  if (new Date(transfer.expires_at) < new Date()) {
    await admin
      .from('shop_ownership_transfers')
      .update({ status: 'expired' })
      .eq('id', transfer.id)
      .eq('status', 'pending');
    await resolveNotificationsServer(transferSubject, { body: 'This request expired.' });
    return NextResponse.json(
      { error: 'This transfer request has expired', code: 'TRANSFER_EXPIRED' },
      { status: 410, headers: AUTH_CACHE_HEADERS },
    );
  }

  if (user.id !== transfer.to_member_id) {
    return NextResponse.json(
      { error: 'You are not the intended recipient of this transfer', code: 'WRONG_USER' },
      { status: 403, headers: AUTH_CACHE_HEADERS },
    );
  }

  // Perform atomic ownership swap via database function (single transaction)
  const { error: rpcError } = await admin.rpc('accept_ownership_transfer', {
    p_transfer_id: transfer.id,
    p_shop_id: transfer.shop_id,
    p_from_member_id: transfer.from_member_id,
    p_to_member_id: transfer.to_member_id,
    p_owner_role_id: SYSTEM_ROLE_IDS.OWNER,
    p_manager_role_id: SYSTEM_ROLE_IDS.MANAGER,
  });

  if (rpcError) {
    // The function raises a fixed prefix for each outcome a person can act on; anything else is
    // logged and answered in words, never with database text (audit SS-B7).
    const message = rpcError.message ?? '';
    if (message.startsWith('transfer_expired')) {
      return NextResponse.json(
        { error: 'This transfer request has expired', code: 'TRANSFER_EXPIRED' },
        { status: 410, headers: AUTH_CACHE_HEADERS },
      );
    }
    if (message.startsWith('transfer_shop_gone')) {
      return NextResponse.json(
        { error: 'This shop no longer exists.', code: 'SHOP_GONE' },
        { status: 410, headers: AUTH_CACHE_HEADERS },
      );
    }
    if (message.startsWith('transfer_not_pending')) {
      return NextResponse.json(
        { error: 'This request was already answered or cancelled.' },
        { status: 404, headers: AUTH_CACHE_HEADERS },
      );
    }
    console.error('[api/shops/ownership-transfer] accept failed', message);
    return NextResponse.json(
      { error: TRANSFER_FAILED },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  const shops = transfer.shops as { shop_name: string } | null;

  await resolveNotificationsServer(transferSubject, {
    body: `You accepted. You are now the owner of ${shops?.shop_name ?? 'the shop'}.`,
  });

  return NextResponse.json(
    { success: true, shopId: transfer.shop_id, shopName: shops?.shop_name ?? '' },
    { headers: AUTH_CACHE_HEADERS },
  );
}

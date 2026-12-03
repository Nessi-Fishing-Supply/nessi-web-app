import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { resolveNotificationsServer } from '@/features/notifications/services/resolve-notifications';
import { notificationLinks } from '@/features/notifications/utils/notification-links';

// Declines a shop ownership transfer: nothing changes and the current owner can ask again.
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
  const { data, error } = await admin
    .from('shop_ownership_transfers')
    .update({ status: 'declined' })
    .eq('token', token)
    .eq('to_member_id', user.id)
    .eq('status', 'pending')
    .select('id')
    .maybeSingle();

  if (error) {
    console.error('[api/shops/ownership-transfer] decline failed', error.message);
    return NextResponse.json(
      { error: "We couldn't decline this request. Please try again." },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: 'This request was already answered or cancelled.' },
      { status: 404, headers: AUTH_CACHE_HEADERS },
    );
  }

  await resolveNotificationsServer(
    { types: ['shop_ownership_transfer'], link: notificationLinks.shopTransfer(token) },
    { body: 'You declined. Nothing changed.' },
  );

  return NextResponse.json({ success: true }, { headers: AUTH_CACHE_HEADERS });
}

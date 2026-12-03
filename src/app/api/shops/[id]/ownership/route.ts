import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import { requireShopPermission } from '@/libs/shop-permissions';
import { sendEmail } from '@/features/email/services/send-email';
import { ownershipTransferRequest } from '@/features/email/templates/ownership-transfer';
import { createNotificationServer } from '@/features/notifications/services/notifications-server';
import { notificationLinks } from '@/features/notifications/utils/notification-links';
import { deliverEmail } from '@/features/shops/utils/deliver-email';
import { transferUrl } from '@/features/shops/utils/invite-url';

// Ask a shop member to take over the shop, by notification, email and a shareable link
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: shopId } = await params;

  const result = await requireShopPermission(request, 'members', 'full', {
    expectedShopId: shopId,
  });
  if (result instanceof NextResponse) return result;

  // Only the Owner gives the shop away. A custom role with full Members could otherwise send
  // the shop (and its payouts) to anyone already on the team.
  const role = result.member.shop_roles;
  if (!(role.is_system && role.slug === 'owner')) {
    return NextResponse.json(
      { error: 'Only the shop owner can transfer ownership.', code: 'SHOP_PERMISSION_DENIED' },
      { status: 403, headers: AUTH_CACHE_HEADERS },
    );
  }

  let newOwnerId: string;
  try {
    const body = await request.json();
    newOwnerId = body.newOwnerId;
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body' },
      { status: 400, headers: AUTH_CACHE_HEADERS },
    );
  }

  if (!newOwnerId) {
    return NextResponse.json(
      { error: 'newOwnerId is required' },
      { status: 400, headers: AUTH_CACHE_HEADERS },
    );
  }

  if (newOwnerId === result.user.id) {
    return NextResponse.json(
      { error: 'Cannot transfer ownership to yourself' },
      { status: 400, headers: AUTH_CACHE_HEADERS },
    );
  }

  const admin = createAdminClient();

  // Verify newOwnerId is already a shop member
  const { data: newOwnerMember } = await admin
    .from('shop_members')
    .select('member_id')
    .eq('shop_id', shopId)
    .eq('member_id', newOwnerId)
    .single();

  if (!newOwnerMember) {
    return NextResponse.json(
      { error: 'New owner must already be a member of the shop' },
      { status: 400, headers: AUTH_CACHE_HEADERS },
    );
  }

  // A request past its date is over: mark it so it stops holding the one-pending-per-shop slot.
  await admin
    .from('shop_ownership_transfers')
    .update({ status: 'expired' })
    .eq('shop_id', shopId)
    .eq('status', 'pending')
    .lte('expires_at', new Date().toISOString());

  // Check for existing pending transfer
  const { data: existingTransfer } = await admin
    .from('shop_ownership_transfers')
    .select('id')
    .eq('shop_id', shopId)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (existingTransfer) {
    return NextResponse.json(
      { error: 'A pending ownership transfer already exists for this shop' },
      { status: 409, headers: AUTH_CACHE_HEADERS },
    );
  }

  // Create the transfer record
  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data: created, error: insertError } = await admin
    .from('shop_ownership_transfers')
    .insert({
      shop_id: shopId,
      from_member_id: result.user.id,
      to_member_id: newOwnerId,
      token,
      expires_at: expiresAt,
    })
    .select('id')
    .single();

  if (insertError || !created) {
    console.error('[api/shops/ownership] insert failed', insertError?.message);
    return NextResponse.json(
      { error: "We couldn't create the transfer request. Please try again." },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  // Look up transferee email, owner name, and shop name. The in-app notification and the email
  // are independent: a missing email provider never keeps the new owner from hearing about it,
  // and the owner is always handed the accept link to pass on themselves.
  const [userResult, ownerResult, shopResult] = await Promise.all([
    admin.auth.admin.getUserById(newOwnerId).catch(() => ({ data: { user: null } })),
    admin.from('members').select('first_name, last_name').eq('id', result.user.id).single(),
    admin.from('shops').select('shop_name').eq('id', shopId).single(),
  ]);

  const transfereeEmail = userResult.data.user?.email;
  const ownerName = ownerResult.data
    ? `${ownerResult.data.first_name} ${ownerResult.data.last_name}`.trim()
    : 'Shop Owner';
  const shopName = shopResult.data?.shop_name ?? 'your shop';

  let emailSent = false;
  if (transfereeEmail) {
    const { subject, html } = ownershipTransferRequest({ shopName, ownerName, token });
    emailSent = await deliverEmail(
      () => sendEmail({ to: transfereeEmail, subject, html }),
      'api/shops/ownership',
    );
  }

  const notified = await createNotificationServer(newOwnerId, 'shop_ownership_transfer', {
    title: `${ownerName} wants to make you the owner of ${shopName}`,
    body: 'Nothing changes until you accept.',
    link: notificationLinks.shopTransfer(token),
  })
    .then(() => true)
    .catch((e) => {
      console.error('[api/shops/ownership] in-app notification failed', String(e));
      return false;
    });

  return NextResponse.json(
    {
      success: true,
      expiresAt,
      emailSent,
      notified,
      transferUrl: transferUrl(request, token),
    },
    { headers: AUTH_CACHE_HEADERS },
  );
}

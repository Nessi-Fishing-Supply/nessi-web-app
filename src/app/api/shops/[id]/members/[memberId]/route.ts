import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import { requireShopPermission } from '@/libs/shop-permissions';

// Removes a member from a shop, or allows a member to remove themselves.
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; memberId: string }> },
) {
  const { id: shopId, memberId } = await params;

  const result = await requireShopPermission(request, 'members', 'full', {
    expectedShopId: shopId,
  });

  if (result instanceof NextResponse) {
    // Permission check failed — allow self-removal as a fallback
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || memberId !== user.id) {
      return result;
    }

    // Self-removal: authenticated user removing themselves
  }

  const admin = createAdminClient();

  // The owner's membership is what makes them the owner; the database refuses to drop it, so say
  // why in words instead of passing its error through (transfer ownership first).
  const { data: shop } = await admin
    .from('shops')
    .select('owner_id')
    .eq('id', shopId)
    .maybeSingle();
  if (shop?.owner_id === memberId) {
    return NextResponse.json(
      { error: 'The shop owner cannot be removed. Transfer ownership first.' },
      { status: 400, headers: AUTH_CACHE_HEADERS },
    );
  }

  const { error } = await admin
    .from('shop_members')
    .delete()
    .eq('shop_id', shopId)
    .eq('member_id', memberId);

  if (error) {
    console.error('[api/shops/members] remove failed', error.message);
    return NextResponse.json(
      { error: "We couldn't remove this member. Please try again." },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }

  // A pending ownership transfer to someone who has left can no longer be honored.
  await admin
    .from('shop_ownership_transfers')
    .update({ status: 'cancelled' })
    .eq('shop_id', shopId)
    .eq('to_member_id', memberId)
    .eq('status', 'pending');

  return NextResponse.json({ success: true }, { headers: AUTH_CACHE_HEADERS });
}

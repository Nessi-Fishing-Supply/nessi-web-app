import { NextResponse } from 'next/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { requireShopPermission } from '@/libs/shop-permissions';

// Refuses to add a member directly: people join a shop only by accepting an invite
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: shopId } = await params;

  const result = await requireShopPermission(request, 'members', 'full', {
    expectedShopId: shopId,
  });
  if (result instanceof NextResponse) return result;

  // This used to insert any `memberId` with any `roleId` from the body, with the service role:
  // enrolling a member who never agreed, or giving them a role from another shop. Joining a shop
  // needs that member's consent, which is the invite (`/api/shops/[id]/invites`, accepted at
  // `/api/invites/[token]/accept`). Nothing in the app called this route.
  return NextResponse.json(
    { error: 'Invite them instead: members join a shop by accepting an invite.' },
    { status: 410, headers: AUTH_CACHE_HEADERS },
  );
}

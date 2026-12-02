import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { NextResponse } from 'next/server';
import { getSellerPreconditionsServer } from '@/features/members/services/seller-preconditions-server';

// Check what turning selling off would affect: active listings and sales in progress
export async function GET() {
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

    const { canDisable, activeListingsCount, activeOrdersCount } =
      await getSellerPreconditionsServer(supabase, user.id);

    return NextResponse.json(
      {
        canDisable,
        activeListingsCount,
        activeOrdersCount,
      },
      { headers: AUTH_CACHE_HEADERS },
    );
  } catch (error) {
    console.error('Seller preconditions error:', error);
    return NextResponse.json(
      { error: 'Failed to check seller preconditions' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

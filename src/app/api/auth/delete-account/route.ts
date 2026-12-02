import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { deleteAccount } from '@/features/auth/services/account-deletion';
import { createAccountDeletionRepo } from '@/features/auth/services/account-deletion-repo';
import { NextResponse } from 'next/server';

// Delete the member's account unless a shop or open order still needs them
export async function DELETE() {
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

    const result = await deleteAccount(createAccountDeletionRepo(createAdminClient()), user.id);

    if (!result.ok && result.reason === 'BLOCKED') {
      // `error` stays OWNS_SHOPS when shops are the only blocker, for older clients.
      const { shops, orders } = result.blockers;
      return NextResponse.json(
        {
          error: orders.length > 0 ? 'ACCOUNT_IN_USE' : 'OWNS_SHOPS',
          shops,
          orders,
        },
        { status: 409, headers: AUTH_CACHE_HEADERS },
      );
    }

    if (!result.ok) {
      console.error('Delete account failed:', result.error);
      return NextResponse.json(
        { error: 'Failed to delete account' },
        { status: 500, headers: AUTH_CACHE_HEADERS },
      );
    }

    return NextResponse.json({ success: true }, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    console.error('Delete account error:', error);
    return NextResponse.json(
      { error: 'Failed to delete account' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

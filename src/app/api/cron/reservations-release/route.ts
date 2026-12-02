import { NextResponse } from 'next/server';
import { createAdminClient } from '@/libs/supabase/admin';

// Put listings whose checkout holds have run out back on sale
export async function GET(request: Request) {
  const authHeader = request.headers.get('Authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // The same sweep pg_cron runs every minute where it is installed. This route is the backstop the
  // app owns; checkout start and every availability decision also treat a lapsed hold as none.
  const { error } = await createAdminClient().rpc('release_expired_reservations');
  if (error) {
    console.error('Reservations sweep failed:', error.message);
    return NextResponse.json({ error: 'Sweep failed' }, { status: 500 });
  }

  return NextResponse.json({ swept: true });
}

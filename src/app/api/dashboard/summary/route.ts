import { NextResponse } from 'next/server';
import { createClient } from '@/libs/supabase/server';
import { AUTH_CACHE_HEADERS } from '@/libs/api-headers';
import { getShopMemberWithRole, shopDenial } from '@/libs/shop-permissions';
import { parseMessageContext } from '@/features/messaging/utils/parse-context';
import {
  DashboardAccessError,
  getDashboardSummaryServer,
} from '@/features/dashboard/services/dashboard-summary-server';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Everything the account page shows at a glance, for the member or the shop they are acting as
export async function GET(request: Request) {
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

    const context = parseMessageContext(request);
    if (context.type === 'shop') {
      if (!UUID_RE.test(context.shopId)) return shopDenial('SHOP_CONTEXT_REQUIRED');
      // Any staff member may open the shop's hub; what each block shows is decided by their role
      // inside the database function, under RLS.
      if (!(await getShopMemberWithRole(user.id, context.shopId))) {
        return shopDenial('SHOP_ACCESS_REVOKED');
      }
    }

    const summary = await getDashboardSummaryServer(user.id, context);
    return NextResponse.json(summary, { headers: AUTH_CACHE_HEADERS });
  } catch (error) {
    if (error instanceof DashboardAccessError) return shopDenial('SHOP_ACCESS_REVOKED');
    console.error('Couldn’t load the dashboard summary:', error);
    return NextResponse.json(
      { error: 'Couldn’t load your dashboard' },
      { status: 500, headers: AUTH_CACHE_HEADERS },
    );
  }
}

import 'server-only';
import { createClient } from '@/libs/supabase/server';
import { buildDashboardSummary } from '@/features/dashboard/utils/build-dashboard-summary';
import type { DashboardSummary, DashboardSummaryRows } from '@/features/dashboard/types/summary';

/** The caller is not (or no longer) on the staff of the shop they asked about. */
export class DashboardAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DashboardAccessError';
  }
}

export type DashboardScope = { type: 'member' } | { type: 'shop'; shopId: string };

/** The query key the hub reads the summary under; identical on the server and in the browser. */
export const dashboardSummaryKey = (scope: DashboardScope) =>
  ['dashboard', 'summary', scope.type === 'shop' ? `shop:${scope.shopId}` : 'member'] as const;

/**
 * The account hub's summary for the signed-in member, or for a shop they staff: one database
 * round trip (`get_dashboard_summary`, SECURITY INVOKER, so RLS decides every row) and the hub's
 * own reducers on the result. Always the user-scoped client with the request's cookies; there is
 * no parameter naming a member, so a caller can only ever read their own summary. In shop context
 * the function itself refuses a non-member and leaves out the blocks their role may not see.
 */
export async function getDashboardSummaryServer(
  userId: string,
  scope: DashboardScope = { type: 'member' },
): Promise<DashboardSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_dashboard_summary', {
    p_shop_id: scope.type === 'shop' ? scope.shopId : null,
  });
  if (error) {
    if (error.code === '42501') throw new DashboardAccessError(error.message);
    throw new Error(`Couldn’t load the dashboard summary: ${error.message}`);
  }
  return buildDashboardSummary(data as unknown as DashboardSummaryRows, { userId });
}

import type { Metadata } from 'next';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import AccountHub from '@/features/dashboard/components/account-hub';
import { getServerUser } from '@/features/auth/services/server-user';
import { readServerContextType } from '@/features/context/services/server-context';
import {
  prefetchDashboardSummary,
  prefetchIdentity,
} from '@/features/dashboard/services/dashboard-prefetch';
import { makeServerQueryClient } from '@/libs/query-client-server';

export const metadata: Metadata = {
  title: 'Your account',
};

/**
 * The hub's first paint is two reads made here, in parallel: who the member is (row and shops)
 * and the dashboard summary (one `get_dashboard_summary` round trip: tiles, badges, section
 * order, activity). Both go into the query cache under the keys the hub reads, so the hub lays
 * out once from data already present (audit P-4) instead of from sixteen browser requests.
 *
 * Member context only: a shop context lives in the browser, so a shop's hub fetches its own
 * summary after mount. When the context cookie says `member`, the hub renders in the server
 * HTML; otherwise it renders on mount from the same prefetched data.
 */
export default async function DashboardPage() {
  const [user, contextType] = await Promise.all([getServerUser(), readServerContextType()]);
  const queryClient = makeServerQueryClient();
  if (user && contextType !== 'shop') {
    await Promise.all([
      prefetchIdentity(queryClient, user.id),
      prefetchDashboardSummary(queryClient, user.id),
    ]);
  } else if (user) {
    await prefetchIdentity(queryClient, user.id);
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <AccountHub serverContext={user && contextType === 'member' ? 'member' : undefined} />
    </HydrationBoundary>
  );
}

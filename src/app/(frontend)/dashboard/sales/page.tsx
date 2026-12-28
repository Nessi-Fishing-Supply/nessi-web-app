import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getServerUser } from '@/features/auth/services/server-user';
import { readServerContextType } from '@/features/context/services/server-context';
import { prefetchMemberSales } from '@/features/dashboard/services/dashboard-prefetch';
import { makeServerQueryClient } from '@/libs/query-client-server';
import SalesPage from './sales-page';

/**
 * The member's sales arrive with the page (audit: phone LCP 6.44 s). Prefetched under the
 * member-context key `useSellerOrders` reads, and only when the context cookie says `member`, as
 * the other dashboard pages do: a browser acting as a shop computes its own key and fetches the
 * shop's sales, so a member prefetch there would only render the wrong list on the server.
 */
export default async function Page() {
  const [user, contextType] = await Promise.all([getServerUser(), readServerContextType()]);
  const queryClient = makeServerQueryClient();
  if (user && contextType === 'member') await prefetchMemberSales(queryClient);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SalesPage />
    </HydrationBoundary>
  );
}

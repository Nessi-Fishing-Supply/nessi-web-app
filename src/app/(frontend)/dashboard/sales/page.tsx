import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getServerUser } from '@/features/auth/services/server-user';
import { prefetchMemberSales } from '@/features/dashboard/services/dashboard-prefetch';
import { makeServerQueryClient } from '@/libs/query-client-server';
import SalesPage from './sales-page';

/**
 * The member's sales arrive with the page (audit: phone LCP 6.44 s). Prefetched under the
 * member-context key `useSellerOrders` reads; a browser acting as a shop computes its own key
 * and fetches the shop's sales as before.
 */
export default async function Page() {
  const queryClient = makeServerQueryClient();
  if (await getServerUser()) await prefetchMemberSales(queryClient);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SalesPage />
    </HydrationBoundary>
  );
}

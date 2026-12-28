import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getServerUser } from '@/features/auth/services/server-user';
import { readServerContextType } from '@/features/context/services/server-context';
import { getSellerListingsServer } from '@/features/listings/services/seller-listings-server';
import { makeServerQueryClient } from '@/libs/query-client-server';
import ListingsDashboard from './listings-dashboard';

/**
 * The listing manager's rows arrive with the page in member context: the same read as `GET
 * /api/listings/seller` (user-scoped, RLS; hold end times through `listing_hold_ends`), under the
 * key `useSellerListings()` reads. Only when the context cookie says `member`: a shop's manager
 * is keyed by the shop and fetched in the browser, and prefetching the member's rows for a
 * browser acting as a shop would hand it the wrong list.
 */
export default async function Page() {
  const [user, contextType] = await Promise.all([getServerUser(), readServerContextType()]);
  const queryClient = makeServerQueryClient();
  if (user && contextType === 'member') {
    await queryClient.prefetchQuery({
      queryKey: ['listings', 'seller', 'member', undefined],
      queryFn: () => getSellerListingsServer({ type: 'member', userId: user.id }),
    });
  }
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ListingsDashboard />
    </HydrationBoundary>
  );
}

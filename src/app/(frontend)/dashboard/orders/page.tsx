import { Suspense } from 'react';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getServerUser } from '@/features/auth/services/server-user';
import { getBuyerOrdersForClient } from '@/features/orders/services/order-server';
import { makeServerQueryClient } from '@/libs/query-client-server';
import OrdersPage from './orders-page';

/**
 * The buyer's orders arrive with the page (audit P-2: phone LCP 4.82 s waited on the session and
 * then `/api/orders`). Same key and same response as `useOrders`, so every mutation that
 * invalidates `['orders']` still refetches it; per-request client, never a shared cache.
 */
export default async function OrdersPageWrapper() {
  const queryClient = makeServerQueryClient();
  if (await getServerUser()) {
    await queryClient.prefetchQuery({ queryKey: ['orders'], queryFn: getBuyerOrdersForClient });
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense>
        <OrdersPage />
      </Suspense>
    </HydrationBoundary>
  );
}

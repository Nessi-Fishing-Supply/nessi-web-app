import { Suspense } from 'react';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { getAddressesServer } from '@/features/addresses/services/address-server';
import { AuthSeed } from '@/features/auth/context';
import { getServerUser } from '@/features/auth/services/server-user';
import { prefetchCart } from '@/features/cart/services/cart-prefetch';
import CheckoutFlow from '@/features/checkout/components/checkout-flow';
import { readCurrentCheckoutForPrefetch } from '@/features/checkout/services/checkout-prefetch';
import { makeServerQueryClient } from '@/libs/query-client-server';

export const metadata: Metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

/**
 * Signed-in only: src/proxy.ts sends a guest to sign in and back here. The session, the cart, the
 * saved addresses and the checkout in progress are read on the server and handed to the flow's
 * queries (audit P-2). The checkout is read with the buyer's own session and only when it is
 * still inside its hold (`readCurrentCheckoutForPrefetch`); a lapsed one is left to the API,
 * which settles it. Its query keeps `staleTime: 0`, so the browser still confirms it on mount;
 * the prefetch only means the step paints with it instead of a loading state.
 */
export default async function Page() {
  const user = await getServerUser();
  const queryClient = makeServerQueryClient();
  if (user) {
    await Promise.all([
      prefetchCart(queryClient, user.id),
      queryClient.prefetchQuery({
        queryKey: ['addresses', user.id],
        queryFn: () => getAddressesServer(user.id),
      }),
      readCurrentCheckoutForPrefetch(user.id).then((checkout) => {
        // `undefined`: lapsed or unreadable; the browser's request settles it.
        if (checkout !== undefined) queryClient.setQueryData(['checkout', user.id], checkout);
      }),
    ]);
  }

  return (
    <AuthSeed user={user ?? undefined}>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Suspense fallback={null}>
          <CheckoutFlow />
        </Suspense>
      </HydrationBoundary>
    </AuthSeed>
  );
}

import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { AuthSeed } from '@/features/auth/context';
import { getServerUser } from '@/features/auth/services/server-user';
import { prefetchCart } from '@/features/cart/services/cart-prefetch';
import { makeServerQueryClient } from '@/libs/query-client-server';
import CartPage from './cart-page';

export const metadata: Metadata = {
  title: 'Your cart',
};

/**
 * A member's cart is rendered on the server: the session and the cart rows are read here and
 * handed to the client query, so the first paint is the cart rather than a skeleton waiting on two
 * browser round trips (audit P-2: phone LCP 6.21 s). A guest's cart lives in localStorage, which
 * the server cannot see, so a guest gets no seed and the page resolves in the browser as before.
 */
export default async function Page() {
  const user = await getServerUser();
  const queryClient = makeServerQueryClient();
  if (user) await prefetchCart(queryClient, user.id);

  return (
    <AuthSeed user={user ?? undefined}>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <CartPage />
      </HydrationBoundary>
    </AuthSeed>
  );
}

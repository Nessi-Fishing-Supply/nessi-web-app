import 'server-only';
import type { QueryClient } from '@tanstack/react-query';
import { getCartCountServer, getCartServer } from '@/features/cart/services/cart-server';

/**
 * The member's cart and its count, under the keys `useCart` and `useCartCount` read
 * (`['cart', userId]`, `['cart-count', userId]`), from the same functions `GET /api/cart` and
 * `GET /api/cart/count` answer with. Keyed by the member's id, so the browser cache can never hand
 * these rows to anyone else, and every cart mutation's invalidation still reaches them.
 */
export async function prefetchCart(queryClient: QueryClient, userId: string): Promise<void> {
  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: ['cart', userId],
      queryFn: () => getCartServer(userId),
    }),
    queryClient.prefetchQuery({
      queryKey: ['cart-count', userId],
      queryFn: async () => ({ count: await getCartCountServer(userId) }),
    }),
  ]);
}

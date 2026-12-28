import { describe, it, expect, vi } from 'vitest';
import { dehydrate } from '@tanstack/react-query';

vi.mock('server-only', () => ({}));
const server = vi.hoisted(() => ({
  getCartServer: vi.fn(async (userId: string) => [{ id: `item-of-${userId}` }]),
  getCartCountServer: vi.fn(async () => 3),
}));
vi.mock('@/features/cart/services/cart-server', () => server);

import { prefetchCart } from '../cart-prefetch';
import { makeServerQueryClient } from '@/libs/query-client-server';

describe('prefetchCart', () => {
  it('keys the cart and its count by the member, in the shapes the cart API returns', async () => {
    const client = makeServerQueryClient();
    await prefetchCart(client, 'u1');
    const state = Object.fromEntries(
      dehydrate(client).queries.map((q) => [JSON.stringify(q.queryKey), q.state.data]),
    );
    expect(state).toEqual({
      '["cart","u1"]': [{ id: 'item-of-u1' }],
      '["cart-count","u1"]': { count: 3 },
    });
    expect(server.getCartServer).toHaveBeenCalledWith('u1');
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  user: { id: 'u-1' } as { id: string } | null,
  context: 'member',
}));
const prefetchMemberSales = vi.hoisted(() => vi.fn());

vi.mock('@/features/auth/services/server-user', () => ({ getServerUser: async () => state.user }));
vi.mock('@/features/context/services/server-context', () => ({
  readServerContextType: async () => state.context,
}));
vi.mock('@/features/dashboard/services/dashboard-prefetch', () => ({ prefetchMemberSales }));
vi.mock('@/libs/query-client-server', async () => {
  const { QueryClient } = await import('@tanstack/react-query');
  return { makeServerQueryClient: () => new QueryClient() };
});
vi.mock('../sales-page', () => ({ default: () => null }));

import Page from '../page';

describe('/dashboard/sales server prefetch', () => {
  beforeEach(() => {
    prefetchMemberSales.mockReset();
    state.user = { id: 'u-1' };
  });

  it('prefetches the member’s sales in member context', async () => {
    state.context = 'member';
    await Page();
    expect(prefetchMemberSales).toHaveBeenCalledTimes(1);
  });

  it('prefetches nothing for a browser acting as a shop, so hydration fetches the shop’s sales', async () => {
    state.context = 'shop';
    await Page();
    expect(prefetchMemberSales).not.toHaveBeenCalled();
  });

  it('prefetches nothing for a visitor with no session', async () => {
    state.user = null;
    state.context = 'member';
    await Page();
    expect(prefetchMemberSales).not.toHaveBeenCalled();
  });
});

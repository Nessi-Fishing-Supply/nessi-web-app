import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/features/notifications/services/resolve-notifications', () => ({
  resolveNotificationsServer: vi.fn(async () => undefined),
}));

import { createAdminClient } from '@/libs/supabase/admin';
import { resolveNotificationsServer } from '@/features/notifications/services/resolve-notifications';
import { settleListingOffersServer } from '../settle-listing-offers';

const TYPES = ['offer_received', 'offer_countered', 'offer_accepted'];

/** Offers the listing still has open (pending, or accepted and not used). */
function mockDb(offers: { id: string; buyer_id: string; status: string }[]) {
  const calls: { table: string; filters: unknown[][] }[] = [];
  vi.mocked(createAdminClient).mockReturnValue({
    from: (table: string) => {
      const entry = { table, filters: [] as unknown[][] };
      calls.push(entry);
      const chain: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'in', 'is', 'neq']) {
        chain[m] = (...args: unknown[]) => {
          entry.filters.push([m, ...args]);
          return chain;
        };
      }
      chain.maybeSingle = async () => ({ data: { title: 'Daiwa reel' } });
      chain.then = (resolve: (v: unknown) => unknown) =>
        Promise.resolve({ data: offers, error: null }).then(resolve);
      return chain;
    },
  } as never);
  return calls;
}

beforeEach(() => vi.clearAllMocks());

describe('settleListingOffersServer', () => {
  it('when the item sells to someone else, every open offer stops promising a checkout', async () => {
    const calls = mockDb([
      { id: 'o1', buyer_id: 'b1', status: 'accepted' },
      { id: 'o2', buyer_id: 'b2', status: 'pending' },
    ]);
    await settleListingOffersServer('l1', 'sold', { buyerId: 'winner' });

    const offerQuery = calls.find((c) => c.table === 'offers')!;
    expect(offerQuery.filters).toContainEqual(['in', 'status', ['pending', 'accepted']]);
    expect(offerQuery.filters).toContainEqual(['is', 'consumed_at', null]);
    expect(offerQuery.filters).toContainEqual(['neq', 'buyer_id', 'winner']);

    expect(resolveNotificationsServer).toHaveBeenCalledWith(
      { types: TYPES, offerId: 'o1', userId: 'b1' },
      { body: 'Daiwa reel. It sold to another buyer, so this offer has ended.' },
    );
    expect(resolveNotificationsServer).toHaveBeenCalledWith(
      { types: TYPES, offerId: 'o1', excludeUserId: 'b1' },
      { body: 'Daiwa reel. Sold to another buyer.' },
    );
    expect(resolveNotificationsServer).toHaveBeenCalledWith(
      { types: TYPES, offerId: 'o2', userId: 'b2' },
      { body: 'Daiwa reel. It sold to another buyer, so this offer has ended.' },
    );
  });

  it('when the listing is taken down, both sides read that it is no longer listed', async () => {
    mockDb([{ id: 'o1', buyer_id: 'b1', status: 'accepted' }]);
    await settleListingOffersServer('l1', 'unavailable');
    expect(resolveNotificationsServer).toHaveBeenCalledWith(
      { types: TYPES, offerId: 'o1', userId: 'b1' },
      { body: 'Daiwa reel. No longer listed, so this offer has ended.' },
    );
    expect(resolveNotificationsServer).toHaveBeenCalledWith(
      { types: TYPES, offerId: 'o1', excludeUserId: 'b1' },
      { body: 'Daiwa reel. No longer listed, so this offer has ended.' },
    );
  });

  it('never throws: it follows an action that has already happened', async () => {
    vi.mocked(createAdminClient).mockImplementation(() => {
      throw new Error('down');
    });
    await expect(settleListingOffersServer('l1', 'sold')).resolves.toBeUndefined();
  });
});

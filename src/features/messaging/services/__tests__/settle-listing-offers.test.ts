import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));

import { createAdminClient } from '@/libs/supabase/admin';
import { settleListingOffersServer } from '../settle-listing-offers';

/**
 * The offer rows and their notifications are ended together by `end_listing_offers()` (proven
 * against the database by `messaging/__tests__/offer-ends-with-listing.db.test.ts`); here, what
 * the app asks it to say.
 */
function mockDb() {
  const rpc = vi.fn(async () => ({ data: [], error: null }));
  vi.mocked(createAdminClient).mockReturnValue({
    from: () => {
      const chain: Record<string, unknown> = {};
      for (const m of ['select', 'eq']) chain[m] = () => chain;
      chain.maybeSingle = async () => ({ data: { title: 'Daiwa reel' } });
      return chain;
    },
    rpc,
  } as never);
  return rpc;
}

beforeEach(() => vi.clearAllMocks());

describe('settleListingOffersServer', () => {
  it('when the item sells to someone else, every other open offer ends', async () => {
    const rpc = mockDb();
    await settleListingOffersServer('l1', 'sold', { buyerId: 'winner' });
    expect(rpc).toHaveBeenCalledWith('end_listing_offers', {
      p_listing_id: 'l1',
      p_reason: 'sold',
      p_except_buyer: 'winner',
      p_buyer_body: 'Daiwa reel. It sold to another buyer, so this offer has ended.',
      p_seller_body: 'Daiwa reel. Sold to another buyer.',
    });
  });

  it('when the seller marks it sold by hand, the wording names no buyer', async () => {
    const rpc = mockDb();
    await settleListingOffersServer('l1', 'marked_sold');
    expect(rpc).toHaveBeenCalledWith(
      'end_listing_offers',
      expect.objectContaining({
        p_reason: 'marked_sold',
        p_except_buyer: null,
        p_buyer_body: 'Daiwa reel. The seller marked this item sold.',
      }),
    );
  });

  it('when the listing is taken down, both sides read that it is no longer listed', async () => {
    const rpc = mockDb();
    await settleListingOffersServer('l1', 'unavailable');
    expect(rpc).toHaveBeenCalledWith(
      'end_listing_offers',
      expect.objectContaining({
        p_reason: 'unavailable',
        p_buyer_body: 'Daiwa reel. No longer listed, so this offer has ended.',
        p_seller_body: 'Daiwa reel. No longer listed, so this offer has ended.',
      }),
    );
  });

  it('never throws: it follows an action that has already happened', async () => {
    vi.mocked(createAdminClient).mockImplementation(() => {
      throw new Error('down');
    });
    await expect(settleListingOffersServer('l1', 'sold')).resolves.toBeUndefined();
  });
});

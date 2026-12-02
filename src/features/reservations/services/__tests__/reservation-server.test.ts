import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));

import { createAdminClient } from '@/libs/supabase/admin';
import { reserveListingsServer } from '../reservation-server';

/**
 * The hold rule itself (a lapsed hold is no hold; `reserved` with no live hold is on sale) lives in
 * the `try_reserve_listing()` SQL function, verified against the local database in the
 * 20261201000600 migration's review notes. Here: the service asks that function, per listing, and
 * reports what it said.
 */
describe('reserveListingsServer', () => {
  const rpc = vi.fn();

  beforeEach(() => {
    rpc.mockReset();
    vi.mocked(createAdminClient).mockReturnValue({ rpc } as never);
  });

  it('reserves through the atomic function, which treats a lapsed hold as none', async () => {
    const until = '2026-12-02T12:10:00Z';
    rpc.mockImplementation(async (_name: string, args: { p_listing_id: string }) => ({
      data:
        args.p_listing_id === 'lapsed-hold'
          ? [{ reserved_until: until, failure: null }]
          : [{ reserved_until: null, failure: 'already_reserved' }],
      error: null,
    }));

    const result = await reserveListingsServer('buyer-1', ['lapsed-hold', 'live-hold']);

    expect(rpc).toHaveBeenCalledWith('try_reserve_listing', {
      p_listing_id: 'lapsed-hold',
      p_buyer_id: 'buyer-1',
      p_minutes: 10,
    });
    expect(result).toEqual({
      reserved: [{ listingId: 'lapsed-hold', reservedUntil: until }],
      failed: [{ listingId: 'live-hold', reason: 'already_reserved' }],
    });
  });

  it('reports sold and unavailable listings, and a database error as unavailable', async () => {
    rpc
      .mockResolvedValueOnce({ data: [{ reserved_until: null, failure: 'sold' }], error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'boom' } });

    const result = await reserveListingsServer('buyer-1', ['sold', 'broken']);

    expect(result.failed).toEqual([
      { listingId: 'sold', reason: 'sold' },
      { listingId: 'broken', reason: 'not_active' },
    ]);
  });
});

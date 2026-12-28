// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/features/reservations/services/reservation-server', () => ({
  getLiveCheckoutHoldServer: vi.fn(),
  cleanupExpiredReservationsServer: vi.fn(),
}));

const logModerationFlag = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@/libs/moderation/log-flag', () => ({ logModerationFlag }));

vi.mock('@/features/messaging/services/settle-listing-offers', () => ({
  settleListingOffersServer: vi.fn(async () => undefined),
}));

import { createClient } from '@/libs/supabase/server';
import { settleListingOffersServer } from '@/features/messaging/services/settle-listing-offers';
import {
  cleanupExpiredReservationsServer,
  getLiveCheckoutHoldServer,
} from '@/features/reservations/services/reservation-server';
import { PATCH } from '../route';

type Row = Record<string, unknown>;

const HOLD_MESSAGE = 'A buyer is checking out with this right now. Try again in a few minutes.';

/** Enough of the listings query chain for this route, applied as compare-and-set. */
function fakeListings(rows: Row[], beforeWrite: () => void = () => {}) {
  return (table: string) => {
    if (table !== 'listings') throw new Error(`unexpected table ${table}`);
    const filters: ((row: Row) => boolean)[] = [];
    let patch: Row | null = null;
    const run = () => {
      if (patch) beforeWrite();
      const matched = rows.filter((row) => filters.every((f) => f(row)));
      if (patch) for (const row of matched) Object.assign(row, patch);
      return matched;
    };
    const chain = {
      select: () => chain,
      update: (values: Row) => {
        patch = values;
        return chain;
      },
      eq: (column: string, value: unknown) => {
        filters.push((row) => row[column] === value);
        return chain;
      },
      is: (column: string, value: unknown) => {
        filters.push((row) => (row[column] ?? null) === value);
        return chain;
      },
      in: (column: string, values: unknown[]) => {
        filters.push((row) => values.includes(row[column]));
        return chain;
      },
      order: () => chain,
      single: async () => {
        const [row] = run();
        return row ? { data: { ...row }, error: null } : { data: null, error: { message: 'none' } };
      },
      maybeSingle: async () => {
        const [row] = run();
        return { data: row ? { ...row } : null, error: null };
      },
    };
    return chain;
  };
}

const patchStatus = (body: Row) =>
  PATCH(
    new Request('http://localhost/api/listings/l1/status', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: 'l1' }) },
  );

describe('PATCH /api/listings/[id]/status during a checkout hold', () => {
  let rows: Row[];
  let beforeWrite: () => void;

  beforeEach(() => {
    vi.clearAllMocks();
    rows = [{ id: 'l1', seller_id: 'seller-1', status: 'active', deleted_at: null }];
    beforeWrite = () => {};
    vi.mocked(createClient).mockImplementation(
      async () =>
        ({
          auth: { getUser: async () => ({ data: { user: { id: 'seller-1' } } }) },
          from: fakeListings(rows, () => beforeWrite()),
        }) as never,
    );
    vi.mocked(getLiveCheckoutHoldServer).mockResolvedValue(null);
  });

  for (const status of ['sold', 'archived']) {
    it(`refuses ${status} while a buyer's hold is live, with the reason`, async () => {
      rows[0].status = 'reserved';
      vi.mocked(getLiveCheckoutHoldServer).mockResolvedValue({
        reservedUntil: new Date(Date.now() + 5 * 60_000).toISOString(),
      });

      const res = await patchStatus({ status });

      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: HOLD_MESSAGE, code: 'checkout_hold' });
      expect(rows[0].status).toBe('reserved');
    });
  }

  it('lets the seller act on a listing whose hold has lapsed', async () => {
    // The row still says reserved until a sweep runs; the sweep is what frees it.
    rows[0].status = 'reserved';
    vi.mocked(cleanupExpiredReservationsServer).mockImplementation(async () => {
      rows[0].status = 'active';
    });

    const res = await patchStatus({ status: 'sold' });

    expect(res.status).toBe(200);
    expect(cleanupExpiredReservationsServer).toHaveBeenCalled();
    expect(rows[0].status).toBe('sold');
  });

  it('marks an unheld listing sold as before', async () => {
    const res = await patchStatus({ status: 'archived' });
    expect(res.status).toBe(200);
    expect(rows[0].status).toBe('archived');
  });

  it.each([
    { title: 'Personal Sex Slave' },
    { title: 'Spinning reel', brand: 'F*cking Penn' },
    { title: 'Spinning reel', attributes: { color: 'whore red' } },
  ])('does not put refused language back on sale: %o', async (text) => {
    Object.assign(rows[0], { status: 'archived', ...text });

    const res = await patchStatus({ status: 'active' });

    expect(res.status).toBe(422);
    expect((await res.json()).error).toMatch(/language we don’t allow/);
    expect(rows[0].status).toBe('archived');
    expect(logModerationFlag).toHaveBeenCalledWith(
      expect.objectContaining({ memberId: 'seller-1', action: 'block', sourceId: 'l1' }),
    );
  });

  it('taking a listing down ends its open offers as no longer listed', async () => {
    await patchStatus({ status: 'archived' });
    expect(settleListingOffersServer).toHaveBeenCalledWith('l1', 'unavailable');
  });

  it('marking it sold elsewhere ends its open offers as sold', async () => {
    await patchStatus({ status: 'sold' });
    expect(settleListingOffersServer).toHaveBeenCalledWith('l1', 'marked_sold');
  });

  it('a refused change settles nothing', async () => {
    rows[0].status = 'reserved';
    vi.mocked(getLiveCheckoutHoldServer).mockResolvedValue({
      reservedUntil: new Date(Date.now() + 5 * 60_000).toISOString(),
    });
    await patchStatus({ status: 'archived' });
    expect(settleListingOffersServer).not.toHaveBeenCalled();
  });

  it('refuses when a buyer takes a hold between the check and the write', async () => {
    beforeWrite = () => {
      // try_reserve_listing() commits first: the listing is reserved now.
      rows[0].status = 'reserved';
      vi.mocked(getLiveCheckoutHoldServer).mockResolvedValue({
        reservedUntil: new Date(Date.now() + 10 * 60_000).toISOString(),
      });
    };

    const res = await patchStatus({ status: 'sold' });

    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe('checkout_hold');
    expect(rows[0].status).toBe('reserved');
  });
});

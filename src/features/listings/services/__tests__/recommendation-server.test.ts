// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Every builder call, in order, per `from()` — the query a test asserts on. */
const db = vi.hoisted(() => ({
  queries: [] as Array<Array<[string, unknown[]]>>,
  rows: [] as Array<Record<string, unknown>>,
}));

function builder() {
  const calls: Array<[string, unknown[]]> = [];
  db.queries.push(calls);
  const target: Record<string, unknown> = {
    then: (resolve: (value: unknown) => unknown) => resolve({ data: db.rows, error: null }),
  };
  const proxy: unknown = new Proxy(target, {
    get(obj, prop: string) {
      if (prop in obj) return obj[prop];
      return (...args: unknown[]) => {
        calls.push([prop, args]);
        return proxy;
      };
    },
  });
  return proxy;
}

vi.mock('@/libs/supabase/server', () => ({
  createClient: async () => ({ from: () => builder() }),
}));
vi.mock('@/features/recently-viewed/services/recently-viewed-server', () => ({
  getRecentlyViewedIds: vi.fn(async () => []),
}));
vi.mock('@/features/listings/services/listing-seller', () => ({
  LISTING_CARD_SELECT: '*',
  attachSellers: (rows: unknown) => rows,
}));

import { getRecommendationsServer } from '../recommendation-server';

const has = (calls: Array<[string, unknown[]]>, method: string, ...args: unknown[]) =>
  calls.some(([m, a]) => m === method && JSON.stringify(a) === JSON.stringify(args));

const MEMBER = '11111111-1111-4111-8111-111111111111';
const LISTING = '22222222-2222-4222-8222-222222222222';

beforeEach(() => {
  db.queries = [];
  db.rows = [];
});

describe('More from this seller', () => {
  it("lists only a member's own non-shop listings for a member's listing", async () => {
    await getRecommendationsServer({
      context: 'seller',
      sellerId: MEMBER,
      excludeListingId: LISTING,
    });
    const [calls] = db.queries;
    expect(has(calls, 'eq', 'seller_id', MEMBER)).toBe(true);
    expect(has(calls, 'is', 'shop_id', null)).toBe(true);
    expect(has(calls, 'neq', 'id', LISTING)).toBe(true);
    expect(has(calls, 'eq', 'status', 'active')).toBe(true);
  });

  it("lists the shop's listings for a shop's listing, whoever created them", async () => {
    await getRecommendationsServer({
      context: 'seller',
      sellerId: MEMBER,
      shopId: 'shop-1',
      excludeListingId: LISTING,
    });
    const [calls] = db.queries;
    expect(has(calls, 'eq', 'shop_id', 'shop-1')).toBe(true);
    expect(calls.some(([m, a]) => m === 'eq' && a[0] === 'seller_id')).toBe(false);
  });
});

describe('You might also like', () => {
  it("never recommends the member's own listings", async () => {
    const { getRecentlyViewedIds } =
      await import('@/features/recently-viewed/services/recently-viewed-server');
    vi.mocked(getRecentlyViewedIds).mockResolvedValueOnce([LISTING]);
    db.rows = [{ category: 'reels' }];

    await getRecommendationsServer({ context: 'also_liked', userId: MEMBER });

    const final = db.queries.at(-1)!;
    expect(has(final, 'neq', 'seller_id', MEMBER)).toBe(true);
  });
});

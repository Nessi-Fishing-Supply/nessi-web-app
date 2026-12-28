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

describe('You Might Also Like', () => {
  it('reads the categories of what the member viewed', async () => {
    const { getRecentlyViewedIds } =
      await import('@/features/recently-viewed/services/recently-viewed-server');
    vi.mocked(getRecentlyViewedIds).mockResolvedValueOnce([LISTING]);
    db.rows = [{ category: 'reels' }];
    await getRecommendationsServer({ context: 'also_liked', userId: MEMBER });
    expect(has(db.queries[0], 'in', 'id', [LISTING])).toBe(true);
  });
});

describe("a viewer's own listings appear in no strip", () => {
  const OWN = {
    id: 'aaaaaaaa-0000-4000-8000-000000000001',
    seller_id: MEMBER,
    shop_id: null,
    category: 'reels',
  };
  const OWN_SHOP = {
    id: 'aaaaaaaa-0000-4000-8000-000000000002',
    seller_id: 'teammate',
    shop_id: 'my-shop',
    category: 'reels',
  };
  const OTHER = {
    id: 'aaaaaaaa-0000-4000-8000-000000000003',
    seller_id: 'someone',
    shop_id: null,
    category: 'reels',
  };

  beforeEach(() => {
    // Every query in these tests answers with the same rows: the viewer's shop memberships are
    // read from them too ({ shop_id: 'my-shop' } is the viewer's shop).
    db.rows = [OWN, OWN_SHOP, OTHER];
  });

  const NAMES: Record<string, string> = {
    [OWN.id]: 'own',
    [OWN_SHOP.id]: 'own-shop',
    [OTHER.id]: 'other',
  };
  const ids = (rows: unknown[]) => (rows as { id: string }[]).map((r) => NAMES[r.id]);

  it('similar items', async () => {
    const rows = await getRecommendationsServer({
      context: 'similar',
      listingId: LISTING,
      category: 'reels',
      condition: 'good',
      viewerId: MEMBER,
    });
    expect(ids(rows)).toEqual(['other']);
  });

  it('more from this seller', async () => {
    const rows = await getRecommendationsServer({
      context: 'seller',
      sellerId: MEMBER,
      viewerId: MEMBER,
    });
    expect(ids(rows)).toEqual(['other']);
  });

  it('you might also like', async () => {
    const { getRecentlyViewedIds } =
      await import('@/features/recently-viewed/services/recently-viewed-server');
    vi.mocked(getRecentlyViewedIds).mockResolvedValueOnce([LISTING]);
    const rows = await getRecommendationsServer({
      context: 'also_liked',
      userId: MEMBER,
      viewerId: MEMBER,
    });
    expect(ids(rows)).toEqual(['other']);
  });

  it('recently viewed leaves out own listings and ones the viewer bought, in viewed order', async () => {
    // The viewer's orders are read from the same rows: none of them is a purchase here.
    const rows = await getRecommendationsServer({
      context: 'recently_viewed',
      listingIds: [OTHER.id, OWN.id, OWN_SHOP.id],
      viewerId: MEMBER,
    });
    expect(ids(rows)).toEqual(['other']);
  });

  it('a guest sees everything', async () => {
    const rows = await getRecommendationsServer({
      context: 'recently_viewed',
      listingIds: [OWN.id, OTHER.id],
    });
    // (The mock answers every row; the ones asked for come first, in the order asked.)
    expect(ids(rows).slice(0, 2)).toEqual(['own', 'other']);
  });
});

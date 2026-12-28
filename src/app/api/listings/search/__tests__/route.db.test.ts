// @vitest-environment node
/**
 * Search behavior against the real local database.
 *
 * Ranking and matching live in Postgres (the `search_vector` generated column and the
 * `search_listings` function), so a mocked client cannot test them. This suite calls the route
 * handler with a real Supabase client pointed at the local stack and derives every expectation
 * from the rows in that database, so it holds for the sparse seed and the dense audit seed alike.
 * It skips itself when `.env.local` does not point at a local Supabase (CI has no database).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { describe, it, expect, vi, beforeAll } from 'vitest';

function readLocalEnv(): { url: string; key: string } | null {
  try {
    const text = readFileSync(path.resolve(__dirname, '../../../../../../.env.local'), 'utf8');
    const get = (name: string) => text.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim();
    const url = get('NEXT_PUBLIC_SUPABASE_URL');
    const key = get('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
    if (!url || !key || !/127\.0\.0\.1|localhost/.test(url)) return null;
    return { url, key };
  } catch {
    return null;
  }
}

const env = readLocalEnv();

async function databaseReachable(): Promise<boolean> {
  if (!env) return false;
  try {
    const res = await fetch(`${env.url}/rest/v1/`, { headers: { apikey: env.key } });
    return res.ok;
  } catch {
    return false;
  }
}

const reachable = await databaseReachable();

// The route reads the visitor's saved location for `sort=near`, through a server-only module.
vi.mock('server-only', () => ({}));
const viewer = vi.hoisted(() => ({
  location: null as { state: string; lat: number; lng: number; shared: boolean } | null,
}));
vi.mock('@/features/personalization/services/viewer-preferences', () => ({
  getViewerLocation: async () => viewer.location,
}));

vi.mock('@/libs/supabase/server', () => ({
  createClient: async () => createSupabaseClient(env!.url, env!.key),
}));

type Row = {
  id: string;
  category: string;
  title: string;
  brand: string | null;
  price_cents: number;
};
type SearchResponse = {
  listings: Row[];
  total: number;
  correction?: { query: string; original: string; category?: string };
};

async function search(q: string, limit = 100, extra = ''): Promise<SearchResponse> {
  const { GET } = await import('../route');
  const res = await GET(
    new Request(
      `http://localhost/api/listings/search?q=${encodeURIComponent(q)}&limit=${limit}${extra}`,
    ),
  );
  expect(res.status).toBe(200);
  return (await res.json()) as SearchResponse;
}

describe.skipIf(!reachable)('GET /api/listings/search against the local database', () => {
  let active: (Row & { description: string | null })[] = [];

  beforeAll(async () => {
    const db = createSupabaseClient(env!.url, env!.key);
    const { data, error } = await db
      .from('listings')
      .select('id, category, title, brand, description, price_cents')
      .eq('status', 'active')
      .is('deleted_at', null);
    if (error) throw error;
    active = data ?? [];
  });

  it('"reel" returns every active reel', async () => {
    const reels = active.filter((l) => l.category === 'reels');
    expect(reels.length).toBeGreaterThan(0);

    const { listings, total } = await search('reel');
    const ids = new Set(listings.map((l) => l.id));
    for (const reel of reels) expect(ids.has(reel.id)).toBe(true);
    expect(total).toBe(listings.length);
  });

  it('"reels" finds the same reels', async () => {
    const reels = active.filter((l) => l.category === 'reels');
    const { listings } = await search('reels');
    const ids = new Set(listings.map((l) => l.id));
    for (const reel of reels) expect(ids.has(reel.id)).toBe(true);
  });

  it('"ree" matches reels as a prefix', async () => {
    const reels = active.filter((l) => l.category === 'reels');
    const { listings } = await search('ree');
    const ids = new Set(listings.map((l) => l.id));
    for (const reel of reels) expect(ids.has(reel.id)).toBe(true);
  });

  it('"Penn" still finds every Penn listing', async () => {
    const penn = active.filter((l) => /penn/i.test(`${l.title} ${l.brand ?? ''}`));
    expect(penn.length).toBeGreaterThan(0);

    const { listings } = await search('Penn');
    const ids = new Set(listings.map((l) => l.id));
    for (const listing of penn) expect(ids.has(listing.id)).toBe(true);
  });

  it('ranks every reel above a non-reel that only mentions a reel', async () => {
    const { listings } = await search('reel');
    const lastReel = listings.map((l) => l.category).lastIndexOf('reels');
    const firstOther = listings.findIndex((l) => l.category !== 'reels' && !/reel/i.test(l.title));
    if (firstOther === -1) return; // nothing to outrank in this dataset
    expect(lastReel).toBeLessThan(firstOther);
  });

  it('returns nothing, not an error, for a query that matches nothing', async () => {
    const { listings, total } = await search('zzzzqqq');
    expect(listings).toEqual([]);
    expect(total).toBe(0);
  });

  it('lets an explicit sort replace relevance, over the same matches', async () => {
    const ranked = await search('reel');
    const sorted = await search('reel', 100, '&sort=price_asc');
    expect(sorted.total).toBe(ranked.total);
    const prices = sorted.listings.map((l) => l.price_cents);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });

  it('pages a ranked search without repeating or dropping a listing', async () => {
    const all = await search('reel');
    const first = await search('reel', 5);
    const { GET } = await import('../route');
    const res = await GET(
      new Request('http://localhost/api/listings/search?q=reel&limit=5&page=2'),
    );
    const second = (await res.json()) as SearchResponse;
    expect([...first.listings, ...second.listings].map((l) => l.id)).toEqual(
      all.listings.slice(0, 10).map((l) => l.id),
    );
  });
});

/**
 * Typo tolerance lives in `suggest_search_terms` (migration 20261228000000). A database that has
 * not had that migration answers "no such function", and the search then simply does not correct,
 * so these are skipped there instead of failing.
 */
async function correctionAvailable(): Promise<boolean> {
  if (!reachable) return false;
  const db = createSupabaseClient(env!.url, env!.key);
  const { error } = await db.rpc('suggest_search_terms', { q: 'reels' });
  return !error;
}

const canCorrect = await correctionAvailable();

describe.skipIf(!canCorrect)('misspellings, against the local database', () => {
  const ids = (response: SearchResponse) => response.listings.map((l) => l.id);

  it('"reell" returns what "reels" returns, and says so', async () => {
    const reels = await search('reels');
    expect(reels.total).toBeGreaterThan(0);
    expect(reels.correction).toBeUndefined();

    const misspelled = await search('reell');
    expect(misspelled.correction).toEqual({ query: 'reels', original: 'reell', category: 'reels' });
    expect(ids(misspelled)).toEqual(ids(reels));
    expect(misspelled.total).toBe(reels.total);
  });

  it('exact=true searches for the misspelling itself', async () => {
    const exact = await search('reell', 100, '&exact=true');
    expect(exact.correction).toBeUndefined();
    expect(exact.total).toBe(0);
  });

  it.each([
    ['shimanno', 'shimano'],
    ['flourocarbon', 'fluorocarbon'],
    ['tackel', 'tackle'],
    ['st criox', 'st croix'],
    ['bait caster', 'baitcaster'],
    ['spining reel', 'spinning reel'],
    ['shimnao stardic', 'shimano stradic'],
  ])('"%s" is searched as "%s"', async (typed, meant) => {
    const expected = await search(meant);
    if (expected.total === 0) return; // this dataset has nothing for the correct spelling either
    const misspelled = await search(typed);
    expect(misspelled.correction?.query).toBe(meant);
    expect(misspelled.correction?.original).toBe(typed);
    expect(ids(misspelled)).toEqual(ids(expected));
  });

  it('keeps the filters and the sort on a corrected search', async () => {
    const expected = await search('reels', 100, '&sort=price_asc&condition=good,like_new');
    const misspelled = await search('reell', 100, '&sort=price_asc&condition=good,like_new');
    expect(ids(misspelled)).toEqual(ids(expected));
    if (expected.total > 0) expect(misspelled.correction?.query).toBe('reels');
    else expect(misspelled.correction).toBeUndefined();
  });

  it('never corrects a word under four letters', async () => {
    const { total, correction } = await search('rdo');
    expect(total).toBe(0);
    expect(correction).toBeUndefined();
  });

  it('never corrects a number into a different number', async () => {
    const { total, correction } = await search('25000987');
    expect(total).toBe(0);
    expect(correction).toBeUndefined();
  });

  it('only ever corrects to something that has results', async () => {
    for (const typed of ['marlin', 'sinker', 'zander', 'pliers', 'kastking', 'qwertyuiop']) {
      const { total, correction } = await search(typed);
      if (correction) expect(total).toBeGreaterThan(0);
    }
  });
});

describe.skipIf(!reachable)('attribute filters and Near me, against the local database', () => {
  type Full = {
    id: string;
    category: string;
    brand: string | null;
    location_state: string | null;
    published_at: string | null;
    attributes: Record<string, unknown> | null;
  };
  let active: Full[] = [];

  async function browse(query: string) {
    const { GET } = await import('../route');
    const res = await GET(new Request(`http://localhost/api/listings/search?limit=100&${query}`));
    expect(res.status).toBe(200);
    return {
      body: (await res.json()) as Omit<SearchResponse, 'listings'> & {
        listings: (Row & { location_state: string | null; attributes: Full['attributes'] })[];
        near?: { state: string; shared: boolean };
      },
      cacheControl: res.headers.get('cache-control'),
    };
  }

  const sorted = (rows: { id: string }[]) => rows.map((row) => row.id).sort();
  const reels = () => active.filter((row) => row.category === 'reels');
  const attr = (row: Full, key: string) => row.attributes?.[key];

  beforeAll(async () => {
    const db = createSupabaseClient(env!.url, env!.key);
    const { data, error } = await db
      .from('listings')
      .select('id, category, brand, location_state, published_at, attributes')
      .eq('status', 'active')
      .is('deleted_at', null)
      .eq('is_visible', true);
    if (error) throw error;
    active = (data ?? []) as Full[];
    viewer.location = null;
  });

  it('filters a select attribute to exactly the listings that have that value', async () => {
    const expected = reels().filter((row) =>
      ['Spinning', 'Baitcasting'].includes(String(attr(row, 'reel_type'))),
    );
    const { body } = await browse('category=reels&reel_type=spinning,baitcasting');
    expect(sorted(body.listings)).toEqual(sorted(expected));
    expect(body.total).toBe(expected.length);
  });

  it('filters a numeric attribute by band, the lower edge in and the upper edge out', async () => {
    const expected = active.filter((row) => {
      const length = attr(row, 'length_ft');
      return row.category === 'rods' && typeof length === 'number' && length >= 6 && length < 7;
    });
    const { body } = await browse('category=rods&length_ft=6-7');
    expect(sorted(body.listings)).toEqual(sorted(expected));
  });

  it('bands gear ratio by its leading number', async () => {
    const expected = reels().filter((row) =>
      /^[1-5]([^0-9]|$)/.test(String(attr(row, 'gear_ratio'))),
    );
    const { body } = await browse('category=reels&gear_ratio=under-6');
    expect(sorted(body.listings)).toEqual(sorted(expected));
  });

  it('matches a brand whole, without case, across categories', async () => {
    const brand = active.find((row) => row.brand)?.brand;
    if (!brand) return;
    const expected = active.filter((row) => row.brand?.toLowerCase() === brand.toLowerCase());
    const { body } = await browse(`brand=${encodeURIComponent(brand.toUpperCase())}`);
    expect(sorted(body.listings)).toEqual(sorted(expected));
  });

  it('ANDs two attribute filters', async () => {
    const expected = reels().filter(
      (row) => attr(row, 'reel_type') === 'Spinning' && attr(row, 'hand') === 'Right hand',
    );
    const { body } = await browse('category=reels&reel_type=spinning&hand=right-hand');
    expect(sorted(body.listings)).toEqual(sorted(expected));
  });

  it('ignores an unknown value, an unknown key and another category’s key', async () => {
    const { body } = await browse('category=reels&reel_type=bogus&power=medium&nonsense=1');
    expect(body.total).toBe(reels().length);
  });

  it('ignores a category’s attribute filter when no single category is chosen', async () => {
    const { body } = await browse('reel_type=spinning');
    expect(body.total).toBe(active.length);
  });

  it('keeps an attribute filter on a corrected search', async () => {
    const meant = await browse('q=reels&category=reels&reel_type=spinning');
    const typed = await browse('q=reell&category=reels&reel_type=spinning');
    expect(sorted(typed.body.listings)).toEqual(sorted(meant.body.listings));
    for (const listing of typed.body.listings) {
      expect(listing.attributes?.reel_type).toBe('Spinning');
    }
    if (meant.body.total > 0) expect(typed.body.correction?.query).toBe('reels');
    // And it narrows: fewer than the same corrected search without it.
    const unfiltered = await browse('q=reell&category=reels');
    expect(typed.body.total).toBeLessThanOrEqual(unfiltered.body.total);
  });

  describe('sort=near', () => {
    it('falls back to the default order, and says nothing, with no saved location', async () => {
      viewer.location = null;
      const near = await browse('sort=near&category=reels');
      const plain = await browse('category=reels');
      expect(near.body.near).toBeUndefined();
      expect(near.body.listings.map((l) => l.id)).toEqual(plain.body.listings.map((l) => l.id));
    });

    it('orders by distance to each listing’s state: home state first, newest first within one', async () => {
      viewer.location = { state: 'TN', lat: 35.86, lng: -86.35, shared: false };
      const { body, cacheControl } = await browse('sort=near');
      viewer.location = null;

      expect(body.near).toEqual({ state: 'TN', shared: false });
      expect(cacheControl).toContain('no-store');
      expect(body.total).toBe(active.length);
      expect(sorted(body.listings)).toEqual(sorted(active));

      const { statesByDistance } = await import('@/features/listings/utils/state-distance-order');
      const order = statesByDistance({ state: 'TN', lat: 35.86, lng: -86.35 });
      const rank = (state: string | null) => {
        const at = state ? order.indexOf(state.toUpperCase()) : -1;
        return at === -1 ? order.length : at;
      };
      const published = new Map(active.map((row) => [row.id, row.published_at ?? '']));

      body.listings.slice(1).forEach((listing, index) => {
        const before = body.listings[index];
        const step = rank(listing.location_state) - rank(before.location_state);
        expect(step, `${before.id} then ${listing.id}`).toBeGreaterThanOrEqual(0);
        if (step === 0) {
          expect(published.get(before.id)! >= published.get(listing.id)!).toBe(true);
        }
      });
      if (active.some((row) => row.location_state === 'TN')) {
        expect(body.listings[0].location_state).toBe('TN');
      }
    });

    it('pages that order without repeating or dropping a listing', async () => {
      viewer.location = { state: 'CO', lat: 39.7, lng: -105.0, shared: true };
      const whole = await browse('sort=near&category=reels&reel_type=spinning');
      const { GET } = await import('../route');
      const paged: string[] = [];
      for (let pageNumber = 1; paged.length < whole.body.total; pageNumber += 1) {
        const res = await GET(
          new Request(
            `http://localhost/api/listings/search?sort=near&category=reels&reel_type=spinning&limit=2&page=${pageNumber}`,
          ),
        );
        const body = (await res.json()) as SearchResponse;
        if (body.listings.length === 0) break;
        paged.push(...body.listings.map((l) => l.id));
      }
      viewer.location = null;

      expect(whole.body.near).toEqual({ state: 'CO', shared: true });
      expect(paged).toEqual(whole.body.listings.map((l) => l.id));
    });
  });
});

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
type SearchResponse = { listings: Row[]; total: number };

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

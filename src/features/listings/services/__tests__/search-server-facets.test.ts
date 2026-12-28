import { describe, it, expect, vi, beforeEach } from 'vitest';
import { searchListingsServer } from '../search-server';
import type { SuggestedTerm } from '../search-correction';

vi.mock('@/features/listings/services/listing-seller', () => ({
  LISTING_CARD_SELECT: '*',
  attachSellers: (rows: unknown[] | null) => rows ?? [],
}));

type Call = [string, ...unknown[]];
type Request = { source: string; args?: Record<string, unknown>; calls: Call[] };

/**
 * A Supabase stand-in that records every query and answers id reads from `ids`. What Postgres
 * does with a filter is checked against the real database by hand (see the facet report); this
 * pins down which queries the service makes and that every one of them carries the filters.
 */
function fakeSupabase(answers: {
  /** Ids per function call: `search_listings` by its query string, `listings_by_state_order`. */
  fullText?: Record<string, string[]>;
  near?: string[];
  table?: string[];
  suggestions?: Record<string, SuggestedTerm[]>;
}) {
  const requests: Request[] = [];

  const chain = (request: Request, settle: () => unknown) => {
    requests.push(request);
    const proxy: any = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            return (resolve: (value: unknown) => unknown) => resolve(settle());
          }
          return (...args: unknown[]) => {
            request.calls.push([String(prop), ...args]);
            return proxy;
          };
        },
      },
    );
    return proxy;
  };

  const page = (request: Request, ids: string[]) => {
    const range = request.calls.find(([method]) => method === 'range');
    const [from, to] = range ? (range.slice(1) as [number, number]) : [0, ids.length - 1];
    return { data: ids.slice(from, to + 1).map((id) => ({ id })), count: ids.length, error: null };
  };

  const supabase = {
    rpc(name: string, args: Record<string, unknown>) {
      const request: Request = { source: name, args, calls: [] };
      if (name === 'suggest_search_terms') {
        return chain(request, () => ({
          data: answers.suggestions?.[args.q as string] ?? [],
          error: null,
        }));
      }
      if (name === 'listings_by_state_order') {
        return chain(request, () => page(request, answers.near ?? []));
      }
      return chain(request, () =>
        page(request, answers.fullText?.[args.search_query as string] ?? []),
      );
    },
    from(table: string) {
      const request: Request = { source: table, calls: [] };
      return chain(request, () => {
        const byId = request.calls.find(([method, column]) => method === 'in' && column === 'id');
        if (byId) return { data: (byId[2] as string[]).map((id) => ({ id })), error: null };
        return page(request, answers.table ?? []);
      });
    },
  };

  return { supabase: supabase as never, requests };
}

/** The queries that decide which listings are on the page (not the card-data fetch by id). */
const deciding = (requests: Request[]) =>
  requests.filter(
    (request) =>
      request.source !== 'suggest_search_terms' &&
      !request.calls.some(([method, column]) => method === 'in' && column === 'id'),
  );

const has = (request: Request, ...call: Call) =>
  request.calls.some((made) => JSON.stringify(made) === JSON.stringify(call));

const TYPE_FLY: Call = ['in', 'attributes->>reel_type', ['Fly']];

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('searchListingsServer: attribute filters', () => {
  it('applies them to a plain browse, count and page alike', async () => {
    const db = fakeSupabase({ table: ['a', 'b'] });
    const result = await searchListingsServer(
      db.supabase,
      new URLSearchParams('category=reels&reel_type=fly&gear_ratio=7-8'),
    );

    expect(result.total).toBe(2);
    const queries = deciding(db.requests);
    expect(queries).toHaveLength(2);
    for (const query of queries) {
      expect(has(query, ...TYPE_FLY)).toBe(true);
      expect(has(query, 'or', 'attributes->>gear_ratio.match."^7([^0-9]|$)"')).toBe(true);
    }
  });

  it('ignores an unknown key or value instead of passing it to the database', async () => {
    const db = fakeSupabase({ table: ['a'] });
    await searchListingsServer(
      db.supabase,
      new URLSearchParams('category=reels&reel_type=bogus&power=medium&evil=1%3Bdrop'),
    );
    const asked = JSON.stringify(deciding(db.requests).map((request) => request.calls));
    expect(asked).not.toContain('attributes');
    expect(asked).not.toContain('bogus');
    expect(asked).not.toContain('drop');
  });

  it('applies them to a keyword search', async () => {
    const db = fakeSupabase({ fullText: { 'battenkill:*': ['a'] } });
    const result = await searchListingsServer(
      db.supabase,
      new URLSearchParams('q=battenkill&category=reels&reel_type=fly'),
    );
    expect(result.total).toBe(1);
    expect(has(db.requests[0], ...TYPE_FLY)).toBe(true);
  });

  it('keeps them on when a misspelled query is corrected', async () => {
    const db = fakeSupabase({
      fullText: { 'reels:*': ['a', 'b'] },
      suggestions: {
        reell: [{ ordinal: 1, word: 'reell', suggestion: 'reels', distance: 1, category: 'reels' }],
      },
    });
    const result = await searchListingsServer(
      db.supabase,
      new URLSearchParams('q=reell&category=reels&reel_type=fly&brand=Orvis'),
    );

    expect(result.correction?.query).toBe('reels');
    expect(result.listings.map((listing) => listing.id)).toEqual(['a', 'b']);
    // The typed search, its substring fallback and the corrected search: every one filtered.
    const queries = deciding(db.requests);
    expect(queries.length).toBeGreaterThanOrEqual(3);
    for (const query of queries) {
      expect(has(query, ...TYPE_FLY)).toBe(true);
      expect(has(query, 'or', 'brand.ilike."Orvis"')).toBe(true);
    }
  });

  it('drops a correction the attribute filters leave nothing of', async () => {
    const db = fakeSupabase({
      fullText: {},
      suggestions: {
        reell: [{ ordinal: 1, word: 'reell', suggestion: 'reels', distance: 1, category: 'reels' }],
      },
    });
    const result = await searchListingsServer(
      db.supabase,
      new URLSearchParams('q=reell&category=reels&reel_type=fly'),
    );
    expect(result.total).toBe(0);
    expect(result.correction).toBeUndefined();
  });
});

describe('searchListingsServer: Near Me', () => {
  const nashville = { state: 'TN', lat: 36.2, lng: -86.8, shared: true };

  it('orders by state from the viewer’s position, and says what it measured from', async () => {
    const db = fakeSupabase({ near: ['tn1', 'tn2', 'ky1', 'ar1'] });
    const result = await searchListingsServer(
      db.supabase,
      new URLSearchParams('sort=near&category=reels&reel_type=fly'),
      { viewer: nashville },
    );

    expect(result.near).toEqual({ state: 'TN', shared: true });
    expect(result.listings.map((listing) => listing.id)).toEqual(['tn1', 'tn2', 'ky1', 'ar1']);
    expect(result.total).toBe(4);

    const [ordered] = db.requests;
    expect(ordered.source).toBe('listings_by_state_order');
    const order = ordered.args!.state_order as string[];
    expect(order[0]).toBe('TN');
    expect(order.indexOf('KY')).toBeLessThan(order.indexOf('AR'));
    expect(ordered.args).not.toHaveProperty('search_query');
    // The ordinary filters narrow it and no column order replaces the function's.
    expect(has(ordered, ...TYPE_FLY)).toBe(true);
    expect(has(ordered, 'in', 'category', ['reels'])).toBe(true);
    expect(ordered.calls.some(([method]) => method === 'order')).toBe(false);
  });

  it('pages inside that order', async () => {
    const db = fakeSupabase({ near: ['a', 'b', 'c', 'd', 'e'] });
    const result = await searchListingsServer(
      db.supabase,
      new URLSearchParams('sort=near&page=2&limit=2'),
      { viewer: nashville },
    );
    expect(result.listings.map((listing) => listing.id)).toEqual(['c', 'd']);
    expect(result.total).toBe(5);
  });

  it('keeps a keyword search inside that order', async () => {
    const db = fakeSupabase({ near: ['a'] });
    const result = await searchListingsServer(
      db.supabase,
      new URLSearchParams('sort=near&q=penn battle'),
      { viewer: nashville },
    );
    expect(result.near?.state).toBe('TN');
    expect(db.requests[0].source).toBe('listings_by_state_order');
    expect(db.requests[0].args!.search_query).toBe('penn:* & battle:*');
  });

  it('falls back to the default order, and claims nothing, with nowhere to measure from', async () => {
    const db = fakeSupabase({ table: ['a', 'b'] });
    const result = await searchListingsServer(db.supabase, new URLSearchParams('sort=near'));

    expect(result.near).toBeUndefined();
    expect(result.total).toBe(2);
    expect(db.requests.some((request) => request.source === 'listings_by_state_order')).toBe(false);
    expect(
      deciding(db.requests).some((request) =>
        has(request, 'order', 'published_at', { ascending: false }),
      ),
    ).toBe(true);
  });

  it('reads no location for any other sort', async () => {
    const db = fakeSupabase({ table: ['a'] });
    const result = await searchListingsServer(db.supabase, new URLSearchParams('sort=price_asc'), {
      viewer: nashville,
    });
    expect(result.near).toBeUndefined();
    expect(db.requests.some((request) => request.source === 'listings_by_state_order')).toBe(false);
  });
});

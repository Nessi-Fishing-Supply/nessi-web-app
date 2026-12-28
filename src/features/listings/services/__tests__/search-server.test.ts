import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { SuggestedTerm } from '../search-correction';
import { searchListingsServer } from '../search-server';

vi.mock('@/features/listings/services/listing-seller', () => ({
  LISTING_CARD_SELECT: '*',
  attachSellers: (rows: unknown[] | null) => rows ?? [],
}));

/**
 * A stand-in for the Supabase client that answers the way the database would for a tiny catalog.
 * The matching itself (prefix search, edit distance, which words exist) is Postgres' job and is
 * verified against the real database in `route.db.test.ts`; this pins down what the service does
 * with the answers: when it asks for a correction, what it searches next, and what it returns.
 */
type Call = { method: string; args: unknown[] };
type Request = { source: string; args: unknown[]; calls: Call[] };

interface Catalog {
  /** Listing ids per full-text query string, e.g. `'reels:*'`. */
  fullText: Record<string, string[]>;
  /** How many listings the substring fallback finds, per `or(...)` filter. Default 0. */
  substring?: Record<string, number>;
  /** What `suggest_search_terms` returns per typed query. */
  suggestions?: Record<string, SuggestedTerm[] | Error>;
}

function fakeSupabase(catalog: Catalog) {
  const requests: Request[] = [];

  const chain = (request: Request, settle: () => unknown) => {
    const proxy: any = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            return (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
              Promise.resolve().then(settle).then(resolve, reject);
          }
          return (...args: unknown[]) => {
            request.calls.push({ method: String(prop), args });
            return proxy;
          };
        },
      },
    );
    return proxy;
  };

  const arg = (request: Request, method: string) =>
    request.calls.find((call) => call.method === method)?.args;

  const supabase = {
    rpc(name: string, args: Record<string, string>) {
      const request: Request = { source: name, args: [args], calls: [] };
      requests.push(request);

      if (name === 'suggest_search_terms') {
        return chain(request, () => {
          const answer = catalog.suggestions?.[args.q];
          if (answer instanceof Error) return { data: null, error: { code: '57014' } };
          return { data: answer ?? [], error: null };
        });
      }

      return chain(request, () => {
        const ids = catalog.fullText[args.search_query] ?? [];
        const [from, to] = (arg(request, 'range') ?? [0, ids.length - 1]) as [number, number];
        return {
          data: ids.slice(from, to + 1).map((id) => ({ id })),
          count: ids.length,
          error: null,
        };
      });
    },
    from(table: string) {
      const request: Request = { source: table, args: [], calls: [] };
      requests.push(request);
      return chain(request, () => {
        const ids = arg(request, 'in')?.[0] === 'id' ? (arg(request, 'in')![1] as string[]) : null;
        if (ids) return { data: ids.map((id) => ({ id, title: `Listing ${id}` })), error: null };
        const filter = String(arg(request, 'or')?.[0] ?? '');
        const count = catalog.substring?.[filter] ?? 0;
        return {
          data: Array.from({ length: count }, (_, i) => ({ id: `s${i}`, title: `Substring ${i}` })),
          count,
          error: null,
        };
      });
    },
  };

  return {
    supabase: supabase as never,
    requests,
    fullTextQueries: () =>
      requests
        .filter((request) => request.source === 'search_listings')
        .map((request) => (request.args[0] as { search_query: string }).search_query),
    correctionLookups: () =>
      requests
        .filter((request) => request.source === 'suggest_search_terms')
        .map((request) => (request.args[0] as { q: string }).q),
  };
}

const reell: SuggestedTerm[] = [
  { ordinal: 1, word: 'reell', suggestion: 'reels', distance: 1, category: 'reels' },
];

function search(db: ReturnType<typeof fakeSupabase>, query: string) {
  return searchListingsServer(db.supabase, new URLSearchParams(query));
}

describe('searchListingsServer: misspellings', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('leaves a search that finds something exactly as it was: no correction is looked up', async () => {
    const db = fakeSupabase({ fullText: { 'reels:*': ['a', 'b'] }, suggestions: { reels: reell } });
    const page = await search(db, 'q=reels');

    expect(page.total).toBe(2);
    expect(page.listings.map((l) => l.id)).toEqual(['a', 'b']);
    expect(page.correction).toBeUndefined();
    expect(db.correctionLookups()).toEqual([]);
  });

  it('lets the substring fallback win too: a fragment that matches is not "corrected"', async () => {
    const db = fakeSupabase({
      fullText: {},
      substring: { 'title.ilike.%ttenkil%,brand.ilike.%ttenkil%': 1 },
    });
    const page = await search(db, 'q=ttenkil');

    expect(page.total).toBe(1);
    expect(page.correction).toBeUndefined();
    expect(db.correctionLookups()).toEqual([]);
  });

  it('returns the corrected query’s results and says what it searched for', async () => {
    const db = fakeSupabase({
      fullText: { 'reels:*': ['a', 'b', 'c'] },
      suggestions: { reell: reell },
    });
    const page = await search(db, 'q=reell');

    expect(db.correctionLookups()).toEqual(['reell']);
    expect(db.fullTextQueries()).toEqual(['reell:*', 'reels:*']);
    expect(page.listings.map((l) => l.id)).toEqual(['a', 'b', 'c']);
    expect(page.total).toBe(3);
    expect(page.correction).toEqual({ query: 'reels', original: 'reell', category: 'reels' });
  });

  it('does not correct when the URL says exact=true', async () => {
    const db = fakeSupabase({ fullText: { 'reels:*': ['a'] }, suggestions: { reell: reell } });
    const page = await search(db, 'q=reell&exact=true');

    expect(db.correctionLookups()).toEqual([]);
    expect(db.fullTextQueries()).toEqual(['reell:*']);
    expect(page).toEqual({ listings: [], total: 0, page: 1, limit: 24 });
  });

  it('corrects each misspelled word of a longer query and searches for all of them', async () => {
    const db = fakeSupabase({
      fullText: { 'shimano:* & stradic:*': ['s1'] },
      suggestions: {
        'shimnao stardic': [
          { ordinal: 1, word: 'shimnao', suggestion: 'shimano', distance: 1, category: null },
          { ordinal: 2, word: 'stardic', suggestion: 'stradic', distance: 1, category: null },
        ],
      },
    });
    const page = await search(db, 'q=shimnao+stardic');

    expect(page.correction).toEqual({ query: 'shimano stradic', original: 'shimnao stardic' });
    expect(page.listings.map((l) => l.id)).toEqual(['s1']);
  });

  it('stays the empty result when the database has nothing near (a short word, gibberish)', async () => {
    const db = fakeSupabase({
      fullText: {},
      suggestions: {
        rel: [{ ordinal: 1, word: 'rel', suggestion: 'rel', distance: 0, category: null }],
      },
    });
    const page = await search(db, 'q=rel');

    expect(db.correctionLookups()).toEqual(['rel']);
    expect(db.fullTextQueries()).toEqual(['rel:*']);
    expect(page).toEqual({ listings: [], total: 0, page: 1, limit: 24 });
  });

  it('never announces a correction that finds nothing', async () => {
    // "reels" exists, but not under the filters in force: the second search comes back empty.
    const db = fakeSupabase({ fullText: {}, suggestions: { reell: reell } });
    const page = await search(db, 'q=reell&category=rods');

    expect(db.fullTextQueries()).toEqual(['reell:*', 'reels:*']);
    expect(page.correction).toBeUndefined();
    expect(page).toEqual({ listings: [], total: 0, page: 1, limit: 24 });
  });

  it('runs the corrected search with the same filters, sort and page', async () => {
    const ids = Array.from({ length: 30 }, (_, i) => `r${i}`);
    const db = fakeSupabase({ fullText: { 'reels:*': ids }, suggestions: { reell: reell } });
    const page = await search(
      db,
      'q=reell&category=reels,rods&condition=good&price_max=5000&sort=price_asc&page=2&limit=12',
    );

    const corrected = db.requests.filter((request) => request.source === 'search_listings')[1];
    const called = (method: string) =>
      corrected.calls.filter((call) => call.method === method).map((call) => call.args);
    expect(called('in')).toContainEqual(['category', ['reels', 'rods']]);
    expect(called('in')).toContainEqual(['condition', ['good']]);
    expect(called('lte')).toContainEqual(['price_cents', 5000]);
    expect(called('order')).toContainEqual(['price_cents', { ascending: true }]);
    expect(called('range')).toEqual([[12, 23]]);

    expect(page.listings.map((l) => l.id)).toEqual(ids.slice(12, 24));
    expect(page.total).toBe(30);
    expect(page.page).toBe(2);
    expect(page.limit).toBe(12);
    expect(page.correction?.query).toBe('reels');
  });

  it('answers with the empty result, not an error, when the correction lookup fails', async () => {
    const db = fakeSupabase({ fullText: {}, suggestions: { reell: new Error('timeout') } });
    const page = await search(db, 'q=reell');

    expect(page).toEqual({ listings: [], total: 0, page: 1, limit: 24 });
  });

  it('does not look anything up when there is no query', async () => {
    const db = fakeSupabase({ fullText: {} });
    await search(db, 'category=reels');
    expect(db.correctionLookups()).toEqual([]);
  });
});

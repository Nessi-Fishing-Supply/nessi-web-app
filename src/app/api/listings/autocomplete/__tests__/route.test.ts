// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * The route asks three things: popular terms (`search_suggestions`), listing titles (`listings`)
 * and, only when all of that and the category names come back empty, what a misspelling was
 * most likely meant to be (`suggest_search_terms`). The stand-in answers each by table.
 */
const db = vi.hoisted(() => ({
  popular: [] as string[],
  titles: {} as Record<string, string[]>,
  suggested: [] as Record<string, unknown>[],
  rpc: vi.fn(),
}));

vi.mock('@/libs/supabase/server', () => ({
  createClient: async () => ({
    from(table: string) {
      let pattern = '';
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        is: () => chain,
        order: () => chain,
        ilike: (_column: string, value: string) => {
          pattern = value;
          return chain;
        },
        limit: async () =>
          table === 'search_suggestions'
            ? { data: db.popular.map((term) => ({ term })) }
            : { data: (db.titles[pattern] ?? []).map((title) => ({ title })) },
      };
      return chain;
    },
    rpc: db.rpc,
  }),
}));

async function suggest(q: string) {
  const { GET } = await import('../route');
  const res = await GET(new Request(`http://localhost/api/listings/autocomplete?q=${q}`));
  expect(res.status).toBe(200);
  return (await res.json()) as { term: string; type: string }[];
}

describe('GET /api/listings/autocomplete', () => {
  beforeEach(() => {
    db.popular = [];
    db.titles = {};
    db.suggested = [];
    db.rpc.mockReset();
    db.rpc.mockImplementation(async () => ({ data: db.suggested, error: null }));
  });

  it('does not look for a correction when the typed text already matches something', async () => {
    db.titles = { '%shim%': ['Shimano Curado DC 150'] };
    expect(await suggest('shim')).toEqual([{ term: 'Shimano Curado DC 150', type: 'listing' }]);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it('does not look for a correction when a category name matches', async () => {
    expect(await suggest('ree')).toEqual([{ term: 'Reels', type: 'category' }]);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it('suggests what a misspelling was meant to be, and the listings that go with it', async () => {
    db.suggested = [
      { ordinal: 1, word: 'shimanno', suggestion: 'shimano', distance: 1, category: null },
    ];
    db.titles = { '%shimano%': ['Shimano Curado DC 150', 'Shimano Stradic CI4+ 2500'] };

    expect(await suggest('shimanno')).toEqual([
      { term: 'shimano', type: 'suggestion' },
      { term: 'Shimano Curado DC 150', type: 'listing' },
      { term: 'Shimano Stradic CI4+ 2500', type: 'listing' },
    ]);
    expect(db.rpc).toHaveBeenCalledWith('suggest_search_terms', { q: 'shimanno' });
  });

  it('suggests the category itself when the misspelling is a category name', async () => {
    db.suggested = [
      { ordinal: 1, word: 'reell', suggestion: 'reels', distance: 1, category: 'reels' },
    ];
    expect(await suggest('reell')).toEqual([{ term: 'Reels', type: 'category' }]);
  });

  it('returns nothing when there is nothing near either', async () => {
    db.suggested = [
      { ordinal: 1, word: 'xyzzy', suggestion: 'xyzzy', distance: 0, category: null },
    ];
    expect(await suggest('xyzzy')).toEqual([]);
  });

  it('returns nothing, not an error, when the correction lookup fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.rpc.mockImplementation(async () => ({ data: null, error: { code: '57014' } }));
    expect(await suggest('shimanno')).toEqual([]);
  });
});

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  composeCorrection,
  suggestSearchCorrection,
  type SuggestedTerm,
} from '../search-correction';

function term(
  ordinal: number,
  word: string,
  suggestion: string,
  distance: number,
  category: string | null = null,
): SuggestedTerm {
  return { ordinal, word, suggestion, distance, category };
}

describe('composeCorrection', () => {
  it('returns the corrected word and what was typed', () => {
    expect(composeCorrection('shimanno', [term(1, 'shimanno', 'shimano', 1)])).toEqual({
      query: 'shimano',
      original: 'shimanno',
    });
  });

  it('is null when no word changed', () => {
    expect(composeCorrection('reels', [term(1, 'reels', 'reels', 0)])).toBeNull();
    expect(
      composeCorrection('penn battle', [
        term(1, 'penn', 'penn', 0),
        term(2, 'battle', 'battle', 0),
      ]),
    ).toBeNull();
  });

  it('is null when the database returns no rows (an empty or over-long query)', () => {
    expect(composeCorrection('reell', [])).toBeNull();
  });

  it('keeps the words that needed nothing and corrects the rest, in the order typed', () => {
    const rows = [term(2, 'criox', 'croix', 1), term(1, 'st', 'st', 0)];
    expect(composeCorrection('st criox', rows)).toEqual({
      query: 'st croix',
      original: 'st criox',
    });
  });

  it('corrects every misspelled word of a longer query', () => {
    const rows = [term(1, 'shimnao', 'shimano', 1), term(2, 'stardic', 'stradic', 1)];
    expect(composeCorrection('shimnao stardic', rows)?.query).toBe('shimano stradic');
  });

  it('joins two words the database joined into one', () => {
    const rows = [term(1, 'bait caster', 'baitcaster', 1)];
    expect(composeCorrection('bait caster', rows)).toEqual({
      query: 'baitcaster',
      original: 'bait caster',
    });
  });

  it('names the category when the whole corrected query is a category name', () => {
    expect(composeCorrection('reell', [term(1, 'reell', 'reels', 1, 'reels')])).toEqual({
      query: 'reels',
      original: 'reell',
      category: 'reels',
    });
  });

  it('does not name a category for a longer query that merely contains one', () => {
    const rows = [term(1, 'shimanno', 'shimano', 1), term(2, 'reell', 'reels', 1, 'reels')];
    const correction = composeCorrection('shimanno reell', rows);
    expect(correction?.query).toBe('shimano reels');
    expect(correction?.category).toBeUndefined();
  });

  it('ignores a category the app does not know', () => {
    const correction = composeCorrection('boatz', [term(1, 'boatz', 'boats', 1, 'boats')]);
    expect(correction).toEqual({ query: 'boats', original: 'boatz' });
  });

  it('shows what was typed without the surrounding spaces', () => {
    expect(composeCorrection('  reell ', [term(1, 'reell', 'reels', 1)])?.original).toBe('reell');
  });

  it('is null when the correction only differs from what was typed by letter case', () => {
    expect(composeCorrection('Tackle Box', [term(1, 'tackle box', 'tackle box', 1)])).toBeNull();
  });
});

describe('suggestSearchCorrection', () => {
  afterEach(() => vi.restoreAllMocks());

  function client(result: { data: SuggestedTerm[] | null; error: { code?: string } | null }) {
    const rpc = vi.fn().mockResolvedValue(result);
    return { supabase: { rpc } as never, rpc };
  }

  it('asks the database once, with the query as typed', async () => {
    const { supabase, rpc } = client({
      data: [term(1, 'reell', 'reels', 1, 'reels')],
      error: null,
    });
    const correction = await suggestSearchCorrection(supabase, 'reell');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('suggest_search_terms', { q: 'reell' });
    expect(correction).toEqual({ query: 'reels', original: 'reell', category: 'reels' });
  });

  it('is null, and quiet, when the database does not have the function yet', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { supabase } = client({ data: null, error: { code: 'PGRST202' } });
    expect(await suggestSearchCorrection(supabase, 'reell')).toBeNull();
    expect(logged).not.toHaveBeenCalled();
  });

  it('is null when the lookup fails, and says so in the log', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { supabase } = client({ data: null, error: { code: '57014' } });
    expect(await suggestSearchCorrection(supabase, 'reell')).toBeNull();
    expect(logged).toHaveBeenCalled();
  });

  it('is null when the request itself throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const supabase = { rpc: vi.fn().mockRejectedValue(new Error('network')) } as never;
    expect(await suggestSearchCorrection(supabase, 'reell')).toBeNull();
  });
});

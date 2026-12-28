import { describe, it, expect } from 'vitest';
import { getFacetCountsServer } from '../facet-counts-server';

type Row = { brand: string | null; attributes: Record<string, unknown> };

/** Answers every read with `rows`, and records what each query was asked. */
function fakeSupabase(rows: Row[], fullText: Row[] | null = null) {
  const requests: { source: string; calls: [string, ...unknown[]][] }[] = [];
  const chain = (source: string, answer: Row[]) => {
    const request = { source, calls: [] as [string, ...unknown[]][] };
    requests.push(request);
    const proxy: any = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            return (resolve: (value: unknown) => unknown) => resolve({ data: answer, error: null });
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
  return {
    supabase: {
      from: (table: string) => chain(table, rows),
      rpc: (name: string) => chain(name, fullText ?? rows),
    } as never,
    requests,
  };
}

const reel = (brand: string | null, attributes: Record<string, unknown>): Row => ({
  brand,
  attributes,
});

const REELS: Row[] = [
  reel('Shimano', { reel_type: 'Spinning', gear_ratio: '6.0:1', size: '2500' }),
  reel('Shimano', { reel_type: 'Baitcasting', gear_ratio: '7.4:1', size: '150' }),
  reel('shimano', { reel_type: 'Spinning', gear_ratio: '5.2:1', size: '2500' }),
  reel('Penn', { reel_type: 'Spinning', gear_ratio: '6.2:1', size: '3000', max_drag_lb: 15 }),
  reel('Orvis', { reel_type: 'Fly', size: '5/6 wt' }),
  reel(null, { reel_type: 'Retired option' }),
];

const count = (rows: Row[], query: string) =>
  getFacetCountsServer(fakeSupabase(rows).supabase, new URLSearchParams(query));

describe('getFacetCountsServer', () => {
  it('counts every facet of the category, keyed by the URL value of each choice', async () => {
    const { category, counts, capped } = await count(REELS, 'category=reels');
    expect(category).toBe('reels');
    expect(capped).toBe(false);
    expect(counts.reel_type).toEqual({ spinning: 3, baitcasting: 1, fly: 1 });
    expect(counts.gear_ratio).toEqual({ 'under-6': 1, '6-7': 2, '7-8': 1 });
    expect(counts.max_drag_lb).toEqual({ '10-20': 1 });
    expect(counts.size).toEqual({ '2500': 2, '150': 1, '3000': 1, '5/6 wt': 1 });
    // A facet nothing has a value for is absent, so its group is not shown.
    expect(counts.hand).toBeUndefined();
  });

  it('counts a brand once however sellers capitalized it, under its commonest spelling', async () => {
    const { counts } = await count(REELS, 'category=reels');
    expect(counts.brand).toEqual({ Shimano: 3, Penn: 1, Orvis: 1 });
  });

  it('counts each facet with the other filters on and its own ignored', async () => {
    const { counts } = await count(REELS, 'category=reels&reel_type=spinning&brand=Shimano');
    // Type ignores the Type choice and keeps Brand: Shimano's two spinning reels and its baitcaster.
    expect(counts.reel_type).toEqual({ spinning: 2, baitcasting: 1 });
    // Brand ignores the Brand choice and keeps Type: every spinning reel's brand.
    expect(counts.brand).toEqual({ Shimano: 2, Penn: 1 });
    // Every other facet has both applied.
    expect(counts.size).toEqual({ '2500': 2 });
    expect(counts.gear_ratio).toEqual({ 'under-6': 1, '6-7': 1 });
  });

  it('counts only Brand when no single category is in view', async () => {
    const { category, counts } = await count(REELS, 'category=reels,rods&reel_type=spinning');
    expect(category).toBeNull();
    expect(Object.keys(counts)).toEqual(['brand']);
    expect(counts.brand.Shimano).toBe(3);
  });

  it('reads with the page’s shared filters and none of the attribute filters', async () => {
    const db = fakeSupabase(REELS);
    await getFacetCountsServer(
      db.supabase,
      new URLSearchParams(
        'category=reels&condition=good,fair&price_min=1000&price_max=9000&location_state=TN&free_shipping=true&reel_type=fly',
      ),
    );
    const [request] = db.requests;
    expect(request.source).toBe('listings');
    expect(request.calls).toEqual(
      expect.arrayContaining([
        ['select', 'brand, attributes'],
        ['is', 'deleted_at', null],
        ['eq', 'status', 'active'],
        ['in', 'category', ['reels']],
        ['in', 'condition', ['good', 'fair']],
        ['gte', 'price_cents', 1000],
        ['lte', 'price_cents', 9000],
        ['eq', 'location_state', 'TN'],
        ['eq', 'shipping_paid_by', 'seller'],
      ]),
    );
    expect(JSON.stringify(request.calls)).not.toContain('reel_type');
  });

  it('counts a keyword search over what the keyword matches', async () => {
    const db = fakeSupabase(REELS, REELS.slice(0, 2));
    const { counts } = await getFacetCountsServer(
      db.supabase,
      new URLSearchParams('q=shimano&category=reels'),
    );
    expect(db.requests[0].source).toBe('search_listings');
    expect(counts.reel_type).toEqual({ spinning: 1, baitcasting: 1 });
  });

  it('gives no counts for a keyword that matches nothing', async () => {
    const db = fakeSupabase([], []);
    const { counts } = await getFacetCountsServer(
      db.supabase,
      new URLSearchParams('q=zzzz&category=reels'),
    );
    expect(counts).toEqual({});
  });
});

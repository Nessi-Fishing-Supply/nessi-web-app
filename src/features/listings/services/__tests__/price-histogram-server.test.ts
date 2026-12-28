import { describe, it, expect } from 'vitest';
import { getPriceHistogramServer } from '../price-histogram-server';
import { PRICE_BUCKET_COUNT, PRICE_STOPS } from '../../utils/price-scale';

type Call = [method: string, ...args: unknown[]];

/**
 * A stand-in for the Supabase client: every builder method records its call and returns the same
 * builder; awaiting `.range(...)` resolves with the rows queued for that source.
 */
function fakeSupabase(rows: { table?: number[][]; rpc?: number[][] }) {
  const queries: { source: 'table' | 'rpc'; calls: Call[] }[] = [];
  const queues = { table: [...(rows.table ?? [])], rpc: [...(rows.rpc ?? [])] };

  const builder = (source: 'table' | 'rpc') => {
    const query = { source, calls: [] as Call[] };
    queries.push(query);
    const api: Record<string, (...args: unknown[]) => unknown> = {};
    for (const method of ['select', 'is', 'eq', 'in', 'or', 'order', 'gte', 'lte']) {
      api[method] = (...args: unknown[]) => {
        query.calls.push([method, ...args]);
        return api;
      };
    }
    api.range = (...args: unknown[]) => {
      query.calls.push(['range', ...args]);
      const prices = queues[source].shift() ?? [];
      return Promise.resolve({ data: prices.map((price_cents) => ({ price_cents })), error: null });
    };
    return api;
  };

  const client = {
    from: () => builder('table'),
    rpc: () => builder('rpc'),
  };
  return { client: client as never, queries };
}

const bucketOf = (dollars: number) => PRICE_STOPS.indexOf(dollars as (typeof PRICE_STOPS)[number]);

describe('getPriceHistogramServer', () => {
  it('counts listings into the slider’s price bands and returns counts only', async () => {
    const { client } = fakeSupabase({ table: [[0, 499, 500, 12_000, 12_500, 999_900]] });
    const { buckets } = await getPriceHistogramServer(client, new URLSearchParams());

    expect(buckets).toHaveLength(PRICE_BUCKET_COUNT);
    expect(buckets[bucketOf(0)]).toBe(2);
    expect(buckets[bucketOf(5)]).toBe(1);
    expect(buckets[bucketOf(100)]).toBe(2);
    expect(buckets[PRICE_BUCKET_COUNT - 1]).toBe(1);
    expect(buckets.reduce((a, b) => a + b, 0)).toBe(6);
  });

  it('applies the other filters and never the price range itself', async () => {
    const { client, queries } = fakeSupabase({ table: [[1_000]] });
    await getPriceHistogramServer(
      client,
      new URLSearchParams(
        'category=rods,reels&condition=good&location_state=MN&free_shipping=true&price_min=5000&price_max=10000',
      ),
    );

    const calls = queries[0].calls;
    expect(calls).toContainEqual(['is', 'deleted_at', null]);
    expect(calls).toContainEqual(['eq', 'status', 'active']);
    expect(calls).toContainEqual(['in', 'category', ['rods', 'reels']]);
    expect(calls).toContainEqual(['in', 'condition', ['good']]);
    expect(calls).toContainEqual(['eq', 'location_state', 'MN']);
    expect(calls).toContainEqual(['eq', 'shipping_paid_by', 'seller']);
    expect(calls.some(([method]) => method === 'gte' || method === 'lte')).toBe(false);
    // Only the price column is read.
    expect(calls).toContainEqual(['select', 'price_cents']);
  });

  it('matches a keyword the way the search does: full text first', async () => {
    const { client, queries } = fakeSupabase({ rpc: [[2_000, 3_000]] });
    const { buckets } = await getPriceHistogramServer(client, new URLSearchParams('q=penn'));
    expect(queries.map((query) => query.source)).toEqual(['rpc']);
    expect(buckets.reduce((a, b) => a + b, 0)).toBe(2);
  });

  it('falls back to the substring match, then to the catalog, when the keyword finds nothing', async () => {
    const { client, queries } = fakeSupabase({ rpc: [[]], table: [[], [4_000]] });
    const { buckets } = await getPriceHistogramServer(client, new URLSearchParams('q=reell'));

    expect(queries.map((query) => query.source)).toEqual(['rpc', 'table', 'table']);
    expect(queries[1].calls.some(([method]) => method === 'or')).toBe(true);
    expect(queries[2].calls.some(([method]) => method === 'or')).toBe(false);
    expect(buckets.reduce((a, b) => a + b, 0)).toBe(1);
  });

  it('reads on past a full page', async () => {
    const full = Array.from({ length: 1000 }, () => 1_000);
    const { client, queries } = fakeSupabase({ table: [full, [2_000]] });
    const { buckets } = await getPriceHistogramServer(client, new URLSearchParams());
    expect(queries).toHaveLength(2);
    expect(queries[1].calls).toContainEqual(['range', 1000, 1999]);
    expect(buckets.reduce((a, b) => a + b, 0)).toBe(1001);
  });
});

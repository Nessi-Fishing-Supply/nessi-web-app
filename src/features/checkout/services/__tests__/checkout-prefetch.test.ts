// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('server-only', () => ({}));
const db = vi.hoisted(() => ({
  rows: [] as unknown[] | null,
  error: null as { message: string } | null,
  filters: [] as unknown[][],
}));
vi.mock('@/libs/supabase/server', () => ({
  createClient: async () => ({
    from: () => {
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: (...args: unknown[]) => {
          db.filters.push(args);
          return chain;
        },
        order: async () => ({ data: db.rows, error: db.error }),
      };
      return chain;
    },
  }),
}));

import { readCurrentCheckoutForPrefetch } from '../checkout-prefetch';

const NOW = new Date('2026-12-03T12:00:00Z');
const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'c1',
  buyer_id: 'b1',
  buyer_email: 'b@x.test',
  status: 'open',
  address_id: null,
  shipping_address: null,
  fulfillment_method: 'shipping',
  lines: [],
  subtotal_cents: 0,
  shipping_cents: 0,
  total_cents: 0,
  payment_intent_id: 'pi_secret',
  expires_at: '2026-12-03T12:05:00Z',
  created_at: '2026-12-03T11:55:00Z',
  refunded_lines: [],
  ...overrides,
});

beforeEach(() => {
  db.rows = [];
  db.error = null;
  db.filters = [];
});

describe('readCurrentCheckoutForPrefetch', () => {
  it('reads only the buyer’s own open checkouts', async () => {
    await readCurrentCheckoutForPrefetch('b1', NOW);
    expect(db.filters).toEqual([
      ['buyer_id', 'b1'],
      ['status', 'open'],
    ]);
  });

  it('answers null when there is no checkout in progress', async () => {
    await expect(readCurrentCheckoutForPrefetch('b1', NOW)).resolves.toBeNull();
  });

  it('returns the latest one still inside its hold, without its payment intent', async () => {
    db.rows = [row({ id: 'old' }), row({ id: 'c2' })];
    const summary = await readCurrentCheckoutForPrefetch('b1', NOW);
    expect(summary?.id).toBe('c2');
    expect(JSON.stringify(summary)).not.toContain('pi_secret');
  });

  it('leaves a lapsed checkout to the API, which settles it', async () => {
    db.rows = [row({ expires_at: '2026-12-03T11:59:00Z' })];
    await expect(readCurrentCheckoutForPrefetch('b1', NOW)).resolves.toBeUndefined();
  });

  it('leaves a failed read to the API', async () => {
    db.error = { message: 'down' };
    await expect(readCurrentCheckoutForPrefetch('b1', NOW)).resolves.toBeUndefined();
  });
});

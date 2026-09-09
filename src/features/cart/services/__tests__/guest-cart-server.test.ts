import { describe, it, expect, vi, beforeEach } from 'vitest';

const supabase = vi.hoisted(() => ({
  rows: [] as unknown[],
  error: null as { message: string } | null,
  calls: [] as { table: string; filters: Record<string, unknown> }[],
}));

vi.mock('@/libs/supabase/server', () => ({
  createClient: async () => ({
    from(table: string) {
      const filters: Record<string, unknown> = {};
      supabase.calls.push({ table, filters });
      const chain: Record<string, unknown> = {};
      const step = (name: string) => (a?: unknown, b?: unknown) => {
        filters[name] = b === undefined ? a : [a, b];
        return chain;
      };
      Object.assign(chain, {
        select: step('select'),
        in: step('in'),
        eq: step('eq'),
        is: step('is'),
        then: (resolve: (v: unknown) => void) =>
          resolve(
            table === 'listings'
              ? { data: supabase.rows, error: supabase.error }
              : { data: [], error: null },
          ),
      });
      return chain;
    },
  }),
}));

import { getGuestCartServer } from '../cart-server';

function listing(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    title: 'Shimano Stradic',
    price_cents: 14000,
    cover_photo_url: null,
    status: 'active',
    seller_id: '11111111-1111-4111-8111-111111111111',
    member_id: null,
    shop_id: null,
    condition: 'good',
    listing_photos: [],
    ...overrides,
  };
}

const ID_A = 'a1111111-1111-4111-8111-111111111111';
const ID_B = 'b2222222-2222-4222-8222-222222222222';

describe('getGuestCartServer', () => {
  beforeEach(() => {
    supabase.rows = [];
    supabase.error = null;
    supabase.calls = [];
  });

  it('never queries for ids that are not UUIDs', async () => {
    // These come out of the visitor's own localStorage, so they are untrusted input.
    await getGuestCartServer(['../../etc/passwd', "'; drop table listings; --", '']);
    expect(supabase.calls).toEqual([]);
  });

  it('caps the number of ids it will look up', async () => {
    const many = Array.from(
      { length: 60 },
      (_, i) => `a${String(i).padStart(7, '0')}-1111-4111-8111-111111111111`,
    );
    await getGuestCartServer(many);
    expect((supabase.calls[0].filters.in as [string, string[]])[1]).toHaveLength(25);
  });

  it('asks only for active listings', async () => {
    await getGuestCartServer([ID_A]);
    expect(supabase.calls[0].filters.eq).toEqual(['status', 'active']);
    expect(supabase.calls[0].filters.is).toEqual(['deleted_at', null]);
  });

  it('returns rows in the order the shopper added them, not the order the database gave', async () => {
    // Postgres has no ordering obligation on an `in` filter; the cart's order is the shopper's.
    supabase.rows = [listing(ID_B), listing(ID_A)];
    const result = await getGuestCartServer([ID_A, ID_B]);
    expect(result.map((r) => r.listing_id)).toEqual([ID_A, ID_B]);
  });

  it('carries the listing id as the row id, so removing works without a cart_items row', async () => {
    supabase.rows = [listing(ID_A)];
    const [row] = await getGuestCartServer([ID_A]);
    expect(row.id).toBe(ID_A);
    expect(row.listing_id).toBe(ID_A);
    expect(row.listing.title).toBe('Shimano Stradic');
  });

  it('drops a duplicate id rather than showing the same item twice', async () => {
    supabase.rows = [listing(ID_A)];
    await getGuestCartServer([ID_A, ID_A, ID_A]);
    expect((supabase.calls[0].filters.in as [string, string[]])[1]).toEqual([ID_A]);
  });
});

// @vitest-environment node
/**
 * The API refuses what the wizards refuse: an edit that breaks a live listing (`PUT`), and
 * publishing a draft that is not complete (`PATCH .../status`), with the wizards' own messages.
 * Runs the route handlers against the local database signed in as Sam. Restores the one seeded
 * listing it touches and deletes the draft it creates.
 *
 *   pnpm vitest run 'src/app/api/listings/[id]/__tests__/listing-validity.db.test.ts'
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SEED, adminClient, localDb, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

// Sam's buyer-paid flies: two photos, $5 shipping.
const LISTING = 'b0000030-0000-4000-8000-000000000030';

const put = async (id: string, body: unknown) => {
  const { PUT } = await import('../route');
  return PUT(
    new Request(`http://localhost/api/listings/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );
};

const publish = async (id: string) => {
  const { PATCH } = await import('../status/route');
  return PATCH(
    new Request(`http://localhost/api/listings/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'active' }),
    }),
    { params: Promise.resolve({ id }) },
  );
};

describe.skipIf(!reachable)('a live listing stays valid through the API', () => {
  let admin: SupabaseClient;
  let original: { weight_oz: number | null; price_cents: number };
  let draftId = '';

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
    admin = adminClient();
    const { data } = await admin
      .from('listings')
      .select('weight_oz, price_cents')
      .eq('id', LISTING)
      .single();
    original = data as typeof original;
    // Give it a weight, so clearing it is a change this edit makes.
    await admin.from('listings').update({ weight_oz: 12 }).eq('id', LISTING);
    session.client = (await signInAs(SEED.sam.email)).client;
  });

  afterAll(async () => {
    await admin.from('listings').update(original).eq('id', LISTING);
    if (draftId) await admin.from('listings').delete().eq('id', draftId);
  });

  it('refuses clearing the package weight of a buyer-paid listing', async () => {
    const res = await put(LISTING, { weight_oz: 0 });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe('Add the package weight');
    const { data } = await admin.from('listings').select('weight_oz').eq('id', LISTING).single();
    expect(data!.weight_oz).toBe(12);
  });

  it('refuses an empty price with the field’s words', async () => {
    const res = await put(LISTING, { price_cents: 0 });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe('Price is required');
  });

  it('still takes an ordinary price change', async () => {
    const res = await put(LISTING, { price_cents: original.price_cents + 100 });
    expect(res.status).toBe(200);
  });

  it('will not publish a draft the wizard would not publish', async () => {
    const { data, error } = await admin
      .from('listings')
      .insert({
        seller_id: SEED.sam.id,
        member_id: SEED.sam.id,
        title: 'Short',
        description: 'Too short',
        category: 'rods',
        condition: 'good',
        price_cents: 2000,
        status: 'draft',
        shipping_paid_by: 'buyer',
      })
      .select('id')
      .single();
    if (error) throw error;
    draftId = data.id;
    const res = await publish(draftId);
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe('Add at least 2 photos');
    const { data: row } = await admin.from('listings').select('status').eq('id', draftId).single();
    expect(row!.status).toBe('draft');
  });
});

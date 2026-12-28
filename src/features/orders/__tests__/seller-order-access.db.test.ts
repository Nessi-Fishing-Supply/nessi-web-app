// @vitest-environment node
/**
 * Who can read a sale, with its ship-to address (audit SS-B5), against the real local database:
 * the order's seller and buyer can; any other member gets "not found" from the single-order
 * route and never sees it in their own Sales list. The route handlers run with the Supabase
 * server client swapped for one signed in as that member, so row level security is real.
 * Read-only. Skips itself when `.env.local` does not point at a reachable local Supabase.
 *
 *   pnpm vitest run src/features/orders/__tests__/seller-order-access.db.test.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

function readLocalEnv(): { url: string; key: string } | null {
  try {
    const text = readFileSync(path.resolve(__dirname, '../../../../.env.local'), 'utf8');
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

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

// Seeded by the audit journey: Tom sold a reel to Dana, shipped to an address.
const TOM_SALE = '7e570002-0000-4000-8000-000000000003';

async function signInAs(email: string) {
  const client = createSupabaseClient(env!.url, env!.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password: 'password123' });
  if (error) throw error;
  session.client = client;
}

async function getOrder(id: string) {
  const { GET } = await import('@/app/api/orders/[id]/route');
  return GET(new Request(`http://localhost/api/orders/${id}`), {
    params: Promise.resolve({ id }),
  });
}

async function getSales() {
  const { GET } = await import('@/app/api/orders/seller/route');
  const res = await GET(new Request('http://localhost/api/orders/seller'));
  return (await res.json()) as { id: string }[];
}

describe.skipIf(!reachable)('reading a sale', () => {
  it('the seller reads it, ship-to address included', async () => {
    await signInAs('tom@nessi.test');
    const res = await getOrder(TOM_SALE);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.shipping_address).toMatchObject({ line1: expect.any(String) });
    expect(body.stripe_payment_intent_id).toBeUndefined();
    expect((await getSales()).map((o) => o.id)).toContain(TOM_SALE);
  });

  it('the buyer reads it too', async () => {
    await signInAs('dana@nessi.test');
    expect((await getOrder(TOM_SALE)).status).toBe(200);
  });

  it('any other member gets not found, and never sees it among their sales', async () => {
    await signInAs('sam@nessi.test');
    expect((await getOrder(TOM_SALE)).status).toBe(404);
    expect((await getSales()).map((o) => o.id)).not.toContain(TOM_SALE);
  });
});

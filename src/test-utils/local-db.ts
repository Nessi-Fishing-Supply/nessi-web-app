import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Shared plumbing for `*.db.test.ts` files: the local Supabase stack from `.env.local`, a
 * service-role client for setup and cleanup, and clients signed in as seeded members (every seeded
 * login is `<first>@nessi.test` / `password123`, see `supabase/seeds/audit-density.sql`).
 *
 * `localDb` is null when `.env.local` does not point at a local stack, so a test file can
 * `describe.skipIf(!(await localDbReachable()))`.
 */

export type LocalDb = { url: string; key: string; secret: string };

function readLocalEnv(): LocalDb | null {
  try {
    const text = readFileSync(path.resolve(__dirname, '../../.env.local'), 'utf8');
    const get = (name: string) => text.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim();
    const url = get('NEXT_PUBLIC_SUPABASE_URL');
    const key = get('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
    const secret = get('SUPABASE_SECRET_KEY');
    if (!url || !key || !secret || !/127\.0\.0\.1|localhost/.test(url)) return null;
    return { url, key, secret };
  } catch {
    return null;
  }
}

export const localDb = readLocalEnv();

export async function localDbReachable(): Promise<boolean> {
  if (!localDb) return false;
  try {
    const res = await fetch(`${localDb.url}/rest/v1/`, { headers: { apikey: localDb.key } });
    return res.ok;
  } catch {
    return false;
  }
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export function adminClient(): SupabaseClient {
  return createClient(localDb!.url, localDb!.secret, noSession);
}

export async function signInAs(email: string): Promise<{ client: SupabaseClient; id: string }> {
  const client = createClient(localDb!.url, localDb!.key, noSession);
  const { data, error } = await client.auth.signInWithPassword({ email, password: 'password123' });
  if (error) throw error;
  return { client, id: data.user.id };
}

/** Seeded members and shops the security tests act as. */
export const SEED = {
  dana: { email: 'dana@nessi.test', id: '11111111-1111-1111-1111-111111111111' },
  tom: { email: 'tom@nessi.test', id: '55550003-0000-4000-8000-000000000003' },
  sam: { email: 'sam@nessi.test', id: '55550008-0000-4000-8000-000000000008' },
  hank: { email: 'hank@nessi.test', id: '55550001-0000-4000-8000-000000000001' },
  earl: { email: 'earl@nessi.test', id: '55550005-0000-4000-8000-000000000005' },
  priya: { email: 'priya@nessi.test', id: '55550004-0000-4000-8000-000000000004' },
  /** Ozark Bait & Barrel: Hank owns it, Earl is a Manager, Sam a Contributor. */
  ozark: '66660001-0000-4000-8000-000000000001',
} as const;

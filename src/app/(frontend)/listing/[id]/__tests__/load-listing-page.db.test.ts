// @vitest-environment node
/**
 * Who a shop listing answers to, for a block, against the real local database. A shop's listing
 * may have been listed by a staff member, but the person behind the shop is its owner: a block
 * between a buyer and the owner hides the shop's listings from a buyer the owner blocked, and
 * closes offers and messages when the buyer blocked the owner — whoever typed the listing in.
 *
 * The listing row is the seeded Ozark Bait & Barrel listing, read as if Earl (a staff member)
 * had listed it; the shop, its owner and the block rows are real. Leaves no block behind.
 *
 *   pnpm vitest run "src/app/(frontend)/listing/[id]/__tests__/load-listing-page.db.test.ts"
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { localDb, localDbReachable, signInAs as signIn } from '@/test-utils/local-db';

const reachable = await localDbReachable();

const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

// Seeded (audit-density.sql): Hank owns Ozark Bait & Barrel, Earl is on its staff, Dev buys.
const HANK = '55550001-0000-4000-8000-000000000001';
const EARL = '55550005-0000-4000-8000-000000000005';
const DEV = '55550007-0000-4000-8000-000000000007';
const OZARK = '66660001-0000-4000-8000-000000000001';
const OZARK_LISTING = 'b0000019-0000-4000-8000-000000000019';

vi.mock('@/features/listings/services/listing-server', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/features/listings/services/listing-server')>();
  return {
    ...real,
    // The real row, attributed to the staff member who (in this scenario) listed it.
    getListingWithSellerServer: async (id: string) => {
      const listing = await real.getListingWithSellerServer(id);
      return listing ? { ...listing, seller_id: EARL } : listing;
    },
  };
});

const clients: Record<string, SupabaseClient> = {};
async function signInAs(email: string) {
  if (!clients[email]) clients[email] = (await signIn(email)).client;
  session.client = clients[email];
  return clients[email];
}

async function block(blockerEmail: string, blocker: string, blocked: string, on: boolean) {
  const client = await signInAs(blockerEmail);
  if (on) {
    await client
      .from('member_blocks')
      .upsert(
        { blocker_id: blocker, blocked_id: blocked },
        { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true },
      );
  } else {
    await client.from('member_blocks').delete().eq('blocker_id', blocker).eq('blocked_id', blocked);
  }
}

async function loadAs(email: string) {
  await signInAs(email);
  vi.resetModules();
  const { loadListingPage } = await import('../load-listing-page');
  return loadListingPage(OZARK_LISTING);
}

describe.skipIf(!reachable)('a shop listing answers to the shop owner for a block', () => {
  beforeAll(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
  });

  afterAll(async () => {
    await block('hank@nessi.test', HANK, DEV, false);
    await block('dev@nessi.test', DEV, HANK, false);
  });

  it('with no block, Dev sees the listing and may make an offer', async () => {
    await block('hank@nessi.test', HANK, DEV, false);
    await block('dev@nessi.test', DEV, HANK, false);
    const loaded = await loadAs('dev@nessi.test');
    expect(loaded?.listing.shop_id).toBe(OZARK);
    expect(loaded?.offersUnavailable).toBe(false);
  });

  it('when the owner blocked Dev, the listing does not exist for Dev, though staff listed it', async () => {
    await block('hank@nessi.test', HANK, DEV, true);
    expect(await loadAs('dev@nessi.test')).toBeNull();
    await block('hank@nessi.test', HANK, DEV, false);
  });

  it('when Dev blocked the owner, the listing stays readable and offers are closed', async () => {
    await block('dev@nessi.test', DEV, HANK, true);
    const loaded = await loadAs('dev@nessi.test');
    expect(loaded).not.toBeNull();
    expect(loaded?.offersUnavailable).toBe(true);
    await block('dev@nessi.test', DEV, HANK, false);
  });
});

// @vitest-environment node
/**
 * Home never shows a signed-in member their own listings, or listings of a shop they work in, in
 * any strip or editorial block — and the filtering is per viewer: the next member to load Home
 * still sees those listings. Runs the Home data services against the local database with the
 * Supabase server client swapped for one signed in as each member, so row level security is real.
 * Read-only.
 *
 *   pnpm vitest run src/features/editorial/services/__tests__/home-viewer-exclusion.db.test.ts
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { SEED, adminClient, localDb, localDbReachable, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

vi.mock('server-only', () => ({}));
const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

type Row = { id: string; seller_id: string | null; shop_id: string | null };

/** Every listing a Home render would show, from every strip and editorial block. */
async function everythingOnHome(): Promise<Row[]> {
  const editorial = await import('../editorial');
  const [featured, justListed, rows, shop] = await Promise.all([
    editorial.getFeaturedListing(),
    editorial.getJustListed(12),
    editorial.getMerchandisedRows(),
    editorial.getHighlightShop(),
  ]);
  const listings: Row[] = [
    ...(featured ? [featured.listing as Row] : []),
    ...(justListed as Row[]),
    ...rows.flatMap((row) => row.items.map((item) => item.listing as Row)),
  ];
  // The highlighted shop stands for its listings: a member is not sold their own shop either.
  if (shop) listings.push({ id: `shop:${shop.slug}`, seller_id: null, shop_id: shop.slug });
  return listings;
}

describe.skipIf(!reachable)('Home leaves out the viewer’s own listings', () => {
  const clients: Record<string, SupabaseClient> = {};
  let ozarkSlug = '';

  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
    for (const who of [SEED.earl, SEED.hank, SEED.tom]) {
      clients[who.id] = (await signInAs(who.email)).client;
    }
    const { data } = await adminClient().from('shops').select('slug').eq('id', SEED.ozark).single();
    ozarkSlug = data!.slug as string;
  });

  const isOzark = (row: Row) => row.shop_id === SEED.ozark || row.shop_id === ozarkSlug;

  it('a Manager of Ozark sees none of Ozark’s listings, in any strip', async () => {
    session.client = clients[SEED.earl.id];
    const seen = await everythingOnHome();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter(isOzark)).toEqual([]);
    expect(seen.filter((row) => row.seller_id === SEED.earl.id)).toEqual([]);
  });

  it('its owner sees none of Ozark’s listings or his own', async () => {
    session.client = clients[SEED.hank.id];
    const seen = await everythingOnHome();
    expect(seen.filter(isOzark)).toEqual([]);
    expect(seen.filter((row) => row.seller_id === SEED.hank.id)).toEqual([]);
  });

  it('the next member to load Home still sees Ozark’s listings (nothing leaks between viewers)', async () => {
    session.client = clients[SEED.tom.id];
    const seen = await everythingOnHome();
    expect(seen.some(isOzark)).toBe(true);
    expect(seen.filter((row) => row.seller_id === SEED.tom.id)).toEqual([]);
  });

  it('the recent sales strip shows no sale of the viewer’s own', async () => {
    session.client = clients[SEED.hank.id];
    const { getRecentSales } = await import('../editorial');
    const sales = await getRecentSales(50);
    const { data: own } = await adminClient()
      .from('listings')
      .select('id')
      .or(`seller_id.eq.${SEED.hank.id},shop_id.eq.${SEED.ozark}`)
      .eq('status', 'sold');
    const ownIds = new Set((own ?? []).map((r) => r.id as string));
    expect(sales.filter((s) => ownIds.has(s.id))).toEqual([]);
  });
});

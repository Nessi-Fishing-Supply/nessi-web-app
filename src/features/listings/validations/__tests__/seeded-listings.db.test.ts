// @vitest-environment node
/**
 * Every live listing in the local database passes the same validation a person's listing must
 * pass to be published (`findListingProblem`, used by the create wizard and by
 * `PATCH /api/listings/[id]/status`). The database holds the seed files, so this is the guard that
 * keeps `supabase/seed.sql` and `supabase/seeds/*.sql` honest: on 2026-12-03, 58 of 96 seeded live
 * listings would have been refused by the app's own rules — most with fewer than two photos, some
 * with no package weight or without the attributes their category requires. A browse page full of
 * listings a seller could never have published is not a fair picture of the product.
 *
 * Scoped to the listings the seed files create — rows other agents or tests add at run time are
 * theirs to keep valid. Read-only.
 *
 *   pnpm vitest run src/features/listings/validations/__tests__/seeded-listings.db.test.ts
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { adminClient, localDbReachable, localDb } from '@/test-utils/local-db';
import { findListingProblem, listingRowToWizardData } from '../listing';

const reachable = await localDbReachable();

/** Every listing id the seed files insert: the uuids inside their `INSERT INTO public.listings`. */
function seededListingIds(): Set<string> {
  const root = path.resolve(__dirname, '../../../../../supabase');
  const files = [
    path.join(root, 'seed.sql'),
    ...readdirSync(path.join(root, 'seeds')).map((name) => path.join(root, 'seeds', name)),
  ];
  const ids = new Set<string>();
  for (const file of files) {
    const sql = readFileSync(file, 'utf8');
    for (const block of sql.split(/INSERT INTO public\.listings\b/).slice(1)) {
      const statement = block.split(/;\s*\n/)[0];
      for (const id of statement.match(/'[0-9a-f]{8}-0000-4000-8000-[0-9a-f]{12}'/g) ?? []) {
        ids.add(id.slice(1, -1));
      }
    }
  }
  return ids;
}

describe.skipIf(!reachable)('seeded live listings', () => {
  it('every active listing passes the shared listing validation', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = localDb!.url;
    process.env.SUPABASE_SECRET_KEY = localDb!.secret;
    const admin = adminClient();
    const { data, error } = await admin
      .from('listings')
      .select(
        'id, title, category, condition, description, price_cents, shipping_paid_by, weight_oz, shipping_price_cents, local_pickup, location_city, location_state, attributes, listing_photos(id)',
      )
      .eq('status', 'active')
      .is('deleted_at', null);
    expect(error).toBeNull();
    const seeded = seededListingIds();
    const live = data!.filter((row) => seeded.has(row.id));
    expect(live.length).toBeGreaterThan(0);

    const failures = live.flatMap((row) => {
      const { listing_photos: photos, ...listing } = row as typeof row & {
        listing_photos: { id: string }[];
      };
      const problem = findListingProblem(
        listingRowToWizardData({ ...listing, photoCount: photos.length }),
      );
      return problem ? [`${row.title} (${row.id}): ${JSON.stringify(problem.errors)}`] : [];
    });

    expect(failures).toEqual([]);
  });

  it('every seeded photo is seed photography, never an upload borrowed from another listing', async () => {
    // Until 2026-12-03 the seed filled missing second photos from whatever other listing had one,
    // which on a used local database meant test uploads (a reel's photo on a rod) and on any
    // database meant gear that did not match. Second photos are now chosen per listing.
    process.env.NEXT_PUBLIC_SUPABASE_URL = localDb!.url;
    process.env.SUPABASE_SECRET_KEY = localDb!.secret;
    const seeded = [...seededListingIds()];
    const { data, error } = await adminClient()
      .from('listing_photos')
      .select('listing_id, image_url')
      .in('listing_id', seeded);
    expect(error).toBeNull();

    const foreign = data!.filter((p) => !p.image_url.startsWith('https://images.unsplash.com/'));
    expect(foreign.map((p) => `${p.listing_id}: ${p.image_url}`)).toEqual([]);

    const seen = new Set<string>();
    const repeated = data!.filter((p) => {
      const key = `${p.listing_id} ${p.image_url}`;
      if (seen.has(key)) return true;
      seen.add(key);
      return false;
    });
    expect(repeated.map((p) => `${p.listing_id}: ${p.image_url}`)).toEqual([]);
  });
});

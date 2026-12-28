// @vitest-environment node
/**
 * A card shows `listing_photos[0]`, so every query that feeds one must return the photos in the
 * seller's order: the cover first. Without an explicit order Postgres returns them however they
 * are stored, and any update to a photo moves it. Runs Home's and Saved's reads against the local
 * database, with a signed-in client so row level security is real. Read-only.
 *
 *   pnpm vitest run src/features/editorial/services/__tests__/cover-photo-first.db.test.ts
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { adminClient, localDb, localDbReachable, SEED, signInAs } from '@/test-utils/local-db';

const reachable = await localDbReachable();

vi.mock('server-only', () => ({}));
const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/libs/supabase/server', () => ({ createClient: async () => session.client }));

type WithPhotos = { title: string; listing_photos: { position: number }[] };

/** The titles whose photos are not in the seller's order. */
const outOfOrder = (listings: WithPhotos[]) =>
  listings
    .filter(({ listing_photos: photos }) =>
      photos.some((photo, i) => i > 0 && photo.position < photos[i - 1].position),
    )
    .map((listing) => listing.title);

describe.skipIf(!reachable)('photos come back in the seller’s order', () => {
  beforeAll(async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', localDb!.url);
    vi.stubEnv('SUPABASE_SECRET_KEY', localDb!.secret);
    session.client = (await signInAs(SEED.earl.email)).client;
  });

  it('on Home: the feature and every merchandised row', async () => {
    const { getFeaturedListing, getMerchandisedRows } = await import('../editorial');
    const [featured, rows] = await Promise.all([getFeaturedListing(), getMerchandisedRows()]);
    const listings = [
      ...(featured ? [featured.listing] : []),
      ...rows.flatMap((row) => row.items.map((item) => item.listing)),
    ] as WithPhotos[];

    expect(listings.some((listing) => listing.listing_photos.length > 1)).toBe(true);
    expect(outOfOrder(listings)).toEqual([]);
  });

  it('on Saved, for every member who has saved something', async () => {
    const { getWatchedListingsServer } =
      await import('@/features/watchlist/services/watchlist-server');
    const admin = adminClient();
    const { data } = await admin.from('watchers').select('user_id');
    // Read as the service role: the order is what is under test, not whose list it is.
    session.client = admin;
    const members = [...new Set((data ?? []).map((row) => row.user_id as string))];
    const saved = (await Promise.all(members.map((id) => getWatchedListingsServer(id)))).flat();

    expect(saved.some((listing) => listing.listing_photos.length > 1)).toBe(true);
    expect(outOfOrder(saved as WithPhotos[])).toEqual([]);
  });
});

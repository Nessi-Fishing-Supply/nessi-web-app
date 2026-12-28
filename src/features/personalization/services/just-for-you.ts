import 'server-only';

import { createClient } from '@/libs/supabase/server';
import { LISTING_CARD_SELECT, attachSellers } from '@/features/listings/services/listing-seller';
import {
  excludeViewerListings,
  getSignedInViewerOwnership,
} from '@/features/listings/services/viewer-exclusion';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { prefillFromMember } from '@/features/personalization/utils/preferences';
import { rankListings } from '@/features/personalization/utils/rank-listings';
import { buildFacets } from '@/features/personalization/utils/summary';
import type { Preferences, StockFacets } from '@/features/personalization/types';

/**
 * The server read behind Home's "Just for You" section.
 *
 * Per request and per visitor, like every other Home read: it runs on the cookie-scoped server
 * client during the render of a Server Component, so its output is never in a shared cache.
 *
 * Two shapes of work, depending on whether the visitor has answered the picker:
 *
 * - **No preferences**: one narrow read for the picker (which brands have stock, how many
 *   listings per state) and, for a signed-in member, their onboarding answers as a prefill.
 * - **Preferences**: the same picker read (Edit reopens the picker in place), plus the feed. The
 *   feed is two round trips on purpose. The pool read fetches only the columns the ranking looks
 *   at, for the newest `POOL_SIZE` active listings; the ranking picks five; a second read fetches
 *   card data for those five. Ranking over full card rows would pull photos and seller joins for
 *   hundreds of listings to show five.
 *
 * It never throws and never shows a visitor their own listings (or their shop's), by the same
 * `excludeViewerListings` rule as the rest of Home.
 */

/** One row at the widest layout (five across from xxl). Narrower layouts hide the tail. */
export const FEED_SIZE = 5;

/** How many of the newest active listings are considered. Past this, recency decides who is in. */
const POOL_SIZE = 300;

const FACET_ROWS = 2000;

const POOL_SELECT =
  'id, title, description, category, brand, model, location_state, local_pickup, attributes, watcher_count, created_at';

export type JustForYouData = StockFacets & {
  /** A signed-in member's onboarding answers, only when they have no preferences yet. */
  prefill: Preferences | null;
  /** Null without preferences, or when the feed could not be read. */
  feed: { picks: ListingWithPhotos[]; matched: number } | null;
};

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function readFacets(supabase: Supabase): Promise<StockFacets> {
  const { data } = await supabase
    .from('listings')
    .select('brand, location_state, watcher_count')
    .eq('status', 'active')
    .eq('is_visible', true)
    .is('deleted_at', null)
    .limit(FACET_ROWS);
  return buildFacets(data ?? []);
}

async function readPrefill(supabase: Supabase, viewerId: string): Promise<Preferences | null> {
  const { data } = await supabase
    .from('members')
    .select('home_state, primary_species, primary_technique')
    .eq('id', viewerId)
    .maybeSingle();
  return data ? prefillFromMember(data) : null;
}

export async function getJustForYou(preferences: Preferences | null): Promise<JustForYouData> {
  const empty: JustForYouData = { brands: [], stateCounts: {}, prefill: null, feed: null };

  try {
    const supabase = await createClient();
    const ownership = await getSignedInViewerOwnership(supabase);

    if (!preferences) {
      const [facets, prefill] = await Promise.all([
        readFacets(supabase),
        ownership ? readPrefill(supabase, ownership.viewerId) : null,
      ]);
      return { ...facets, prefill, feed: null };
    }

    const [facets, pool] = await Promise.all([
      readFacets(supabase),
      excludeViewerListings(
        supabase
          .from('listings')
          .select(POOL_SELECT)
          .eq('status', 'active')
          .eq('is_visible', true)
          .is('deleted_at', null),
        ownership,
      )
        .order('created_at', { ascending: false })
        .limit(POOL_SIZE),
    ]);
    if (pool.error) return { ...facets, prefill: null, feed: null };

    const ranked = rankListings(pool.data ?? [], preferences, FEED_SIZE);
    const ids = ranked.picks.map((listing) => listing.id);
    if (ids.length === 0) return { ...facets, prefill: null, feed: { picks: [], matched: 0 } };

    // The filters are repeated: a pick can sell between the two reads, and a sold card is worse
    // than a short row.
    const { data: cards, error } = await supabase
      .from('listings')
      .select(LISTING_CARD_SELECT)
      .in('id', ids)
      .eq('status', 'active')
      .eq('is_visible', true)
      .is('deleted_at', null)
      .order('position', { referencedTable: 'listing_photos', ascending: true });
    if (error) return { ...facets, prefill: null, feed: null };

    const byId = new Map(attachSellers(cards).map((listing) => [listing.id, listing]));
    const picks = ids.flatMap((id) => byId.get(id) ?? []);
    const matchedIds = new Set(ids.slice(0, ranked.matched));

    return {
      ...facets,
      prefill: null,
      feed: { picks, matched: picks.filter((listing) => matchedIds.has(listing.id)).length },
    };
  } catch {
    return empty;
  }
}

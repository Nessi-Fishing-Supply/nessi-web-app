import 'server-only';

import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import {
  MERCH_MAX_LISTINGS,
  hasEnoughStock,
  selectPriceDrops,
} from '@/features/editorial/utils/merchandising';
import { LISTING_CARD_SELECT, attachSellers } from '@/features/listings/services/listing-seller';
import { coverFocus } from '@/features/listings/utils/photo-focus';
import {
  excludeViewerListings,
  getSignedInViewerOwnership,
  withoutViewerListings,
} from '@/features/listings/services/viewer-exclusion';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type {
  FeaturedListing,
  HighlightShop,
  MerchandisedRow,
  MakerStory,
} from '@/features/editorial/types';

/**
 * The Home page's editorial reads.
 *
 * Two rules hold for every function here, and they are the reason this file exists rather than the
 * queries living inline in the page:
 *
 * 1. **Every block degrades.** Curation that points at a sold or deleted row is a defect this
 *    program has already paid for, so a flagged listing that is no longer active falls back to a
 *    rule, and a rule that finds nothing returns null. A block renders or it is absent; it is never
 *    broken.
 * 2. **Nothing throws.** Home composes nine blocks. One failing query must not take the front door
 *    down with it, so each function catches and returns its empty value.
 *
 * All of it is server-only: these run during the render of a React Server Component, not from a
 * hook, which is what lets the fold ship as HTML instead of waiting on a client round trip.
 */

/** Listings read for the featured shop: five tiles, and one more to lead when it has no banner. */
const SHOP_PREVIEW_COUNT = 6;

export async function getFeaturedListing(): Promise<FeaturedListing | null> {
  try {
    const supabase = await createClient();
    // A signed-in member is never shown their own listing, or their shop's, as the front page's
    // feature (SB-S27).
    const ownership = await getSignedInViewerOwnership(supabase);

    // The hand-picked one first, and `status` is part of the filter rather than checked afterwards:
    // a feature that has since sold should fall through to the rule, not render as sold.
    const { data: flagged } = await excludeViewerListings(
      supabase
        .from('listings')
        .select(LISTING_CARD_SELECT)
        .eq('is_featured', true)
        .eq('status', 'active')
        .eq('is_visible', true),
      ownership,
    )
      .order('published_at', { ascending: false })
      .order('position', { referencedTable: 'listing_photos', ascending: true })
      .limit(1);

    const flaggedRows = attachSellers(flagged);
    if (flaggedRows.length > 0) {
      return { listing: flaggedRows[0], derived: false };
    }

    // Nothing flagged, or the flag pointed at something no longer for sale. Most-watched is the
    // rule because it is the closest honest proxy for "the thing people are interested in".
    const { data: derived } = await excludeViewerListings(
      supabase
        .from('listings')
        .select(LISTING_CARD_SELECT)
        .eq('status', 'active')
        .eq('is_visible', true),
      ownership,
    )
      .order('watcher_count', { ascending: false })
      .order('position', { referencedTable: 'listing_photos', ascending: true })
      .limit(1);

    const derivedRows = attachSellers(derived);
    if (derivedRows.length === 0) return null;

    return { listing: derivedRows[0], derived: true };
  } catch {
    return null;
  }
}

/**
 * The shop Home features. `exceptSlugs` are shops the page already gives a block of their own
 * (the maker story's shop): one page, two different shops.
 */
export async function getHighlightShop(exceptSlugs: string[] = []): Promise<HighlightShop | null> {
  try {
    const supabase = await createClient();
    // Never a shop the viewer works in: Home does not sell a member their own shop.
    const ownership = await getSignedInViewerOwnership(supabase);
    const notMine = <Q extends { not: (c: string, o: string, v: string) => unknown }>(q: Q): Q => {
      let query = q;
      if (ownership && ownership.shopIds.length > 0) {
        query = query.not('id', 'in', `(${ownership.shopIds.join(',')})`) as Q;
      }
      // Slugs are lowercase letters, digits and hyphens, so they need no quoting in the list.
      const slugs = exceptSlugs.filter((slug) => /^[a-z0-9-]+$/.test(slug));
      if (slugs.length > 0) query = query.not('slug', 'in', `(${slugs.join(',')})`) as Q;
      return query;
    };

    const select =
      'id, slug, owner_id, shop_name, tagline, identity_tags, avatar_url, hero_banner_url, average_rating, review_count, total_transactions, created_at';

    // A flagged shop with no tagline is skipped rather than shown with invented copy: the quote is
    // the shop's own words or the block does not run.
    const { data: flagged } = await notMine(
      supabase
        .from('shops')
        .select(select)
        .eq('is_featured', true)
        .eq('status', 'active')
        .not('tagline', 'is', null),
    ).limit(1);

    let row = flagged?.[0];

    // Nobody flagged (or the flagged shop is taken): the busiest shop, by completed sales, then by
    // rating. Sales rather than rating first, because the block shows what a shop has for sale and
    // a shop that sells a lot has shelves to show; three five-star reviews do not fill it.
    if (!row) {
      const { data: fallback } = await notMine(
        supabase.from('shops').select(select).eq('status', 'active').not('tagline', 'is', null),
      )
        .order('total_transactions', { ascending: false, nullsFirst: false })
        .order('average_rating', { ascending: false, nullsFirst: false })
        .limit(1);
      row = fallback?.[0];
    }

    if (!row?.tagline) return null;

    // What it sells (most watched first, and the exact count of everything for sale) and who runs
    // it, together. Either can come back empty without costing the block.
    const [{ data: preview, count }, { data: owner }] = await Promise.all([
      supabase
        .from('listings')
        .select(
          'id, title, price_cents, cover_photo_url, cover_focal_x, cover_focal_y, location_city, location_state',
          {
            count: 'exact',
          },
        )
        .eq('shop_id', row.id)
        .eq('status', 'active')
        .eq('is_visible', true)
        .is('deleted_at', null)
        .not('cover_photo_url', 'is', null)
        .order('watcher_count', { ascending: false })
        .order('position', { referencedTable: 'listing_photos', ascending: true })
        .order('created_at', { ascending: false })
        .limit(SHOP_PREVIEW_COUNT),
      supabase.from('members').select('first_name, last_name').eq('id', row.owner_id).maybeSingle(),
    ]);

    const listings = preview ?? [];

    // The block is built around a photograph: the shop's banner, or failing that its own gear.
    // With neither there is nothing to show, so it does not run.
    if (!row.hero_banner_url && listings.length === 0) return null;

    // Shops have no location column, so the honest answer is where their gear is.
    const withPlace = listings.find((i) => i.location_city && i.location_state);

    const opened = new Date(row.created_at).getUTCFullYear();
    const reviewCount = row.review_count ?? 0;

    return {
      slug: row.slug,
      shopName: row.shop_name,
      tagline: row.tagline,
      identityTags: row.identity_tags ?? [],
      location: withPlace ? `${withPlace.location_city}, ${withPlace.location_state}` : null,
      ownerName: [owner?.first_name, owner?.last_name].filter(Boolean).join(' ') || null,
      avatarUrl: row.avatar_url,
      bannerImage: row.hero_banner_url,
      // No reviews means no rating: an unreviewed shop is never printed as "0.0".
      rating: reviewCount > 0 ? row.average_rating : null,
      reviewCount,
      salesCount: row.total_transactions ?? 0,
      listingCount: count ?? listings.length,
      sinceYear: Number.isFinite(opened) ? opened : null,
      items: listings.map((l) => ({
        id: l.id,
        title: l.title,
        price: l.price_cents,
        image: l.cover_photo_url as string,
        focus: coverFocus(l),
      })),
    };
  } catch {
    return null;
  }
}

export async function getMakerStories(limit = 1): Promise<MakerStory[]> {
  try {
    const supabase = await createClient();

    // The shop embed is what enforces "published stories on a live shop": an inner join means a
    // story whose shop was archived simply does not come back.
    const { data } = await supabase
      .from('maker_stories')
      .select(
        'id, quote, narrative, author, image_url, image_caption, shops!inner(slug, shop_name, status)',
      )
      .eq('is_published', true)
      .eq('shops.status', 'active')
      .order('sort_order', { ascending: true })
      .limit(limit);

    return (data ?? []).map((row) => {
      const shop = row.shops as unknown as { slug: string; shop_name: string };
      return {
        id: row.id,
        quote: row.quote,
        narrative: row.narrative,
        author: row.author,
        imageUrl: row.image_url,
        imageCaption: row.image_caption,
        shopSlug: shop.slug,
        shopName: shop.shop_name,
      };
    });
  } catch {
    return [];
  }
}

/** "Under $50", in cents. A strict ceiling: a $50.00 listing is not under fifty. */
const UNDER_PRICE_CENTS = 5000;

/**
 * The merchandised rows: price drops, most watched, under $50.
 *
 * Each row exists only when stock supports it (`hasEnoughStock`), so a thin marketplace renders
 * nothing here and a deep one renders depth. A failing query drops its own row, never the others.
 *
 * Price drops read `price_drop_notifications`, which the database keeps service-role only because
 * it feeds the notification cron. The columns read here are a listing id and two prices, which are
 * public on the listing itself, so the admin client is used for this one narrow select and nothing
 * else; the listings they point at are fetched with the ordinary client and its RLS.
 */
export async function getMerchandisedRows(): Promise<MerchandisedRow[]> {
  const supabase = await createClient();
  // Resolved from this request's signed-in member, so the rows are that member's alone.
  const ownership = await getSignedInViewerOwnership(supabase).catch(() => null);

  const priceDrops = async (): Promise<MerchandisedRow | null> => {
    const admin = createAdminClient();
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const { data: drops } = await admin
      .from('price_drop_notifications')
      .select('listing_id, old_price_cents, new_price_cents, created_at')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(100);
    if (!drops || drops.length === 0) return null;

    const { data } = await supabase
      .from('listings')
      .select(LISTING_CARD_SELECT)
      .in('id', [...new Set(drops.map((d) => d.listing_id))])
      .eq('status', 'active')
      .eq('is_visible', true)
      .is('deleted_at', null)
      .order('position', { referencedTable: 'listing_photos', ascending: true });

    const mine = withoutViewerListings(attachSellers(data), ownership);
    const picked = selectPriceDrops(drops, mine).slice(0, MERCH_MAX_LISTINGS);
    if (!hasEnoughStock(picked)) return null;
    return {
      id: 'price-drops',
      eyebrow: 'Lower than They Were',
      title: 'Price Drops',
      href: null,
      items: picked.map((p) => ({ listing: p.listing, previousPriceCents: p.previousPriceCents })),
    };
  };

  const mostWatched = async (): Promise<MerchandisedRow | null> => {
    const { data } = await excludeViewerListings(
      supabase
        .from('listings')
        .select(LISTING_CARD_SELECT)
        .eq('status', 'active')
        .eq('is_visible', true)
        .is('deleted_at', null)
        .gt('watcher_count', 0),
      ownership,
    )
      .order('watcher_count', { ascending: false })
      .order('position', { referencedTable: 'listing_photos', ascending: true })
      .limit(MERCH_MAX_LISTINGS);
    const rows = attachSellers(data);
    if (!hasEnoughStock(rows)) return null;
    return {
      id: 'most-watched',
      eyebrow: 'What Anglers Are Saving',
      title: 'Most Watched',
      href: '/search?sort=watched',
      items: rows.map((listing) => ({ listing })),
    };
  };

  const underFifty = async (): Promise<MerchandisedRow | null> => {
    const { data } = await excludeViewerListings(
      supabase
        .from('listings')
        .select(LISTING_CARD_SELECT)
        .eq('status', 'active')
        .eq('is_visible', true)
        .is('deleted_at', null)
        .lt('price_cents', UNDER_PRICE_CENTS),
      ownership,
    )
      .order('watcher_count', { ascending: false })
      .order('position', { referencedTable: 'listing_photos', ascending: true })
      .order('created_at', { ascending: false })
      .limit(MERCH_MAX_LISTINGS);
    const rows = attachSellers(data);
    if (!hasEnoughStock(rows)) return null;
    return {
      id: 'under-50',
      eyebrow: 'Easy to Say Yes To',
      title: 'Under $50',
      href: `/search?price_max=${UNDER_PRICE_CENTS - 1}`,
      items: rows.map((listing) => ({ listing })),
    };
  };

  const settled = await Promise.allSettled([priceDrops(), mostWatched(), underFifty()]);
  return settled.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
}

/**
 * "Just Listed": the newest active listings, less the viewer's own and their shops'.
 * Throws on a failed query; `ListingsSection` drops the block.
 */
export async function getJustListed(limit: number): Promise<ListingWithPhotos[]> {
  const supabase = await createClient();
  const ownership = await getSignedInViewerOwnership(supabase);
  const { data, error } = await excludeViewerListings(
    supabase
      .from('listings')
      .select(LISTING_CARD_SELECT)
      .eq('status', 'active')
      .eq('is_visible', true)
      .is('deleted_at', null),
    ownership,
  )
    .order('created_at', { ascending: false })
    .order('position', { referencedTable: 'listing_photos', ascending: true })
    .limit(limit);
  if (error) throw new Error(`Couldn’t fetch new listings: ${error.message}`);
  return attachSellers(data);
}

/**
 * Every category that has active stock, as category values.
 *
 * "Shop by Category" used to be a fixed six, so a buyer looking for line, electronics or a boat had
 * no way in from the front door and a category with nothing in it was offered anyway. Derived
 * rather than listed, so a category appears the day it gets its first listing.
 *
 * Ordered by how much is for sale in each, most first (ties by name, so the order is stable):
 * Home gives its four large tiles to the head of this list. Browse renders in catalog order and
 * ignores it. The counts stay in here on purpose: "Rods, 4 listings" on the front door is the
 * small true number the owner already cut once (see the social-proof note in this feature's
 * CLAUDE.md).
 */
export async function getCategoriesWithStock(): Promise<string[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from('listings')
      .select('category')
      .eq('status', 'active')
      .eq('is_visible', true)
      .is('deleted_at', null)
      .limit(2000);
    const counts = new Map<string, number>();
    for (const row of data ?? []) {
      const category = row.category as string;
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
      .map(([category]) => category);
  } catch {
    return [];
  }
}

export type { ListingWithPhotos };

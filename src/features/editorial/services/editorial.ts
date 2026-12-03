import 'server-only';

import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import {
  MERCH_MAX_LISTINGS,
  hasEnoughStock,
  selectPriceDrops,
} from '@/features/editorial/utils/merchandising';
import { LISTING_CARD_SELECT, attachSellers } from '@/features/listings/services/listing-seller';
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
  RecentSale,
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

/** How many preview thumbnails ShopHighlight shows beside the quote. */
const SHOP_PREVIEW_COUNT = 3;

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
      .limit(1);

    const derivedRows = attachSellers(derived);
    if (derivedRows.length === 0) return null;

    return { listing: derivedRows[0], derived: true };
  } catch {
    return null;
  }
}

export async function getHighlightShop(): Promise<HighlightShop | null> {
  try {
    const supabase = await createClient();
    // Never a shop the viewer works in: Home does not sell a member their own shop.
    const ownership = await getSignedInViewerOwnership(supabase);
    const notMine = <Q extends { not: (c: string, o: string, v: string) => unknown }>(q: Q): Q =>
      ownership && ownership.shopIds.length > 0
        ? (q.not('id', 'in', `(${ownership.shopIds.join(',')})`) as Q)
        : q;

    const select =
      'id, slug, shop_name, tagline, identity_tags, avatar_url, hero_banner_url, average_rating, total_transactions';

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

    if (!row) {
      const { data: fallback } = await notMine(
        supabase.from('shops').select(select).eq('status', 'active').not('tagline', 'is', null),
      )
        .order('average_rating', { ascending: false, nullsFirst: false })
        .limit(1);
      row = fallback?.[0];
    }

    if (!row?.tagline) return null;

    const { data: preview } = await supabase
      .from('listings')
      .select('price_cents, cover_photo_url, location_city, location_state')
      .eq('shop_id', row.id)
      .eq('status', 'active')
      .not('cover_photo_url', 'is', null)
      .limit(SHOP_PREVIEW_COUNT);

    const items = preview ?? [];

    // The DS block is built around a photograph. Rather than render it empty, fall back to the
    // shop's own first listing photo, and skip the block entirely when there is neither.
    const heroImage = row.hero_banner_url ?? items[0]?.cover_photo_url ?? null;
    if (!heroImage) return null;

    // Shops have no location column, so the honest answer is where their gear is.
    const withPlace = items.find((i) => i.location_city && i.location_state);
    const location = withPlace
      ? `${withPlace.location_city}, ${withPlace.location_state}`
      : 'Location not given';

    return {
      slug: row.slug,
      shopName: row.shop_name,
      tagline: row.tagline,
      identityTags: row.identity_tags ?? [],
      location,
      avatarUrl: row.avatar_url,
      heroImage,
      rating: row.average_rating ?? 0,
      salesCount: row.total_transactions ?? 0,
      previewItems: items.map((p) => ({
        image: p.cover_photo_url as string,
        price: p.price_cents,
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

/**
 * Recently sold gear.
 *
 * **This returns an empty array today, and that is not a bug.** The listings RLS policy is
 * `status IN ('active','reserved') OR you own it`, so sold listings are deliberately not readable
 * by the public. RecentlySoldTicker therefore does not render.
 *
 * Making it render is a product decision nobody has taken: showing what a member sold, and for how
 * much, is seller information. The two ways forward are a narrow RLS policy that exposes sold rows
 * (row-level, so it would expose every column of them), or an aggregate the seller cannot be read
 * out of. Both are decisions, so this function stays honest instead of reaching for the admin
 * client to route around a policy someone wrote on purpose.
 */
export async function getRecentSales(limit = 8): Promise<RecentSale[]> {
  try {
    const supabase = await createClient();
    // A seller is not shown their own sales as proof that gear moves here.
    const ownership = await getSignedInViewerOwnership(supabase);

    const { data } = await excludeViewerListings(
      supabase
        .from('listings')
        .select('id, title, price_cents, cover_photo_url, sold_at')
        .eq('status', 'sold')
        .not('sold_at', 'is', null)
        .not('cover_photo_url', 'is', null),
      ownership,
    )
      .order('sold_at', { ascending: false })
      .limit(limit);

    return (data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      price: row.price_cents,
      thumbnail: row.cover_photo_url as string,
      soldAt: row.sold_at as string,
    }));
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
      .is('deleted_at', null);

    const mine = withoutViewerListings(attachSellers(data), ownership);
    const picked = selectPriceDrops(drops, mine).slice(0, MERCH_MAX_LISTINGS);
    if (!hasEnoughStock(picked)) return null;
    return {
      id: 'price-drops',
      eyebrow: 'Lower than they were',
      title: 'Price drops',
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
      .limit(MERCH_MAX_LISTINGS);
    const rows = attachSellers(data);
    if (!hasEnoughStock(rows)) return null;
    return {
      id: 'most-watched',
      eyebrow: 'What anglers are saving',
      title: 'Most watched',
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
      .order('created_at', { ascending: false })
      .limit(MERCH_MAX_LISTINGS);
    const rows = attachSellers(data);
    if (!hasEnoughStock(rows)) return null;
    return {
      id: 'under-50',
      eyebrow: 'Easy to say yes to',
      title: 'Under $50',
      href: `/search?price_max=${UNDER_PRICE_CENTS - 1}`,
      items: rows.map((listing) => ({ listing })),
    };
  };

  const settled = await Promise.allSettled([priceDrops(), mostWatched(), underFifty()]);
  return settled.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
}

/**
 * "Just listed": the newest active listings, less the viewer's own and their shops'.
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
  if (error) throw new Error(`Failed to fetch new listings: ${error.message}`);
  return attachSellers(data);
}

/**
 * Every category that has active stock, as category values.
 *
 * "Shop by category" used to be a fixed six, so a buyer looking for line, electronics or a boat had
 * no way in from the front door and a category with nothing in it was offered anyway. Derived
 * rather than listed, so a category appears the day it gets its first listing.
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
    return [...new Set((data ?? []).map((row) => row.category as string))];
  } catch {
    return [];
  }
}

export type { ListingWithPhotos };

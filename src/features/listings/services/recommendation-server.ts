import { createClient } from '@/libs/supabase/server';
import { CONDITION_TIERS } from '@/features/listings/constants/condition';
import { getRecentlyViewedIds } from '@/features/recently-viewed/services/recently-viewed-server';
import type {
  ListingWithPhotos,
  ListingCategory,
  ListingCondition,
} from '@/features/listings/types/listing';
import type {
  SimilarParams,
  SellerParams,
  AlsoLikedParams,
  RecentlyViewedParams,
  RecommendationsParams,
} from '@/features/listings/types/recommendation';
import { LISTING_CARD_SELECT, attachSellers } from '@/features/listings/services/listing-seller';

const STRIP_SIZE = 12;
/** Fetched past the strip's size, so leaving out the viewer's own listings still fills it. */
const FETCH_SIZE = 24;

type Supabase = Awaited<ReturnType<typeof createClient>>;
type ListingRow = { id: string; seller_id: string | null; shop_id: string | null };

/**
 * What a reader is never shown in a strip: listings they made, and listings of a shop they work
 * in. (Sam saw his own waders under "You might also like"; only one strip filtered them.)
 */
async function viewerOwnership(supabase: Supabase, viewerId: string | null | undefined) {
  if (!viewerId) return null;
  const { data } = await supabase.from('shop_members').select('shop_id').eq('member_id', viewerId);
  const shopIds = new Set(
    ((data ?? []) as { shop_id: string | null }[]).map((r) => r.shop_id).filter(Boolean),
  );
  return (row: ListingRow) =>
    row.seller_id === viewerId || (row.shop_id !== null && shopIds.has(row.shop_id));
}

async function withoutOwn<T extends ListingRow>(
  supabase: Supabase,
  rows: T[] | null,
  viewerId: string | null | undefined,
): Promise<T[]> {
  const isOwn = await viewerOwnership(supabase, viewerId);
  const kept = isOwn ? (rows ?? []).filter((row) => !isOwn(row)) : (rows ?? []);
  return kept.slice(0, STRIP_SIZE);
}

async function getSimilarListings(params: SimilarParams): Promise<ListingWithPhotos[]> {
  const { listingId, category, condition, excludeListingId } = params;

  const conditionIndex = CONDITION_TIERS.findIndex((tier) => tier.value === condition);
  const adjacentConditions = CONDITION_TIERS.slice(
    Math.max(0, conditionIndex - 1),
    Math.min(CONDITION_TIERS.length, conditionIndex + 2),
  ).map((tier) => tier.value);

  const supabase = await createClient();
  let query = supabase
    .from('listings')
    .select(LISTING_CARD_SELECT)
    .eq('category', category as ListingCategory)
    .eq('status', 'active')
    .is('deleted_at', null)
    .neq('id', listingId)
    .in('condition', adjacentConditions as ListingCondition[])
    .order('created_at', { ascending: false })
    .order('position', { referencedTable: 'listing_photos', ascending: true })
    .limit(FETCH_SIZE);

  if (excludeListingId && excludeListingId !== listingId) {
    query = query.neq('id', excludeListingId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch similar listings: ${error.message}`);
  }

  return attachSellers(await withoutOwn(supabase, data, params.viewerId));
}

async function getSellerListings(params: SellerParams): Promise<ListingWithPhotos[]> {
  const { sellerId, shopId, excludeListingId } = params;

  const supabase = await createClient();
  let query = supabase
    .from('listings')
    .select(LISTING_CARD_SELECT)
    .eq('status', 'active')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .order('position', { referencedTable: 'listing_photos', ascending: true })
    .limit(FETCH_SIZE);

  // The same seller identity as the listing being viewed. `seller_id` is the member who created a
  // listing even when it is a shop's, so a member's strip must leave out their shop listings —
  // otherwise "More from Hank" filled with Ozark Bait & Barrel's gear.
  if (shopId) {
    query = query.eq('shop_id', shopId);
  } else {
    query = query.eq('seller_id', sellerId).is('shop_id', null);
  }

  if (excludeListingId) {
    query = query.neq('id', excludeListingId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch seller listings: ${error.message}`);
  }

  return attachSellers(await withoutOwn(supabase, data, params.viewerId));
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getAlsoLikedListings(params: AlsoLikedParams): Promise<ListingWithPhotos[]> {
  const { listingIds, userId } = params;

  let resolvedIds: string[] = (listingIds ?? []).filter((id) => UUID_REGEX.test(id));

  if (userId) {
    const dbIds = await getRecentlyViewedIds(userId);
    if (dbIds.length > 0) {
      resolvedIds = dbIds;
    }
  }

  if (resolvedIds.length === 0) {
    return [];
  }

  const supabase = await createClient();
  const { data: sourcedListings, error: sourcedError } = await supabase
    .from('listings')
    .select('category')
    .in('id', resolvedIds)
    .is('deleted_at', null);

  if (sourcedError) {
    throw new Error(`Failed to fetch source listing categories: ${sourcedError.message}`);
  }

  const categories = [...new Set((sourcedListings ?? []).map((l) => l.category))];

  if (categories.length === 0) {
    return [];
  }

  const query = supabase
    .from('listings')
    .select(LISTING_CARD_SELECT)
    .in('category', categories)
    .eq('status', 'active')
    .is('deleted_at', null)
    .not('id', 'in', `(${resolvedIds.join(',')})`)
    .order('created_at', { ascending: false })
    .order('position', { referencedTable: 'listing_photos', ascending: true })
    .limit(FETCH_SIZE);

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch also liked listings: ${error.message}`);
  }

  return attachSellers(await withoutOwn(supabase, data, params.viewerId ?? userId));
}

async function getRecentlyViewedListings(
  params: RecentlyViewedParams,
): Promise<ListingWithPhotos[]> {
  const ids = params.listingIds.filter((id) => UUID_REGEX.test(id)).slice(0, 30);
  if (ids.length === 0) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_CARD_SELECT)
    .in('id', ids)
    .eq('status', 'active')
    .is('deleted_at', null)
    .order('position', { referencedTable: 'listing_photos', ascending: true });

  if (error) {
    throw new Error(`Failed to fetch recently viewed listings: ${error.message}`);
  }

  let rows = (data ?? []) as unknown as (ListingRow & Record<string, unknown>)[];
  const isOwn = await viewerOwnership(supabase, params.viewerId);
  if (isOwn) rows = rows.filter((row) => !isOwn(row));

  // Gear the reader already bought is not a "recently viewed" suggestion.
  if (params.viewerId) {
    const { data: bought } = await supabase
      .from('orders')
      .select('listing_id')
      .eq('buyer_id', params.viewerId)
      .in('listing_id', ids);
    const boughtIds = new Set(
      ((bought ?? []) as { listing_id: string | null }[]).map((o) => o.listing_id),
    );
    rows = rows.filter((row) => !boughtIds.has(row.id));
  }

  const order = new Map(ids.map((id, index) => [id, index]));
  rows.sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity));
  return attachSellers(rows as unknown as NonNullable<typeof data>);
}

export async function getRecommendationsServer(
  params: RecommendationsParams,
): Promise<ListingWithPhotos[]> {
  switch (params.context) {
    case 'similar':
      return getSimilarListings(params);
    case 'seller':
      return getSellerListings(params);
    case 'also_liked':
      return getAlsoLikedListings(params);
    case 'recently_viewed':
      return getRecentlyViewedListings(params);
  }
}

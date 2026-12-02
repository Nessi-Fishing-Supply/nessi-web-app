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
} from '@/features/listings/types/recommendation';
import { LISTING_CARD_SELECT, attachSellers } from '@/features/listings/services/listing-seller';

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
    .limit(12);

  if (excludeListingId && excludeListingId !== listingId) {
    query = query.neq('id', excludeListingId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch similar listings: ${error.message}`);
  }

  return attachSellers(data);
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
    .limit(12);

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

  return attachSellers(data);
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

  let query = supabase
    .from('listings')
    .select(LISTING_CARD_SELECT)
    .in('category', categories)
    .eq('status', 'active')
    .is('deleted_at', null)
    .not('id', 'in', `(${resolvedIds.join(',')})`)
    .order('created_at', { ascending: false })
    .order('position', { referencedTable: 'listing_photos', ascending: true })
    .limit(12);

  // A member is never recommended their own gear.
  if (userId) {
    query = query.neq('seller_id', userId);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to fetch also liked listings: ${error.message}`);
  }

  return attachSellers(data);
}

export async function getRecommendationsServer(
  params: SimilarParams | SellerParams | AlsoLikedParams,
): Promise<ListingWithPhotos[]> {
  switch (params.context) {
    case 'similar':
      return getSimilarListings(params);
    case 'seller':
      return getSellerListings(params);
    case 'also_liked':
      return getAlsoLikedListings(params);
  }
}

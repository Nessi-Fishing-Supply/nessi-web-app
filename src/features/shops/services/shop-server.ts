import { createClient } from '@/libs/supabase/server';
import type { Shop } from '@/features/shops/types/shop';
import {
  buildShopCard,
  type ShopCardData,
} from '@/features/shops/components/shop-card/shop-card-data';
import type { StorefrontListing } from '@/features/shops/components/storefront/derive';

export async function getShopBySlugServer(slug: string): Promise<Shop | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('shops')
    .select('*')
    .eq('slug', slug)
    .is('deleted_at', null)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(`Couldn’t fetch shop by slug: ${error.message}`);
  }

  return data;
}

/** The public card of a shop's owner, for the shop page's "Run by" link back to their profile. */
export async function getShopOwnerServer(
  ownerId: string,
): Promise<{ first_name: string | null; last_name: string | null; slug: string } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('members')
    .select('first_name, last_name, slug')
    .eq('id', ownerId)
    .maybeSingle();

  if (error) throw new Error(`Couldn’t fetch shop owner: ${error.message}`);
  return data;
}

/** Live shops a member owns, oldest first, for the member page's link to their shop. */
export async function getShopsOwnedByMemberServer(
  memberId: string,
): Promise<
  Pick<Shop, 'id' | 'shop_name' | 'slug' | 'avatar_url' | 'average_rating' | 'review_count'>[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('shops')
    .select('id, shop_name, slug, avatar_url, average_rating, review_count')
    .eq('owner_id', memberId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });

  if (error) throw new Error(`Couldn’t fetch shops owned by member: ${error.message}`);
  return data ?? [];
}

/** What the storefront's "Who Runs It" card reads from the owner's public member profile. */
export type ShopOwnerProfile = {
  first_name: string | null;
  last_name: string | null;
  slug: string;
  avatar_url: string | null;
  bio: string | null;
  home_state: string | null;
  years_fishing: number | null;
  primary_species: string[] | null;
};

/** The owner's public profile, for the storefront's About block. Null when the member is gone. */
export async function getShopOwnerProfileServer(ownerId: string): Promise<ShopOwnerProfile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('members')
    .select(
      'first_name, last_name, slug, avatar_url, bio, home_state, years_fishing, primary_species',
    )
    .eq('id', ownerId)
    .maybeSingle();

  if (error) throw new Error(`Couldn’t fetch shop owner profile: ${error.message}`);
  return data;
}

/** One shop in the directory: its card, who owns it, and whether this viewer follows it. */
export type ShopDirectoryEntry = ShopCardData & {
  /** Null for a guest, whose follow state nobody has asked for. */
  viewerFollows: boolean | null;
};

const DIRECTORY_SHOP_COLUMNS =
  'id, slug, shop_name, tagline, avatar_url, hero_banner_url, is_verified, average_rating, review_count, follower_count, total_transactions, created_at, owner_id';

// The columns the storefront's derivations read (`StorefrontListing`), and each listing's first
// two photographs only: a card shows a listing's lead photo, and its second when the shop has too
// few listings to fill the card's row.
const DIRECTORY_LISTING_COLUMNS =
  'id, shop_id, category, watcher_count, created_at, published_at, cover_photo_url, cover_focal_x, cover_focal_y, local_pickup, location_city, location_state, shipping_paid_by, listing_photos(image_url, thumbnail_url, position, focal_x, focal_y)';

/**
 * Every active shop with what its directory card shows, for `/shops`.
 *
 * Two queries whatever the number of shops: the shops, then their active listings (with each
 * one's first two photographs) in a single read that the cards' thumbnails, "ships from", item counts
 * and category filter are all derived from. A signed-in viewer adds two more, run alongside the
 * listings: the shops they follow (so no card asks for its own follow state) and the owners who
 * have blocked them, whose shops are left out exactly as `/shop/[slug]` answers 404 for them.
 *
 * Unsorted: the page sorts, filters and pages in memory (`shop-directory/directory-query.ts`).
 * That holds while a directory is hundreds of shops. Past that, the listing read needs to become
 * a count column or a view, and the sort and page move into SQL.
 */
export async function getShopDirectoryServer(
  viewerId: string | null = null,
): Promise<ShopDirectoryEntry[]> {
  const supabase = await createClient();

  const { data: shops, error } = await supabase
    .from('shops')
    .select(DIRECTORY_SHOP_COLUMNS)
    .eq('status', 'active')
    .is('deleted_at', null);

  if (error) throw new Error(`Couldn’t fetch the shop directory: ${error.message}`);
  if (!shops || shops.length === 0) return [];

  const shopIds = shops.map((shop) => shop.id);
  const ownerIds = [...new Set(shops.map((shop) => shop.owner_id))];

  const [listings, follows, blocks] = await Promise.all([
    supabase
      .from('listings')
      .select(DIRECTORY_LISTING_COLUMNS)
      .in('shop_id', shopIds)
      .eq('status', 'active')
      .is('deleted_at', null)
      .order('position', { referencedTable: 'listing_photos', ascending: true })
      .limit(2, { referencedTable: 'listing_photos' }),
    viewerId
      ? supabase
          .from('follows')
          .select('target_id')
          .eq('follower_id', viewerId)
          .eq('target_type', 'shop')
          .in('target_id', shopIds)
      : null,
    viewerId
      ? supabase
          .from('member_blocks')
          .select('blocker_id')
          .eq('blocked_id', viewerId)
          .in('blocker_id', ownerIds)
      : null,
  ]);

  if (listings.error) {
    throw new Error(`Couldn’t fetch the shop directory’s listings: ${listings.error.message}`);
  }

  const byShop = new Map<string, StorefrontListing[]>();
  for (const listing of listings.data ?? []) {
    if (!listing.shop_id) continue;
    byShop.set(listing.shop_id, [...(byShop.get(listing.shop_id) ?? []), listing]);
  }

  // A failed follow or block read degrades to "not following" and "not blocked": the directory
  // still renders, each Follow button reads its own state, and the shop page still 404s.
  const followed = new Set((follows?.data ?? []).map((row) => row.target_id));
  const blockedBy = new Set((blocks?.data ?? []).map((row) => row.blocker_id));

  return shops
    .filter((shop) => !blockedBy.has(shop.owner_id))
    .map((shop) => ({
      ...buildShopCard(shop, byShop.get(shop.id) ?? []),
      viewerFollows: viewerId && !follows?.error ? followed.has(shop.id) : null,
    }));
}

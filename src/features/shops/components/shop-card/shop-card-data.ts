import {
  getMosaicPhotos,
  getShipsFrom,
  getStorefrontFacts,
  listingLeadPhoto,
  type StorefrontListing,
  type StorefrontPhoto,
  type StorefrontShop,
} from '@/features/shops/components/storefront/derive';
import { photoFocus } from '@/features/listings/utils/photo-focus';

/**
 * What one shop card shows, built from the shop row and its active listings.
 *
 * Every derived value comes from the storefront's own derivations (`storefront/derive.ts`), so
 * the card and the page it opens can never disagree: the same "Ships from", the same facts in
 * the same words, and for a shop with no banner the same three listing photographs in its place.
 */

/** The shop columns the card and the directory's sorts read. */
export type ShopCardShop = Omit<StorefrontShop, 'description'> & {
  id: string;
  slug: string;
  tagline: string | null;
  is_verified: boolean;
};

export type ShopCardPhoto = StorefrontPhoto;

export type ShopCardFact = { id: 'rating' | 'items' | 'sales'; value: string; label: string };

export type ShopCardData = {
  id: string;
  slug: string;
  shopName: string;
  tagline: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  isVerified: boolean;
  /** Where its gear ships from, when its listings say. */
  shipsFrom: string | null;
  /** Rating, items and sales, each only when it has something to say. */
  facts: ShopCardFact[];
  /** A shop with no banner: three listing photographs in its place, or none when it has fewer. */
  mosaic: ShopCardPhoto[];
  /** Up to three more photographs of its listings, most watched first, never one in the mosaic. */
  thumbnails: ShopCardPhoto[];
  /** The categories it has active listings in, for the directory's "sells" filter. */
  categories: string[];
  /** The directory's sort keys. */
  listingCount: number;
  sales: number;
  followers: number;
  /** Null until the first review: an unrated shop is not a zero-star shop. */
  rating: number | null;
  reviews: number;
  createdAt: string;
};

/** A card's row of listing thumbnails holds this many. */
export const CARD_THUMBNAILS = 3;

const CARD_FACTS: readonly string[] = ['rating', 'items', 'sales'];

/** A photograph's identity: its address without the query a resize or a version adds. */
const photoKey = (url: string) => url.split('?')[0];

const listedAt = (l: StorefrontListing) => Date.parse(l.published_at ?? l.created_at);

export function buildShopCard(shop: ShopCardShop, listings: StorefrontListing[]): ShopCardData {
  const reviews = shop.review_count ?? 0;
  const mosaic = shop.hero_banner_url ? [] : getMosaicPhotos(listings);

  // Most watched first, newest breaking a tie: the order the storefront's mosaic and its
  // "Popular in This Shop" row use. Each listing's lead photograph comes first; a shop with too
  // few listings to fill the row adds their second photographs, so a three-item shop whose lead
  // photographs are already its cover still shows three more pictures of its gear.
  const ranked = [...listings].sort(
    (a, b) => b.watcher_count - a.watcher_count || listedAt(b) - listedAt(a),
  );
  // Nothing already in the cover is shown again: not a mosaic photograph, and not a listing
  // photograph the shop also uses as its banner.
  const seen = new Set([shop.hero_banner_url ?? '', ...mosaic.map((p) => p.image)].map(photoKey));
  const thumbnails: ShopCardPhoto[] = [];
  const candidates = [
    ...ranked.flatMap((listing) => listingLeadPhoto(listing) ?? []),
    ...ranked.flatMap((listing) => {
      const second = listing.listing_photos[1];
      return second?.image_url
        ? [
            {
              image: second.image_url,
              thumbnail: second.thumbnail_url,
              focus: photoFocus(second),
            },
          ]
        : [];
    }),
  ];
  for (const photo of candidates) {
    if (thumbnails.length === CARD_THUMBNAILS) break;
    if (seen.has(photoKey(photo.image))) continue;
    seen.add(photoKey(photo.image));
    thumbnails.push(photo);
  }

  return {
    id: shop.id,
    slug: shop.slug,
    shopName: shop.shop_name,
    tagline: shop.tagline?.trim() || null,
    avatarUrl: shop.avatar_url,
    bannerUrl: shop.hero_banner_url,
    isVerified: shop.is_verified,
    shipsFrom: getShipsFrom(listings),
    facts: getStorefrontFacts({ ...shop, description: null }, listings.length).filter(
      (fact): fact is ShopCardFact => CARD_FACTS.includes(fact.id),
    ),
    mosaic,
    thumbnails,
    categories: [...new Set(listings.map((listing) => listing.category))],
    listingCount: listings.length,
    sales: shop.total_transactions ?? 0,
    followers: shop.follower_count ?? 0,
    rating:
      reviews > 0 && typeof shop.average_rating === 'number' && Number.isFinite(shop.average_rating)
        ? shop.average_rating
        : null,
    reviews,
    createdAt: shop.created_at,
  };
}

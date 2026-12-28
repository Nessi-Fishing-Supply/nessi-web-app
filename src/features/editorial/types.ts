import type { ListingWithPhotos } from '@/features/listings/types/listing';
import type { PhotoFocus } from '@/features/listings/utils/photo-focus';

/**
 * The Home hero's listing.
 *
 * `derived` is not decoration. A hand-picked feature and a computed one look identical on screen,
 * and the difference matters when someone asks why a listing is on the front page — it is the
 * answer to "did we choose this, or did it just win the watcher count?".
 */
export interface FeaturedListing {
  listing: ListingWithPhotos;
  /** `true` when no listing carried `is_featured` and the fallback rule picked this one. */
  derived: boolean;
}

/** One of the featured shop's listings, as a product tile. */
export interface HighlightShopItem {
  id: string;
  title: string;
  /** Cents. */
  price: number;
  image: string;
  /** The cover's focal point (`listings.cover_focal_x` / `_y`); absent when it is the center. */
  focus?: PhotoFocus;
}

/**
 * The featured shop.
 *
 * `tagline` is the shop's own words, written by its owner, not copy written about it — which is why
 * a shop with no tagline is skipped rather than given one. Every other field is real or absent:
 * a shop nobody has reviewed has `rating: null`, never a zero that would print as "0.0".
 */
export interface HighlightShop {
  slug: string;
  shopName: string;
  tagline: string;
  identityTags: string[];
  /** Shops carry no location column: this is where their gear ships from, or null. */
  location: string | null;
  /** The member who runs the shop, as the shop page names them. */
  ownerName: string | null;
  avatarUrl: string | null;
  /** The shop's own banner. When null the block leads with the first of `items` instead. */
  bannerImage: string | null;
  /** The mean review score, or null until the shop has a review. */
  rating: number | null;
  reviewCount: number;
  salesCount: number;
  /** Everything the shop has for sale right now, not just the tiles in `items`. */
  listingCount: number;
  /** The year the shop opened on Nessi. */
  sinceYear: number | null;
  /** Its most-watched listings. Never empty when `bannerImage` is null. */
  items: HighlightShopItem[];
}

/** The one Home block with no derivable source: authored prose, stored per shop. */
export interface MakerStory {
  id: string;
  quote: string;
  narrative: string;
  author: string;
  imageUrl: string;
  imageCaption: string | null;
  shopSlug: string;
  shopName: string;
}

/** One merchandised Home row. Present only when stock supports it. */
export interface MerchandisedRow {
  id: 'price-drops' | 'most-watched' | 'under-50';
  eyebrow: string;
  title: string;
  /** Where "See all" goes, or null when no search expresses the row. */
  href: string | null;
  items: { listing: ListingWithPhotos; previousPriceCents?: number }[];
}

import type { ListingWithPhotos } from '@/features/listings/types/listing';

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

/**
 * The highlighted shop.
 *
 * `tagline` is the shop's own words, written by its owner, not copy written about it — which is why
 * a shop with no tagline is skipped rather than given one.
 */
export interface HighlightShop {
  slug: string;
  shopName: string;
  tagline: string;
  identityTags: string[];
  /** Shops carry no location column — this is derived from where their listings are. */
  location: string;
  avatarUrl: string | null;
  /** Guaranteed non-null: the block is skipped when there is no image to run it with. */
  heroImage: string;
  rating: number;
  salesCount: number;
  previewItems: { image: string; price: number }[];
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

/** A sold listing, for the trust signal that things actually move here. */
export interface RecentSale {
  id: string;
  title: string;
  price: number;
  thumbnail: string;
  soldAt: string;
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

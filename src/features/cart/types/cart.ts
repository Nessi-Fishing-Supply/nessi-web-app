import type { Database } from '@/types/database';
import type { Listing, SellerIdentity } from '@/features/listings/types/listing';
import type { ListingPhoto } from '@/features/listings/types/listing-photo';

export type CartItem = Database['public']['Tables']['cart_items']['Row'];

export type CartItemInsert = Omit<
  Database['public']['Tables']['cart_items']['Insert'],
  'id' | 'added_at' | 'expires_at'
>;

/**
 * A checkout hold on the line's listing: `own` (the shopper's own checkout), `other` (someone
 * else's, still running) or null (none, or one whose time is up). Never who holds it.
 */
export type CartHold = 'own' | 'other' | null;

export type CartItemWithListing = CartItem & {
  hold?: CartHold;
  /**
   * One unit's price under the buyer's accepted, unexpired, unused offer for this listing, when
   * it is below the asking price; checkout charges the same. Null or absent: no offer applies.
   */
  offer_price_cents?: number | null;
  listing: Pick<
    Listing,
    | 'title'
    | 'price_cents'
    | 'cover_photo_url'
    | 'cover_focal_x'
    | 'cover_focal_y'
    | 'status'
    | 'seller_id'
    | 'member_id'
    | 'shop_id'
    | 'condition'
    | 'quantity'
    | 'shipping_paid_by'
    | 'shipping_price_cents'
    | 'local_pickup'
    | 'location_city'
    | 'location_state'
  > & {
    listing_photos: ListingPhoto[];
  };
  seller: SellerIdentity | null;
};

export type CartSellerGroup = {
  /** `shop:<id>`, `member:<id>` or `unknown` — the same key `calculateCartTotals` groups by. */
  key: string;
  seller: SellerIdentity | null;
  items: CartItemWithListing[];
  subtotalCents: number;
};

export type GuestCartItem = {
  listingId: string;
  priceAtAdd: number;
  addedAt: string;
  addedFrom?: string;
  /** Units wanted; absent means 1. */
  quantity?: number;
};

export type CartValidationResult = {
  valid: CartItemWithListing[];
  removed: {
    item: CartItemWithListing;
    /** `unavailable`: a block either way with the seller — deliberately not named as one. */
    reason: 'sold' | 'deleted' | 'expired' | 'deactivated' | 'unavailable';
  }[];
  priceChanged: {
    item: CartItemWithListing;
    oldPrice: number;
    newPrice: number;
  }[];
};

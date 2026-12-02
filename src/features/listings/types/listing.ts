import type { Database } from '@/types/database';
import type { ListingPhoto } from './listing-photo';

export type Listing = Database['public']['Tables']['listings']['Row'];

export type ListingInsert = Omit<
  Database['public']['Tables']['listings']['Insert'],
  | 'id'
  | 'created_at'
  | 'updated_at'
  | 'deleted_at'
  | 'view_count'
  | 'favorite_count'
  | 'inquiry_count'
  | 'search_vector'
>;

export type ListingUpdate = Omit<
  Database['public']['Tables']['listings']['Update'],
  | 'id'
  | 'created_at'
  | 'updated_at'
  | 'deleted_at'
  | 'view_count'
  | 'favorite_count'
  | 'inquiry_count'
  | 'search_vector'
>;

export type ListingCondition = Database['public']['Enums']['listing_condition'];

export type ListingCategory = Database['public']['Enums']['listing_category'];

export type ListingStatus = Database['public']['Enums']['listing_status'];

/**
 * Who is selling, reduced to exactly what a card can render: a display name, the profile it links
 * to, an avatar, and — the fact the design system hangs its SHOP pill on — whether that identity is
 * a shop or a member.
 *
 * Discriminated on `kind` rather than shipped as two loose nullable fields, so a call site cannot
 * render a member's name with a SHOP pill beside it by accident.
 *
 * This is deliberately NOT `SellerIdentity` below. That one is the listing detail page's shape and
 * carries `created_at`, `is_seller` and `is_verified` because the seller card reasons about them.
 * The card needs a name, and this is the busiest query in the app, so the card's shape stays small.
 */
export type ListingSeller =
  | { kind: 'member'; name: string; slug: string; avatar_url: string | null }
  | { kind: 'shop'; name: string; slug: string; avatar_url: string | null; is_verified: boolean };

/**
 * `seller` is OPTIONAL, and that is load-bearing rather than lazy.
 *
 * `ListingWithPhotos` is the app's single listing payload type — around 30 modules consume it, and
 * most of the queries behind them (drafts, the seller dashboard, the edit wizard, the cart) have no
 * reason to pay for a join to `members` and `shops`. Making the field required would have forced
 * every one of those queries to fetch a seller they never render. Optional means the queries that
 * feed a card opt in, and every other caller compiles untouched.
 *
 * `undefined` therefore means "this query did not ask"; `null` means "asked, and nobody answered"
 * — a listing whose member row has been deleted. `SellerLine` renders nothing for either.
 */
export type ListingWithPhotos = Listing & {
  listing_photos: ListingPhoto[];
  seller?: ListingSeller | null;
};

/**
 * A row of the seller's own listings manager (`GET /api/listings/seller`). `hold_until` is the end
 * of a buyer's live checkout hold — set only while one is live, so a `reserved` row whose hold has
 * lapsed reads as on sale again before any sweep has run.
 */
export type SellerListing = ListingWithPhotos & { hold_until?: string | null };

export type ListingDraft = Partial<ListingInsert>;

export type SellerProfile = {
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  slug: string;
  created_at: string;
  is_seller: boolean;
  /** Trust stats. Optional because only the listing detail query selects them. */
  average_rating?: number | null;
  review_count?: number;
  total_transactions?: number;
  home_state?: string | null;
};

export type ShopProfile = {
  shop_name: string;
  avatar_url: string | null;
  slug: string;
  created_at: string;
  is_verified: boolean;
  /** Trust stats. Optional because only the listing detail query selects them. */
  average_rating?: number | null;
  review_count?: number;
  total_transactions?: number;
};

export type SellerIdentity =
  | ({ type: 'member' } & SellerProfile)
  | ({ type: 'shop' } & ShopProfile);

/**
 * `Omit<..., 'seller'>` rather than a plain intersection: the detail page's seller is the richer
 * `SellerIdentity`, and intersecting it with the card's `ListingSeller` would produce a property no
 * value can satisfy. The detail page's `seller` is unchanged — it is still `SellerIdentity | null`.
 */
export type ListingDetailData = Omit<ListingWithPhotos, 'seller'> & {
  seller: SellerIdentity | null;
};

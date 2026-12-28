import type { ListingWithPhotos } from './listing';

export type RecommendationContext = 'similar' | 'seller' | 'also_liked' | 'recently_viewed';

/** The signed-in reader, set by the route from the session: their own listings are left out. */
type Viewer = { viewerId?: string | null };

export type SimilarParams = {
  context: 'similar';
  listingId: string;
  category: string;
  condition: string;
  excludeListingId?: string;
} & Viewer;

export type SellerParams = {
  context: 'seller';
  sellerId: string;
  shopId?: string;
  excludeListingId?: string;
} & Viewer;

export type AlsoLikedParams = {
  context: 'also_liked';
  listingIds?: string[];
  userId?: string;
} & Viewer;

/** The listings the reader viewed, in the order given, less their own and ones they bought. */
export type RecentlyViewedParams = {
  context: 'recently_viewed';
  listingIds: string[];
} & Viewer;

export type RecommendationsParams =
  | SimilarParams
  | SellerParams
  | AlsoLikedParams
  | RecentlyViewedParams;

export type RecommendationsResponse = {
  listings: ListingWithPhotos[];
  context: RecommendationContext;
};

import type { Database } from '@/types/database';

export type Review = Database['public']['Tables']['reviews']['Row'];

/** Who a review is about: the shop that sold the item, or the member when no shop did. */
export type ReviewSubjectType = 'member' | 'shop';

/**
 * A review as the public reads it. `reviewer` is null when the buyer has since deleted their
 * account: the review survives and renders as "Former member".
 */
export type PublicReview = Pick<
  Review,
  'id' | 'rating' | 'body' | 'listing_id' | 'listing_title' | 'created_at'
> & {
  reviewer: { first_name: string | null; avatar_url: string | null } | null;
};

export type ReviewsPage = {
  reviews: PublicReview[];
  total: number;
  /** Offset to request the next page from, or null when this page was the last. */
  nextOffset: number | null;
};

/** What the buyer's order panel needs: the review if one exists, and whether one can be left. */
export type OrderReviewState = {
  review: PublicReview | null;
  eligible: boolean;
};

export type CreateReviewInput = {
  order_id: string;
  rating: number;
  body: string | null;
};

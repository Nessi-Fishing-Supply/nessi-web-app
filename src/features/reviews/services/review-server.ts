import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import type {
  CreateReviewInput,
  PublicReview,
  ReviewSubjectType,
  ReviewsPage,
} from '@/features/reviews/types/review';

export const REVIEWS_PAGE_SIZE = 6;
export const REVIEWS_PAGE_SIZE_MAX = 24;

/** The public columns of a review, with the reviewer's first name and avatar. Never a last name. */
const PUBLIC_REVIEW_SELECT =
  'id, rating, body, listing_id, listing_title, created_at, reviewer:members!reviews_reviewer_id_fkey(first_name, avatar_url)';

/** Thrown when the order already has a review (the `reviews_one_per_order` constraint). */
export class ReviewAlreadyExistsError extends Error {
  constructor() {
    super('You have already reviewed this order.');
    this.name = 'ReviewAlreadyExistsError';
  }
}

/** Newest first. Hidden reviews are excluded by RLS, so this is safe for any caller. */
export async function getReviewsForSubjectServer(
  subjectType: ReviewSubjectType,
  subjectId: string,
  { offset = 0, limit = REVIEWS_PAGE_SIZE }: { offset?: number; limit?: number } = {},
): Promise<ReviewsPage> {
  const supabase = await createClient();
  const { data, count, error } = await supabase
    .from('reviews')
    .select(PUBLIC_REVIEW_SELECT, { count: 'exact' })
    .eq('subject_type', subjectType)
    .eq('subject_id', subjectId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error(`Failed to load reviews: ${error.message}`);

  const reviews = (data ?? []) as unknown as PublicReview[];
  const total = count ?? reviews.length;
  const next = offset + reviews.length;

  return { reviews, total, nextOffset: next < total ? next : null };
}

/** The order fields the eligibility rule reads. RLS returns null unless the caller is a party. */
export async function getOrderForReviewServer(
  orderId: string,
): Promise<{ buyer_id: string | null; status: string } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('orders')
    .select('buyer_id, status')
    .eq('id', orderId)
    .maybeSingle();

  if (error) throw new Error(`Failed to load order: ${error.message}`);
  return data;
}

export async function getReviewByOrderServer(orderId: string): Promise<PublicReview | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('reviews')
    .select(PUBLIC_REVIEW_SELECT)
    .eq('order_id', orderId)
    .maybeSingle();

  if (error) throw new Error(`Failed to load review: ${error.message}`);
  return (data as unknown as PublicReview | null) ?? null;
}

/**
 * Insert with the service role. Members have no INSERT grant on `reviews` (a direct API insert
 * skipped moderation), so `POST /api/reviews` is the only way in: it authenticates the reviewer,
 * checks eligibility (`getReviewEligibility`) and runs moderation before calling this. Subject,
 * listing and title are filled by the `reviews_resolve_subject` trigger from the order, never by
 * the caller; `listing_title` is passed only because the generated Insert type marks it required.
 * `created_at` and `is_hidden` are never sent, so they take their defaults.
 */
export async function createReviewServer(
  userId: string,
  input: CreateReviewInput,
): Promise<PublicReview> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('reviews')
    .insert({
      order_id: input.order_id,
      reviewer_id: userId,
      rating: input.rating,
      body: input.body,
      listing_title: '',
      subject_type: 'member',
      subject_id: userId,
    })
    .select(PUBLIC_REVIEW_SELECT)
    .single();

  if (error) {
    if (error.code === '23505') throw new ReviewAlreadyExistsError();
    throw new Error(`Failed to create review: ${error.message}`);
  }

  return data as unknown as PublicReview;
}

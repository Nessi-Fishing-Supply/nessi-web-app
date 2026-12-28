import { get, post } from '@/libs/fetch';
import type {
  CreateReviewInput,
  OrderReviewState,
  PublicReview,
  ReviewSubjectType,
  ReviewsPage,
} from '@/features/reviews/types/review';

export const getReviews = async (
  subjectType: ReviewSubjectType,
  subjectId: string,
  offset: number,
): Promise<ReviewsPage> =>
  get<ReviewsPage>(
    `/api/reviews?subject_type=${subjectType}&subject_id=${encodeURIComponent(subjectId)}&offset=${offset}`,
  );

export const getOrderReview = async (orderId: string): Promise<OrderReviewState> =>
  get<OrderReviewState>(`/api/reviews/order/${encodeURIComponent(orderId)}`);

export const createReview = async (input: CreateReviewInput): Promise<PublicReview> =>
  post<PublicReview>('/api/reviews', input);

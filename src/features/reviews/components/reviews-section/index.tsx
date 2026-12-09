'use client';

import { HiOutlineChatAlt2 } from 'react-icons/hi';
import Button from '@/components/controls/button';
import RatingDisplay from '@/components/indicators/rating-display';
import ReviewCard from '@/features/reviews/components/review-card';
import { useSubjectReviews } from '@/features/reviews/hooks/use-subject-reviews';
import type { ReviewSubjectType, ReviewsPage } from '@/features/reviews/types/review';
import styles from './reviews-section.module.scss';
import { formatCount } from '@/features/shared/utils/format';

interface ReviewsSectionProps {
  subjectType: ReviewSubjectType;
  subjectId: string;
  /** The shop's or member's display name, for the empty state's copy. */
  subjectName: string;
  /** `average_rating` from the subject's row. Kept correct by the reviews trigger. */
  average: number | null;
  count: number;
  /** First page, rendered on the server. */
  initialPage: ReviewsPage;
  /** The viewer is looking at their own profile: the empty state speaks to them, not about them. */
  isOwn?: boolean;
}

/**
 * The readable half of a seller's reputation. Everything here comes from a released order: a
 * review can only be written by the buyer of a completed sale, so the count is a count of real
 * transactions someone bothered to describe.
 */
export default function ReviewsSection({
  subjectType,
  subjectId,
  subjectName,
  average,
  count,
  initialPage,
  isOwn = false,
}: ReviewsSectionProps) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isError } = useSubjectReviews(
    subjectType,
    subjectId,
    initialPage,
  );

  const reviews = data?.pages.flatMap((page) => page.reviews) ?? [];
  const total = data?.pages[0]?.total ?? count;
  const headingId = `reviews-heading-${subjectId}`;

  return (
    <section className={styles.section} aria-labelledby={headingId} id="reviews">
      <div className={styles.header}>
        <h2 id={headingId} className={styles.heading}>
          Reviews
          {total > 0 && <span className={styles.headingCount}> ({formatCount(total)})</span>}
        </h2>
        {total > 0 && average != null && <RatingDisplay average={average} count={total} />}
      </div>

      {reviews.length === 0 ? (
        <div className={styles.empty}>
          <HiOutlineChatAlt2 className={styles.emptyIcon} aria-hidden="true" />
          <p className={styles.emptyTitle}>No reviews yet.</p>
          <p className={styles.emptyText}>
            {isOwn
              ? 'When a buyer accepts an order, they can say how the gear held up. Their words land here.'
              : `Reviews come only from finished sales. Nobody has reviewed ${subjectName} yet, so the listings will have to speak for themselves.`}
          </p>
        </div>
      ) : (
        <>
          <ul className={styles.list}>
            {reviews.map((review) => (
              <li key={review.id}>
                <ReviewCard review={review} />
              </li>
            ))}
          </ul>
          {isError && (
            <p className={styles.error} role="alert">
              Those reviews did not load. Try again in a moment.
            </p>
          )}
          {hasNextPage && (
            <div className={styles.more}>
              <Button
                variant="secondary"
                outline
                onClick={() => void fetchNextPage()}
                loading={isFetchingNextPage}
              >
                Load more reviews
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

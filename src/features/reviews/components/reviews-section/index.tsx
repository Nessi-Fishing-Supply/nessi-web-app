'use client';

import Button from '@/components/controls/button';
import { ReviewsDoodle } from '@/components/media/doodle/reviews';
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
  /**
   * Placement only: a page with its own sticky in-page nav passes the class that carries its
   * sections' shared anchor offset (the storefront's), so "#reviews" stops where its siblings do.
   * Without one the section keeps a small margin under the top bar.
   */
  className?: string;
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
  className,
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
    <section
      className={`${styles.section} ${className ?? styles.anchor}`}
      aria-labelledby={headingId}
      id="reviews"
    >
      <div className={styles.header}>
        {/* The count is said once: by the rating beside the heading ("4.7 across 3 reviews"), or
            in the heading only when there is no average to show it with. */}
        <h2 id={headingId} className={styles.heading}>
          Reviews
          {total > 0 && average == null && (
            <span className={styles.headingCount}> ({formatCount(total)})</span>
          )}
        </h2>
        {total > 0 && average != null && <RatingDisplay average={average} count={total} />}
      </div>

      {reviews.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyIcon} aria-hidden="true">
            <ReviewsDoodle />
          </span>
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
                Load More Reviews
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

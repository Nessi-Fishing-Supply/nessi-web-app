import Avatar from '@/components/controls/avatar';
import ReviewStars from '@/features/reviews/components/review-stars';
import LocalDate from '@/components/indicators/local-date';
import { formatMonthYear } from '@/features/shared/utils/dates';
import type { PublicReview } from '@/features/reviews/types/review';
import styles from './review-card.module.scss';
import { FORMER_MEMBER } from '@/features/members/utils/format-name';

/** Shown when the buyer has since deleted their account. The review and its rating stand. */
export { FORMER_MEMBER };

/** "Dec 2026", in the viewer's zone once mounted. */
export function formatReviewDate(iso: string): string {
  return formatMonthYear(iso);
}

export default function ReviewCard({ review }: { review: PublicReview }) {
  const name = review.reviewer?.first_name?.trim() || FORMER_MEMBER;
  const date = new Date(review.created_at);

  return (
    <article className={styles.card} aria-label={`Review by ${name}`}>
      <header className={styles.header}>
        <Avatar
          size="sm"
          name={name}
          imageUrl={review.reviewer?.avatar_url ?? undefined}
          colorSeed={review.reviewer ? undefined : review.id}
          decorative
        />
        <div className={styles.byline}>
          <span className={styles.name}>{name}</span>
          <LocalDate className={styles.date} value={date} format="monthYear" />
        </div>
        <ReviewStars rating={review.rating} />
      </header>
      {review.body && <p className={styles.body}>{review.body}</p>}
      <p className={styles.item}>
        <span className={styles.itemLabel}>Bought</span> {review.listing_title}
      </p>
    </article>
  );
}

import Avatar from '@/components/controls/avatar';
import ReviewStars from '@/features/reviews/components/review-stars';
import type { PublicReview } from '@/features/reviews/types/review';
import styles from './review-card.module.scss';

/** Shown when the buyer has since deleted their account. The review and its rating stand. */
export const FORMER_MEMBER = 'Former member';

export function formatReviewDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(
    new Date(iso),
  );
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
          <time className={styles.date} dateTime={date.toISOString()}>
            {formatReviewDate(review.created_at)}
          </time>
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

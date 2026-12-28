import { FaRegStar, FaStar } from 'react-icons/fa';
import styles from './review-stars.module.scss';

const SLOTS = [1, 2, 3, 4, 5];

/** One review's whole-star rating. One labeled image, never five announced glyphs. */
export default function ReviewStars({ rating }: { rating: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={`Rated ${rating} out of 5`}>
      {SLOTS.map((slot) =>
        slot <= rating ? (
          <FaStar key={slot} className={styles.filled} aria-hidden="true" />
        ) : (
          <FaRegStar key={slot} className={styles.empty} aria-hidden="true" />
        ),
      )}
    </span>
  );
}

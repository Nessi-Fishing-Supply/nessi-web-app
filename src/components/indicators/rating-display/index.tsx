import React from 'react';
import { FaRegStar, FaStar } from 'react-icons/fa';

import styles from './rating-display.module.scss';
import { formatCount } from '@/features/shared/utils/format';

const MAX_STARS = 5;
const STAR_SLOTS = [0, 1, 2, 3, 4];

interface RatingDisplayProps {
  /** Mean rating on a 1-5 scale. Clamped into range and rendered to one decimal. */
  average: number;
  /** How many reviews the average is drawn from. Anything under 1 renders no stars. */
  count: number;
  /**
   * `md` (default) is the standalone form: 16px stars, the value, then the review count in
   * sentence case ("across 8 reviews"). `sm` is the compact inline form the design system's seller card uses,
   * where the rating sits inside a running 12px line beside other facts about the seller.
   */
  size?: 'sm' | 'md';
  /**
   * Render the design system's "no data" state instead of nothing when there are no reviews.
   *
   * Off by default, because the default has to be safe for a dense surface like a listing card,
   * where a line of explanatory text on every unrated listing is noise. Turn it on where the
   * absence of a rating is itself worth explaining — a seller card or a profile header, where a
   * blank space would otherwise read as a missing element rather than a new seller.
   */
  showEmptyState?: boolean;
  className?: string;
}

/**
 * A star rating that reads its own props.
 *
 * The previous component in this slot hard-coded four filled stars and one outline, ignored the
 * `average` it was handed, and shipped on every listing card in the marketplace. On a C2C
 * marketplace a star rating is a trust signal, so a fabricated one is a correctness bug rather
 * than a cosmetic one. Two rules follow from that and are load-bearing:
 *
 * 1. No reviews means no rating. `count < 1` renders no stars — not an empty five-star row, not
 *    "0.0 (0 reviews)". An empty star row is a weak negative signal about a seller who has simply
 *    not been reviewed yet. By default that means rendering nothing at all; pass `showEmptyState`
 *    for the design system's "New seller — no reviews yet" line, which explains the absence
 *    without inventing a score.
 *
 * 2. Fill to the fraction, never to the nearest star. Rounding 4.6 up to five solid stars
 *    overstates the seller by the same class of claim the placeholder made. An outline row is
 *    painted first and a filled row is clipped over it at `average / 5`, so a partial star is a
 *    partial star.
 *
 * There is no reviews table yet (see docs/superpowers/specs/2026-09-04-seller-reviews-design.md).
 * Nothing in the app should render this until real data exists to pass it.
 */
export default function RatingDisplay({
  average,
  count,
  size = 'md',
  showEmptyState = false,
  className,
}: RatingDisplayProps) {
  const hasRating = Number.isFinite(count) && count >= 1 && Number.isFinite(average);

  if (!hasRating) {
    if (!showEmptyState) return null;
    return (
      <span className={`${styles.root} ${styles[size]} ${styles.empty} ${className ?? ''}`}>
        New seller — no reviews yet
      </span>
    );
  }

  const clamped = Math.min(Math.max(average, 0), MAX_STARS);

  // Rounded to two decimals purely to keep float noise out of the markup: 4.9 / 5 * 100 is
  // 98.00000000000001 in IEEE 754, and that whole string would otherwise land in an inline style
  // on every card. Two decimals is 0.02% of the row — far below one device pixel.
  const fillPercent = Number(((clamped / MAX_STARS) * 100).toFixed(2));
  const value = clamped.toFixed(1);
  const reviewNoun = count === 1 ? 'review' : 'reviews';

  // A row of star glyphs is meaningless to a screen reader, and with the overlay technique there
  // are literally ten of them in the DOM. The wrapper becomes a single labeled image instead, and
  // both glyph rows are hidden so no assistive technology ever walks into them.
  const label = `Rated ${value} out of ${MAX_STARS}, across ${formatCount(count)} ${reviewNoun}`;

  return (
    <span
      className={`${styles.root} ${styles[size]} ${className ?? ''}`}
      role="img"
      aria-label={label}
    >
      <span className={styles.stars}>
        <span className={styles.track} aria-hidden="true">
          {STAR_SLOTS.map((slot) => (
            <FaRegStar key={slot} className={styles.star} />
          ))}
        </span>
        <span className={styles.fill} style={{ width: `${fillPercent}%` }} aria-hidden="true">
          {STAR_SLOTS.map((slot) => (
            <FaStar key={slot} className={styles.star} />
          ))}
        </span>
      </span>
      <span className={styles.value}>{value}</span>
      <span className={styles.count}>
        {size === 'sm' ? `(${formatCount(count)})` : `across ${formatCount(count)} ${reviewNoun}`}
      </span>
    </span>
  );
}

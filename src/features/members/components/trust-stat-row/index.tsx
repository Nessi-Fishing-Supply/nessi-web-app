'use client';

import { HiStar, HiOutlineChatAlt } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import Divider from '@/components/layout/divider';
import styles from './trust-stat-row.module.scss';
import { formatCount } from '@/features/shared/utils/format';

interface TrustStatRowProps {
  sellerName: string;
  avatarUrl?: string;
  rating: number;
  salesCount: number;
  responseTime: string;
  joinedDate: string;
  onMessage?: () => void;
  className?: string;
}

/**
 * Star row.
 *
 * A half star is drawn as GEOMETRY, not as a paler glyph. It used to render a whole star in
 * `--color-accent-300`, which measures 1.88:1 on `--surface-overlay` — under the 3:1 non-text bar
 * of WCAG 1.4.11 — so "half" was told apart from "empty" by a tint nobody could reliably see, and
 * from "full" by nothing but that same tint. Now an empty star is overlaid with a 50%-wide clip of
 * a filled one, so the fraction is carried by shape. That frees the fill color to be
 * `--fill-accent-strong` (accent-700, 4.41:1), the same ink as a solid star rather than a paler
 * one — safe only because the silhouette, not the hue, is now what says "half".
 */
function renderStars(rating: number) {
  const clamped = Math.max(0, Math.min(5, rating));
  const full = Math.floor(clamped);
  const half = clamped - full >= 0.5;
  const empty = 5 - full - (half ? 1 : 0);

  return (
    <span className={styles.stars} aria-label={`${clamped} out of 5 stars`}>
      {Array.from({ length: full }).map((_, i) => (
        <HiStar key={`full-${i}`} className={styles.starFull} aria-hidden="true" />
      ))}
      {half && (
        <span className={styles.halfStar} aria-hidden="true" data-testid="star-half">
          <HiStar className={styles.starEmpty} />
          <span className={styles.halfStarFill}>
            <HiStar className={styles.starHalf} />
          </span>
        </span>
      )}
      {Array.from({ length: empty }).map((_, i) => (
        <HiStar key={`empty-${i}`} className={styles.starEmpty} aria-hidden="true" />
      ))}
    </span>
  );
}

export default function TrustStatRow({
  sellerName,
  avatarUrl,
  rating,
  salesCount,
  responseTime,
  joinedDate,
  onMessage,
  className,
}: TrustStatRowProps) {
  return (
    <div className={`${styles.container} ${className ?? ''}`}>
      <div className={styles.topRow}>
        <Avatar size="lg" name={sellerName} imageUrl={avatarUrl} />
        <div className={styles.identity}>
          <span className={styles.name}>{sellerName}</span>
          <div className={styles.ratingRow}>
            {renderStars(rating)}
            <span className={styles.ratingValue}>{rating.toFixed(1)}</span>
          </div>
        </div>
        {onMessage && (
          <Button
            onClick={onMessage}
            variant="primary"
            ariaLabel={`Message ${sellerName}`}
            icon={<HiOutlineChatAlt aria-hidden="true" />}
            iconPosition="left"
          >
            Message
          </Button>
        )}
      </div>
      <div className={styles.statsRow} role="list">
        <div className={styles.stat} role="listitem">
          <span className={styles.statLabel}>Response time</span>
          <span className={styles.statValue}>{responseTime}</span>
        </div>
        <Divider orientation="vertical" />
        <div className={styles.stat} role="listitem">
          <span className={styles.statLabel}>Joined</span>
          <span className={styles.statValue}>{joinedDate}</span>
        </div>
        <Divider orientation="vertical" />
        <div className={styles.stat} role="listitem">
          <span className={styles.statLabel}>Sales</span>
          <span className={styles.statValue}>{formatCount(salesCount)}</span>
        </div>
      </div>
    </div>
  );
}

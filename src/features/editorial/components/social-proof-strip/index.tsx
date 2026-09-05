'use client';

import { Fragment } from 'react';
import Divider from '@/components/layout/divider';
import { formatPrice } from '@/features/shared/utils/format';
import styles from './social-proof-strip.module.scss';

/**
 * Social Proof Strip — the DS's two proof variants
 * (docs/design/v1/components/extraction.md:387-392).
 *
 * - `stats`: a green-500 band of three figures with vertical rules between them. The rules
 *   are the shared `Divider` in its vertical orientation, not a local hairline.
 * - `activity`: a parchment strip with a pulsing green dot, the DS's own sentence shape
 *   ("Marcus T. in Tennessee just sold…") and a timestamp.
 *
 * The activity sentence says SOLD, not bought. On a marketplace the proof a browser needs is
 * that gear moves, and it is the seller's town that makes it feel local.
 */
interface SocialProofStripProps {
  variant: 'stats' | 'activity';
  stats?: { label: string; value: string }[];
  activity?: {
    /** The seller, as the DS abbreviates them — "Marcus T." */
    userName: string;
    location: string;
    itemName: string;
    /** Cents. Rendered by the shared formatter, so a round price reads "$140". */
    price: number;
    timeAgo: string;
  };
  className?: string;
}

export default function SocialProofStrip({
  variant,
  stats,
  activity,
  className,
}: SocialProofStripProps) {
  if (variant === 'stats' && stats) {
    return (
      <div
        className={`${styles.statsStrip}${className ? ` ${className}` : ''}`}
        role="group"
        aria-label="Marketplace statistics"
      >
        {stats.map((stat, index) => (
          <Fragment key={stat.label}>
            {index > 0 && <Divider orientation="vertical" />}
            <div className={styles.statItem}>
              <span className={styles.statValue}>{stat.value}</span>
              <span className={styles.statLabel}>{stat.label}</span>
            </div>
          </Fragment>
        ))}
      </div>
    );
  }

  if (variant === 'activity' && activity) {
    return (
      <div
        className={`${styles.activityStrip}${className ? ` ${className}` : ''}`}
        aria-live="polite"
        aria-label="Recent activity"
      >
        <span className={styles.pulse} aria-hidden="true" />
        <p className={styles.activityText}>
          <span className={styles.activityUser}>{activity.userName}</span>
          {' in '}
          <span>{activity.location}</span>
          {' just sold '}
          <span className={styles.activityItem}>{activity.itemName}</span>
          {' for '}
          <span className={styles.activityPrice}>{formatPrice(activity.price)}</span>
        </p>
        <span className={styles.activityTime}>{activity.timeAgo}</span>
      </div>
    );
  }

  return null;
}

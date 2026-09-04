import Skeleton, { SkeletonText } from '@/components/indicators/skeleton';

import styles from './listing-skeleton.module.scss';

interface ListingSkeletonProps {
  count?: number;
  /**
   * Announcement for the load. Optional because most callers drop these cards into a grid that
   * already sits inside their own status region; pass it when the caller has none.
   */
  label?: string;
}

export default function ListingSkeleton({ count = 8, label }: ListingSkeletonProps) {
  return (
    <>
      {label ? (
        <span className="sr-only" role="status">
          {label}
        </span>
      ) : null}
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className={styles.card} aria-hidden="true">
          <span className={styles.image}>
            <Skeleton height="100%" />
          </span>
          <div className={styles.content}>
            <SkeletonText />
            <SkeletonText width="50%" />
            <SkeletonText width="35%" size="sm" />
          </div>
        </div>
      ))}
    </>
  );
}

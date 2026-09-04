import Skeleton, {
  SkeletonCircle,
  SkeletonGroup,
  SkeletonText,
} from '@/components/indicators/skeleton';

import styles from './hub-skeleton.module.scss';

export default function HubSkeleton() {
  return (
    <SkeletonGroup label="Loading your dashboard" className={styles.root}>
      <div className={styles.headerRow}>
        <SkeletonCircle size="var(--spacing-900)" />
        <span className={styles.lines}>
          <SkeletonText size="lg" width="60%" />
          <SkeletonText size="md" width="40%" />
        </span>
      </div>
      <div className={styles.grid}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height="var(--spacing-1100)" />
        ))}
      </div>
      <div className={styles.rows}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height="var(--spacing-1000)" />
        ))}
      </div>
    </SkeletonGroup>
  );
}

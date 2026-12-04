import Skeleton, { SkeletonText } from '@/components/indicators/skeleton';

import styles from './order-card-skeleton.module.scss';

interface OrderCardSkeletonProps {
  count?: number;
}

export default function OrderCardSkeleton({ count = 4 }: OrderCardSkeletonProps) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className={styles.card} aria-hidden="true">
          <span className={styles.thumbnail}>
            <Skeleton height="100%" radius="sm" />
          </span>
          <div className={styles.details}>
            <SkeletonText width="70%" />
            <SkeletonText width="45%" size="sm" />
            <SkeletonText width="30%" size="sm" />
          </div>
          <Skeleton height="spacing-600" width="spacing-1000" radius="pill" />
        </div>
      ))}
    </>
  );
}

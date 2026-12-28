import Skeleton, {
  SkeletonCircle,
  SkeletonGroup,
  SkeletonText,
} from '@/components/indicators/skeleton';
import styles from './loading.module.scss';

export default function InviteLoading() {
  return (
    <div className={styles.page}>
      <SkeletonGroup className={styles.card} label="Loading your invite">
        <SkeletonCircle size="thumb-lg" />

        <div className={styles.textGroup}>
          <SkeletonText size="lg" width="60%" />
          <SkeletonText width="80%" />
          <SkeletonText width="40%" />
        </div>

        {/* Stands in for the shared Button, which is a pill at --height-btn-md */}
        <Skeleton height="button" radius="pill" />
      </SkeletonGroup>
    </div>
  );
}

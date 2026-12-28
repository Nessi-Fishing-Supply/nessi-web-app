'use client';

import EmptyState from '@/components/layout/empty-state';
import { FollowingDoodle } from '@/components/media/doodle/following';
import ErrorState from '@/components/indicators/error-state';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import { useFollowing, FollowingCard } from '@/features/follows';

import styles from './following.module.scss';

export default function FollowingPage() {
  const { data: following, isLoading, isError, refetch } = useFollowing();

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.header}>
          <h1 className={styles.heading}>Following</h1>
        </div>
        <SkeletonGroup className={styles.skeletonList} label="Loading your following list">
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i} className={styles.skeletonCard}>
              <Skeleton height="100%" />
            </span>
          ))}
        </SkeletonGroup>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={styles.page}>
        <div className={styles.header}>
          <h1 className={styles.heading}>Following</h1>
        </div>
        <ErrorState
          variant="banner"
          message="Couldn’t load the sellers you follow"
          action={{ label: 'Try Again', onClick: () => refetch() }}
        />
      </div>
    );
  }

  const isEmpty = !following || following.length === 0;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.heading}>Following</h1>
      </div>

      {isEmpty ? (
        <EmptyState
          icon={<FollowingDoodle />}
          message="Not Following Anyone Yet"
          description="Follow a seller whose gear you like. What they list next turns up on your front page."
          ctaLabel="Browse Gear"
          ctaHref="/search"
        />
      ) : (
        <div className={styles.list}>
          {following.map((item) => (
            <FollowingCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

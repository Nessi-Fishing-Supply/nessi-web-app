'use client';

import { useRouter } from 'next/navigation';
import { HiOutlineHeart } from 'react-icons/hi';

import Button from '@/components/controls/button';
import ErrorState from '@/components/indicators/error-state';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import { useFollowing, FollowingCard } from '@/features/follows';

import styles from './following.module.scss';

export default function FollowingPage() {
  const router = useRouter();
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
          message="Failed to load your following list."
          action={{ label: 'Try again', onClick: () => refetch() }}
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
        <div className={styles.empty}>
          <HiOutlineHeart className={styles.emptyIcon} aria-hidden="true" />
          <h2 className={styles.emptyHeading}>Not following anyone yet</h2>
          <p className={styles.emptyText}>
            Follow a seller whose gear you like. What they list next turns up on your front page.
          </p>
          <Button variant="primary" onClick={() => router.push('/search')}>
            Browse gear
          </Button>
        </div>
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

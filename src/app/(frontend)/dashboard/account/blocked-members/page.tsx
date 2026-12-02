'use client';

import { HiOutlineShieldCheck } from 'react-icons/hi';

import ErrorState from '@/components/indicators/error-state';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import BlockedMemberCard from '@/features/blocks/components/blocked-member-card';
import { useBlockedMembers } from '@/features/blocks/hooks/use-blocked-members';

import styles from './blocked-members.module.scss';

export default function BlockedMembersPage() {
  const { data: blockedMembers, isLoading, isError, refetch } = useBlockedMembers();

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.header}>
          <h1 className={styles.heading}>Blocked members</h1>
        </div>
        <SkeletonGroup className={styles.skeletonList} label="Loading your blocked members">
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
          <h1 className={styles.heading}>Blocked members</h1>
        </div>
        <ErrorState
          variant="banner"
          message="Failed to load your blocked members."
          action={{ label: 'Try again', onClick: () => refetch() }}
        />
      </div>
    );
  }

  const isEmpty = !blockedMembers || blockedMembers.length === 0;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.heading}>Blocked members</h1>
      </div>

      {isEmpty ? (
        <div className={styles.empty}>
          <HiOutlineShieldCheck className={styles.emptyIcon} aria-hidden="true" />
          <p className={styles.emptyText}>You haven&apos;t blocked anyone</p>
          <p className={styles.emptyHint}>
            To block someone, open your conversation with them in Messages, tap their name at the
            top, then choose Block. They can no longer message you, see your profile or listings, or
            buy from you. Unblock them here any time.
          </p>
        </div>
      ) : (
        <div className={styles.list}>
          {blockedMembers.map((item) => (
            <BlockedMemberCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

'use client';

import Link from 'next/link';
import { HiChevronLeft } from 'react-icons/hi';

import ErrorState from '@/components/indicators/error-state';
import { ShieldDoodle } from '@/components/media/doodle/shield';
import EmptyState from '@/components/layout/empty-state';
import Skeleton, { SkeletonGroup } from '@/components/indicators/skeleton';
import BlockedMemberCard from '@/features/blocks/components/blocked-member-card';
import { useBlockedMembers } from '@/features/blocks/hooks/use-blocked-members';
import { BLOCK_EFFECT_GENERAL, HOW_TO_BLOCK } from '@/features/blocks/utils/block-copy';

import styles from './blocked-members.module.scss';

export default function BlockedMembersPage() {
  const { data: blockedMembers, isLoading, isError, refetch } = useBlockedMembers();

  // On a phone the shell's bar carries the back control; from lg the page shows its own.
  const header = (
    <header className={styles.header}>
      <Link href="/dashboard/account" className={styles.back}>
        <HiChevronLeft aria-hidden="true" />
        Account Settings
      </Link>
      <h1 className={styles.heading}>Blocked Members</h1>
      <p className={styles.subtitle}>{BLOCK_EFFECT_GENERAL}</p>
    </header>
  );

  if (isLoading) {
    return (
      <div className={styles.page}>
        {header}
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
        {header}
        <ErrorState
          variant="banner"
          message="Couldn’t load your blocked members"
          action={{ label: 'Try Again', onClick: () => refetch() }}
        />
      </div>
    );
  }

  const isEmpty = !blockedMembers || blockedMembers.length === 0;

  return (
    <div className={styles.page}>
      {header}

      {isEmpty ? (
        <div className={styles.card}>
          <EmptyState
            compact
            icon={<ShieldDoodle />}
            message="You Haven't Blocked Anyone"
            description={HOW_TO_BLOCK}
          />
        </div>
      ) : (
        <div className={styles.card}>
          <ul className={styles.list}>
            {blockedMembers.map((item) => (
              <li key={item.id} className={styles.item}>
                <BlockedMemberCard item={item} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

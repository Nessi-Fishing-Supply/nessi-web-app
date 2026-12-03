'use client';

import Link from 'next/link';
import { HiOutlineBell } from 'react-icons/hi';
import ErrorState from '@/components/indicators/error-state';
import { SkeletonCircle, SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import NotificationItem from '@/features/notifications/components/notification-item';
import type { Notification } from '@/features/notifications/types/notification';
import { HUB_ACTIVITY_LIMIT } from '@/features/dashboard/constants';
import styles from './hub-activity.module.scss';

interface HubActivityProps {
  notifications: Notification[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  /**
   * Acting as a shop: the rows are the shop's (see `shopActivity`), the empty state speaks for the
   * shop, and there is no "See all", whose page lists the member's own notifications.
   */
  shopName?: string;
}

export default function HubActivity({
  notifications,
  isLoading,
  isError,
  onRetry,
  shopName,
}: HubActivityProps) {
  const isShop = shopName !== undefined;
  const rows = notifications.slice(0, HUB_ACTIVITY_LIMIT);

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <h2 className={styles.title}>Activity</h2>
        {!isShop && (
          <Link href="/dashboard/notifications" className={styles.seeAll}>
            See all
          </Link>
        )}
      </div>

      {isError ? (
        <ErrorState
          variant="banner"
          message="Couldn’t load your activity"
          action={{ label: 'Try again', onClick: onRetry }}
        />
      ) : isLoading ? (
        <SkeletonGroup label="Loading your activity" className={styles.skeleton}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.skeletonRow}>
              <SkeletonCircle size="var(--spacing-800)" />
              <span className={styles.skeletonLines}>
                <SkeletonText size="md" width="70%" />
                <SkeletonText size="sm" width="45%" />
              </span>
            </div>
          ))}
        </SkeletonGroup>
      ) : rows.length === 0 ? (
        <div className={styles.empty}>
          <HiOutlineBell className={styles.emptyIcon} aria-hidden="true" />
          <p className={styles.emptyTitle}>No activity yet</p>
          <p className={styles.emptyDescription}>
            {isShop
              ? `Sales and offers for ${shopName || 'this shop'} will show up here.`
              : 'Offers, messages, and order updates will show up here.'}
          </p>
        </div>
      ) : (
        <ul className={styles.list}>
          {rows.map((n) => (
            <li key={n.id}>
              <NotificationItem notification={n} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

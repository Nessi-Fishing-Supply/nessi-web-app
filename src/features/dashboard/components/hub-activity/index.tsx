'use client';

import Link from 'next/link';
import ErrorState from '@/components/indicators/error-state';
import { BellDoodle } from '@/components/media/doodle/bell';
import EmptyState from '@/components/layout/empty-state';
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
            See All
          </Link>
        )}
      </div>

      {isError ? (
        <ErrorState
          variant="banner"
          message="Couldn’t load your activity"
          action={{ label: 'Try Again', onClick: onRetry }}
        />
      ) : isLoading ? (
        <SkeletonGroup label="Loading your activity" className={styles.skeleton}>
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.skeletonRow}>
              <SkeletonCircle size="md" />
              <span className={styles.skeletonLines}>
                <SkeletonText size="md" width="70%" />
                <SkeletonText size="sm" width="45%" />
              </span>
            </div>
          ))}
        </SkeletonGroup>
      ) : rows.length === 0 ? (
        <EmptyState
          compact
          headingLevel={3}
          className={styles.empty}
          icon={<BellDoodle />}
          message="No Activity Yet"
          description={
            isShop
              ? `Sales and offers for ${shopName || 'this shop'} will show up here.`
              : 'Offers, messages, and order updates will show up here.'
          }
        />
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

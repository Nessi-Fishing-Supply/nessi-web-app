'use client';

import { useState } from 'react';
import { HiCheckCircle } from 'react-icons/hi';
import ErrorState from '@/components/indicators/error-state';
import { useAuth } from '@/features/auth/context';
import NotificationItem from '@/features/notifications/components/notification-item';
import { NOTIFICATIONS_PAGE_SIZE } from '@/features/notifications/constants';
import { useMarkAllNotificationsRead } from '@/features/notifications/hooks/use-mark-all-notifications-read';
import { useNotifications } from '@/features/notifications/hooks/use-notifications';
import styles from './notifications-page.module.scss';

const SKELETON_ROWS = 6;

export default function NotificationsPage() {
  const { isAuthenticated } = useAuth();
  // Grows by NOTIFICATIONS_PAGE_SIZE per "Load more" (Task 5.6); each value is its own cache entry
  const [limit] = useState(NOTIFICATIONS_PAGE_SIZE);
  const { data, isPending, isError, refetch } = useNotifications(limit, isAuthenticated);
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = data?.notifications ?? [];
  const hasUnread = notifications.some((n) => !n.is_read);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.heading}>Notifications</h1>
        {hasUnread && (
          <button
            type="button"
            className={styles.markAllRead}
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
            aria-busy={markAllRead.isPending}
          >
            Mark all as read
          </button>
        )}
      </div>

      {isError ? (
        <ErrorState
          variant="banner"
          message="Something went wrong loading your notifications"
          action={{ label: 'Retry', onClick: () => refetch() }}
        />
      ) : isPending ? (
        <div className={styles.list} role="status" aria-busy="true">
          <span className="sr-only">Loading your notifications</span>
          {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
            <div key={i} className={styles.skeletonRow} aria-hidden="true">
              <span className={styles.skeletonCircle} />
              <span className={styles.skeletonBody}>
                <span className={styles.skeletonTitle} />
                <span className={styles.skeletonBodyLine} />
              </span>
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className={styles.empty}>
          <HiCheckCircle className={styles.emptyIcon} aria-hidden="true" />
          <h2 className={styles.emptyHeading}>All caught up</h2>
          <p className={styles.emptyText}>
            New activity on your listings, offers and orders will show up here.
          </p>
        </div>
      ) : (
        <ul className={styles.list}>
          {notifications.map((notification) => (
            <li key={notification.id}>
              <NotificationItem notification={notification} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

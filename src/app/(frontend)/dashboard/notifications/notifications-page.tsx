'use client';

import { useState } from 'react';
import { HiCheckCircle } from 'react-icons/hi';
import Button from '@/components/controls/button';
import ErrorState from '@/components/indicators/error-state';
import { useAuth } from '@/features/auth/context';
import NotificationItem from '@/features/notifications/components/notification-item';
import { NOTIFICATIONS_MAX, NOTIFICATIONS_PAGE_SIZE } from '@/features/notifications/constants';
import { useMarkAllNotificationsRead } from '@/features/notifications/hooks/use-mark-all-notifications-read';
import { useNotifications } from '@/features/notifications/hooks/use-notifications';
import styles from './notifications-page.module.scss';

const SKELETON_ROWS = 6;

export default function NotificationsPage() {
  const { isAuthenticated } = useAuth();
  // Grows by NOTIFICATIONS_PAGE_SIZE per "Load more"; each value is its own cache entry
  // (['notifications','list',limit]) so the mark-read updaters keep working on every page size.
  const [limit, setLimit] = useState(NOTIFICATIONS_PAGE_SIZE);
  const { data, isPending, isError, isFetching, refetch } = useNotifications(
    limit,
    isAuthenticated,
  );
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = data?.notifications ?? [];
  const total = data?.total ?? 0;
  const hasUnread = notifications.some((n) => !n.is_read);
  // The API serves at most NOTIFICATIONS_MAX rows; once we show that many, say so instead of offering more
  const atCap = notifications.length >= NOTIFICATIONS_MAX;
  const canLoadMore = !atCap && total > notifications.length && limit < NOTIFICATIONS_MAX;

  function handleLoadMore() {
    setLimit((current) => Math.min(current + NOTIFICATIONS_PAGE_SIZE, NOTIFICATIONS_MAX));
  }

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
        <>
          <ul className={styles.list}>
            {notifications.map((notification) => (
              <li key={notification.id}>
                <NotificationItem notification={notification} />
              </li>
            ))}
          </ul>
          {(canLoadMore || atCap) && (
            <div className={styles.footer}>
              {canLoadMore && (
                <Button style="secondary" outline onClick={handleLoadMore} loading={isFetching}>
                  Load more
                </Button>
              )}
              {atCap && (
                <p className={styles.capNote}>
                  Showing your latest {NOTIFICATIONS_MAX} notifications
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

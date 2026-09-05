'use client';

import { useState } from 'react';
import { HiOutlineCheckCircle } from 'react-icons/hi';
import Pagination from '@/components/controls/pagination';
import ErrorState from '@/components/indicators/error-state';
import { SkeletonCircle, SkeletonGroup, SkeletonText } from '@/components/indicators/skeleton';
import EmptyState from '@/components/layout/empty-state';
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
        <SkeletonGroup label="Loading your notifications" className={styles.list}>
          {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
            <div key={i} className={styles.skeletonRow}>
              <SkeletonCircle size="var(--height-btn-sm)" />
              <span className={styles.skeletonBody}>
                <SkeletonText width="60%" size="sm" />
                <SkeletonText width="90%" size="sm" />
              </span>
            </div>
          ))}
        </SkeletonGroup>
      ) : notifications.length === 0 ? (
        <EmptyState
          className={styles.empty}
          icon={<HiOutlineCheckCircle />}
          message="All caught up"
          description="New activity on your listings, offers and orders will show up here."
        />
      ) : (
        <>
          {/* The counter is deliberately not fed here: the API caps at NOTIFICATIONS_MAX rows, so
              "Showing 100 of 150" would promise fifty notifications that will never arrive. The
              cap note below says the honest version instead. */}
          <Pagination onLoadMore={handleLoadMore} hasMore={canLoadMore} isLoading={isFetching}>
            <ul className={styles.list}>
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <NotificationItem notification={notification} />
                </li>
              ))}
            </ul>
          </Pagination>
          {atCap && (
            <p className={styles.capNote}>Showing your latest {NOTIFICATIONS_MAX} notifications</p>
          )}
        </>
      )}
    </div>
  );
}

'use client';

import React from 'react';
import DateTimeDisplay from '@/components/indicators/date-time-display';
import {
  getNotificationConfig,
  type NotificationRowType,
} from '@/features/notifications/utils/notification-config';
import styles from './notification-row.module.scss';

interface NotificationRowProps {
  /** A canonical `NotificationType`, or one of the design system's short aliases ("sale"). */
  type: NotificationRowType;
  title: string | null;
  description?: string | null;
  /** ISO string straight off the row, or a Date. The shared clock parses both. */
  timestamp: Date | string;
  isRead: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * The one notification row in the app. Both the activity hub and the notifications page render
 * this — there is deliberately no second implementation, and no private timestamp formatter:
 * relative time is `DateTimeDisplay`'s job, so "5 minutes ago" reads the same here as it does on
 * a listing card.
 */
const NotificationRow: React.FC<NotificationRowProps> = ({
  type,
  title,
  description,
  timestamp,
  isRead,
  onClick,
  className,
}) => {
  const { Icon, label, colorClass } = getNotificationConfig(type);

  const rootClassName = [styles.root, isRead ? '' : styles.unread, className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={rootClassName} onClick={onClick}>
      {/*
        The accessible name is composed from the row's own content rather than an aria-label, so a
        screen reader hears the timestamp too. An aria-label would have to re-derive "5 minutes ago"
        by hand, which is the duplicate formatter this component exists to delete.
      */}
      <span className="sr-only">{`${label} notification, ${isRead ? 'read' : 'unread'}.`}</span>
      <span className={`${styles.iconCircle} ${styles[colorClass] ?? ''}`}>
        <Icon className={styles.icon} aria-hidden="true" />
      </span>
      <span className={styles.body}>
        <span className={`${styles.title} ${isRead ? '' : styles.titleUnread}`}>{title}</span>
        {description ? <span className={styles.description}>{description}</span> : null}
      </span>
      <span className={styles.meta}>
        <DateTimeDisplay format="relative" date={timestamp} className={styles.timestamp} />
        {!isRead && <span className={styles.dot} aria-hidden="true" />}
      </span>
    </button>
  );
};

export default NotificationRow;

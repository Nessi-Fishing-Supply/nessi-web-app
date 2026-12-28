'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import NotificationRow from '@/components/indicators/notification-row';
import { useMarkNotificationRead } from '@/features/notifications/hooks/use-mark-notification-read';
import type { Notification } from '@/features/notifications/types/notification';

interface NotificationItemProps {
  notification: Notification;
}

/**
 * A notification row wired to the notifications domain: marks itself read on tap and follows the
 * notification's link. All presentation lives in the shared `NotificationRow` — this file used to
 * carry a byte-for-byte copy of the row's markup, styles and timestamp formatter.
 */
const NotificationItem: React.FC<NotificationItemProps> = ({ notification }) => {
  const router = useRouter();
  const { mutate: markAsRead } = useMarkNotificationRead();

  const handleClick = () => {
    if (!notification.is_read) {
      markAsRead(notification.id);
    }
    if (notification.link) {
      router.push(notification.link);
    }
  };

  return (
    <NotificationRow
      type={notification.type}
      title={notification.title}
      description={notification.body}
      timestamp={notification.created_at}
      isRead={notification.is_read}
      onClick={handleClick}
    />
  );
};

export default NotificationItem;

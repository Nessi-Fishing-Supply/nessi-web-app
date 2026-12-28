import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getNotifications } from '@/features/notifications/services/notifications';
import {
  NOTIFICATIONS_MAX,
  NOTIFICATIONS_PAGE_SIZE,
  notificationsListKey,
} from '@/features/notifications/constants';

/**
 * Latest `limit` notifications from offset 0. Key: ['notifications', 'list', limit] — one entry per limit, each
 * holding a full NotificationsResponse so the mark-read hooks can patch every entry by prefix.
 */
export function useNotifications(limit = NOTIFICATIONS_PAGE_SIZE, enabled = true) {
  const clampedLimit = Math.min(limit, NOTIFICATIONS_MAX);
  return useQuery({
    queryKey: notificationsListKey(clampedLimit),
    queryFn: () => getNotifications(clampedLimit),
    enabled,
    // The notifications page grows `limit` in place; keep the current rows on screen
    // while the larger page loads instead of flashing the skeleton.
    placeholderData: keepPreviousData,
  });
}

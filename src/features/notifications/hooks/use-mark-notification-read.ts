import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markAsRead } from '@/features/notifications/services/notifications';
import {
  NOTIFICATIONS_LIST_KEY_PREFIX,
  NOTIFICATIONS_UNREAD_KEY,
} from '@/features/notifications/constants';
import type { NotificationsResponse } from '@/features/notifications/types/notification';

// Covers every notifications entry — list pages AND ['notifications', 'unread-count'] — by prefix.
const NOTIFICATIONS_PREFIX = ['notifications'] as const;

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) => markAsRead(notificationId),
    onMutate: async (notificationId: string) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_PREFIX });

      // Snapshot every list entry (['notifications','list',<limit>]) so each can be restored on error
      const previousLists = queryClient.getQueriesData<NotificationsResponse>({
        queryKey: NOTIFICATIONS_LIST_KEY_PREFIX,
      });
      const previousCount = queryClient.getQueryData<{ count: number }>(NOTIFICATIONS_UNREAD_KEY);

      queryClient.setQueriesData<NotificationsResponse>(
        { queryKey: NOTIFICATIONS_LIST_KEY_PREFIX },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            notifications: old.notifications.map((n) =>
              n.id === notificationId ? { ...n, is_read: true } : n,
            ),
          };
        },
      );

      queryClient.setQueryData<{ count: number }>(NOTIFICATIONS_UNREAD_KEY, (old) => {
        if (!old) return old;
        return { count: Math.max(0, old.count - 1) };
      });

      return { previousLists, previousCount };
    },
    onError: (_error, _notificationId, context) => {
      context?.previousLists.forEach(([key, data]) => {
        if (data !== undefined) queryClient.setQueryData(key, data);
      });
      if (context?.previousCount !== undefined) {
        queryClient.setQueryData(NOTIFICATIONS_UNREAD_KEY, context.previousCount);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_PREFIX });
    },
  });
}

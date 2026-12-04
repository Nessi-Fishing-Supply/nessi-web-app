import type { Metadata } from 'next';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getServerUser } from '@/features/auth/services/server-user';
import { getNotificationsServer } from '@/features/notifications/services/notifications-server';
import { NOTIFICATIONS_PAGE_SIZE, notificationsListKey } from '@/features/notifications/constants';
import { makeServerQueryClient } from '@/libs/query-client-server';
import NotificationsPage from './notifications-page';

export const metadata: Metadata = { title: 'Notifications' };

/**
 * The first page of notifications arrives with the HTML: the same function `GET
 * /api/notifications` calls, under the key `useNotifications(NOTIFICATIONS_PAGE_SIZE)` reads.
 * Notifications belong to the member whatever context they act in, so this needs no context
 * check. User-scoped client (RLS: `notifications_select_own`), per-request cache only.
 */
export default async function Page() {
  const user = await getServerUser();
  const queryClient = makeServerQueryClient();
  if (user) {
    await queryClient.prefetchQuery({
      queryKey: notificationsListKey(NOTIFICATIONS_PAGE_SIZE),
      queryFn: () => getNotificationsServer(user.id, NOTIFICATIONS_PAGE_SIZE, 0),
    });
  }
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <NotificationsPage />
    </HydrationBoundary>
  );
}

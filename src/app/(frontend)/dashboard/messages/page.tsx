import { Suspense } from 'react';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getServerUser } from '@/features/auth/services/server-user';
import { getThreadsServer } from '@/features/messaging/services/messaging-server';
import { threadsListKey } from '@/features/messaging/utils/threads-key';
import { makeServerQueryClient } from '@/libs/query-client-server';
import MessagesPage from './messages-page';

/**
 * The member's inbox arrives with the page (audit P-2: phone LCP 5.67 s waited on the session and
 * then the thread list). Prefetched for the member context only, under the context-keyed key
 * `useThreads` reads: a browser acting as a shop computes a different key and fetches its own.
 */
export default async function DashboardMessagesPage() {
  const queryClient = makeServerQueryClient();
  const user = await getServerUser();
  if (user) {
    await queryClient.prefetchQuery({
      queryKey: threadsListKey(undefined, 'member'),
      queryFn: () => getThreadsServer(user.id, undefined, { type: 'member' }),
    });
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense>
        <MessagesPage />
      </Suspense>
    </HydrationBoundary>
  );
}

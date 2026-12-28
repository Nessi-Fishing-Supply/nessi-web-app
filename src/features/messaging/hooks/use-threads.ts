import { useQuery } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import { getThreads } from '@/features/messaging/services/messaging';
import { threadsListKey } from '@/features/messaging/utils/threads-key';
import type { ThreadType } from '@/features/messaging/types/thread';

/**
 * The inbox for the identity being acted as. The route answers per `X-Nessi-Context`, so the key
 * carries the context too: the inbox page prefetches the member's threads on the server (it
 * cannot know a shop context, which lives in localStorage), and a browser acting as a shop must
 * never find those under its own key. Every invalidation is by the `['messages', 'threads']`
 * prefix, so it still reaches every entry.
 */
export function useThreads(type?: ThreadType) {
  const activeContext = useContextStore.use.activeContext();
  const contextKey = activeContext.type === 'shop' ? `shop:${activeContext.shopId}` : 'member';
  return useQuery({
    queryKey: threadsListKey(type, contextKey),
    queryFn: () => getThreads(type),
  });
}

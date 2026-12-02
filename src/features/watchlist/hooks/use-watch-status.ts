import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context';
import { getWatchedListingIds } from '@/features/watchlist/services/watchlist';
import type { WatchStatus } from '@/features/watchlist/types/watcher';

/**
 * The member's watched listing ids — ONE request, shared by every card on the page. Each card
 * derives its own heart from it with `select`, and `useWatchToggle` edits it optimistically.
 * (It used to be one `GET /api/watchlist/<id>` per card: dozens per page.)
 */
export const watchedIdsKey = (userId: string | undefined) =>
  ['watchlist', 'ids', userId ?? null] as const;

export function useWatchStatus(listingId: string | undefined) {
  const { user } = useAuth();

  return useQuery<string[], Error, WatchStatus>({
    queryKey: watchedIdsKey(user?.id),
    queryFn: getWatchedListingIds,
    // The route requires a session — guests would only get 401s
    enabled: !!listingId && !!user?.id,
    select: (ids) => ({ is_watching: !!listingId && ids.includes(listingId) }),
  });
}

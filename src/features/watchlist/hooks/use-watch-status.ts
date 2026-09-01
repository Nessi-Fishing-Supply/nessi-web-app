import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context';
import { getWatchStatus } from '@/features/watchlist/services/watchlist';
import type { WatchStatus } from '@/features/watchlist/types/watcher';

export function useWatchStatus(listingId: string | undefined) {
  const { user } = useAuth();

  return useQuery<WatchStatus>({
    queryKey: ['watchlist', 'status', listingId],
    queryFn: () => getWatchStatus(listingId!),
    // /api/watchlist/{id} requires a session — guests would only get 401s (retried 3x per card)
    enabled: !!listingId && !!user?.id,
  });
}

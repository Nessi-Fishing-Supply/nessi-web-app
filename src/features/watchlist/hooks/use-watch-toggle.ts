import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context';
import { FetchError } from '@/libs/fetch-error';
import { watchListing, unwatchListing } from '@/features/watchlist/services/watchlist';
import { watchedIdsKey } from '@/features/watchlist/hooks/use-watch-status';

type UseWatchToggleOptions = {
  listingId: string;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
};

export function useWatchToggle({ listingId, onSuccess, onError }: UseWatchToggleOptions) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const idsKey = watchedIdsKey(user?.id);

  return useMutation({
    mutationFn: async (isCurrentlyWatching: boolean) => {
      if (isCurrentlyWatching) {
        return unwatchListing(listingId);
      }
      return watchListing(listingId);
    },
    onMutate: async (isCurrentlyWatching: boolean) => {
      await queryClient.cancelQueries({ queryKey: idsKey });

      const previousIds = queryClient.getQueryData<string[]>(idsKey);

      // Every card reads the same list, so editing it flips this card's heart at once.
      queryClient.setQueryData<string[]>(idsKey, (ids = []) =>
        isCurrentlyWatching
          ? ids.filter((id) => id !== listingId)
          : ids.includes(listingId)
            ? ids
            : [...ids, listingId],
      );

      return { previousIds };
    },
    onError: (error, _isCurrentlyWatching, context) => {
      // 409/404 means the server is already in the desired state — no rollback needed
      if (error instanceof FetchError && (error.status === 409 || error.status === 404)) {
        onSuccess?.();
        return;
      }

      if (context?.previousIds !== undefined) {
        queryClient.setQueryData(idsKey, context.previousIds);
      }

      onError?.(error instanceof Error ? error : new Error('Failed to toggle watch'));
    },
    onSuccess: () => {
      onSuccess?.();
    },
    onSettled: () => {
      // Also refreshes the ids list (['watchlist', 'ids', …]) and the Saved page.
      queryClient.invalidateQueries({ queryKey: ['watchlist'] });
    },
  });
}

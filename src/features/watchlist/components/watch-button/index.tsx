'use client';

import { useCallback } from 'react';
import { FaHeart, FaRegHeart } from 'react-icons/fa';
import { useAuth } from '@/features/auth/context';
import { useToast } from '@/components/indicators/toast/context';
import { getWatchStatus } from '@/features/watchlist/services/watchlist';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { useWatchStatus } from '@/features/watchlist/hooks/use-watch-status';
import { useWatchToggle } from '@/features/watchlist/hooks/use-watch-toggle';
import styles from './watch-button.module.scss';

interface WatchButtonProps {
  listingId: string;
  /** Named in the sign-in gate when a guest taps Save ("Sign in to save Shimano Stella"). */
  listingTitle?: string;
  className?: string;
}

export default function WatchButton({ listingId, listingTitle, className }: WatchButtonProps) {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const { data: statusData, isLoading: isStatusLoading } = useWatchStatus(listingId);
  const isWatching = statusData?.is_watching ?? false;

  const { mutate, isPending } = useWatchToggle({
    listingId,
    onError: () => {
      showToast({
        type: 'error',
        message: 'Something went wrong',
        description: 'Please try again.',
      });
    },
  });

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();

      if (!isAuthenticated) {
        // The sign-in dialog is the gate; once signed in the listing is saved, unless it already
        // was (a returning member may have saved it on another device).
        useAuthModalStore.getState().openLogin({
          reason: 'save-listing',
          subject: listingTitle ?? null,
          continueWith: {
            kind: 'run',
            run: () => {
              getWatchStatus(listingId)
                .then((status) => {
                  if (status.is_watching) return;
                  mutate(false);
                  showToast({
                    type: 'success',
                    message: 'Added to Watchlist',
                    description: "We'll tell you if the price drops.",
                  });
                })
                .catch(() => {
                  showToast({
                    type: 'error',
                    message: 'Something went wrong',
                    description: 'Please try again.',
                  });
                });
            },
          },
        });
        return;
      }

      const wasWatching = isWatching;
      mutate(isWatching);

      if (wasWatching) {
        showToast({
          type: 'success',
          message: 'Removed from Watchlist',
          description: 'You will no longer receive alerts.',
        });
      } else {
        showToast({
          type: 'success',
          message: 'Added to Watchlist',
          description: "We'll tell you if the price drops.",
        });
      }
    },
    [isAuthenticated, isWatching, listingId, listingTitle, mutate, showToast],
  );

  const isDisabled = isPending || isStatusLoading;
  const ariaLabel = isWatching ? 'Remove from watchlist' : 'Add to watchlist';

  return (
    <button
      type="button"
      className={[styles.button, isWatching && styles.watched, className].filter(Boolean).join(' ')}
      onClick={handleClick}
      disabled={isDisabled}
      aria-label={ariaLabel}
      aria-pressed={isWatching}
      aria-busy={isPending}
    >
      {isWatching ? (
        <FaHeart className={styles.icon} aria-hidden="true" />
      ) : (
        <FaRegHeart className={styles.icon} aria-hidden="true" />
      )}
    </button>
  );
}

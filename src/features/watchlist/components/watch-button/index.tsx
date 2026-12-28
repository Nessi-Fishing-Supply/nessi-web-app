'use client';

import { useCallback } from 'react';
import { FaHeart, FaRegHeart } from 'react-icons/fa';
import { useMemberAction } from '@/features/auth/hooks/use-member-action';
import { useToast } from '@/components/indicators/toast/context';
import { getWatchStatus } from '@/features/watchlist/services/watchlist';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { useWatchStatus } from '@/features/watchlist/hooks/use-watch-status';
import { useWatchToggle } from '@/features/watchlist/hooks/use-watch-toggle';
import { earlyActionKey, useEarlyAction } from '@/features/shell/early-actions/use-early-action';
import styles from './watch-button.module.scss';

interface WatchButtonProps {
  listingId: string;
  /** Named in the sign-in gate when a guest taps Save ("Sign in to save Shimano Stella"). */
  listingTitle?: string;
  className?: string;
}

export default function WatchButton({ listingId, listingTitle, className }: WatchButtonProps) {
  const memberAction = useMemberAction();
  const { showToast } = useToast();

  const { data: statusData, isLoading: isStatusLoading } = useWatchStatus(listingId);
  const isWatching = statusData?.is_watching ?? false;

  const { mutate, isPending } = useWatchToggle({
    listingId,
    onError: () => {
      showToast({
        type: 'error',
        message: 'Couldn’t update Saved',
        description: 'Check your connection and try again.',
      });
    },
  });

  // Save unless the server says it is already saved. Used after sign-in and for a tap that came
  // before the session was known, when this render never had the member's saved state.
  const saveUnlessSaved = useCallback(() => {
    getWatchStatus(listingId)
      .then((status) => {
        if (status.is_watching) return;
        mutate(false);
        showToast({
          type: 'success',
          message: 'Saved',
          description: "We'll tell you if the price drops.",
        });
      })
      .catch(() => {
        showToast({
          type: 'error',
          message: 'Couldn’t save this listing',
          description: 'Check your connection and try again.',
        });
      });
  }, [listingId, mutate, showToast]);

  // The sign-in dialog is the gate; once signed in the listing is saved, unless it already was (a
  // returning member may have saved it on another device).
  const openSaveGate = useCallback(
    () =>
      useAuthModalStore.getState().openLogin({
        reason: 'save-listing',
        subject: listingTitle ?? null,
        continueWith: { kind: 'run', run: () => saveUnlessSaved() },
      }),
    [listingTitle, saveUnlessSaved],
  );

  // A tap made before the page was interactive (src/features/shell/early-actions) replays as
  // "save unless already saved", never as a toggle: the heart the shopper tapped was empty.
  const early = useEarlyAction(earlyActionKey('save', listingId), () =>
    memberAction.run({ member: () => saveUnlessSaved(), guest: openSaveGate }),
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      early.discard();
      // Busy or still loading: the press is ignored rather than the button disabled, so a
      // keyboard user's focus stays on it (audit A-S1).
      if (isPending || isStatusLoading) return;

      memberAction.run({
        member: (_userId, { deferred }) => {
          if (deferred) {
            saveUnlessSaved();
            return;
          }
          const wasWatching = isWatching;
          mutate(isWatching);
          if (wasWatching) {
            showToast({
              type: 'success',
              message: 'Removed from Saved',
              description: 'You will no longer receive alerts.',
            });
          } else {
            showToast({
              type: 'success',
              message: 'Saved',
              description: "We'll tell you if the price drops.",
            });
          }
        },
        guest: openSaveGate,
      });
    },
    [
      early,
      isPending,
      isStatusLoading,
      isWatching,
      memberAction,
      mutate,
      openSaveGate,
      saveUnlessSaved,
      showToast,
    ],
  );

  const isInert = isPending || isStatusLoading;
  // One constant name that says which listing; `aria-pressed` carries saved / not saved. A grid of
  // cards used to read as forty identical "Save" buttons, and the saved state renamed itself to
  // "Remove from Saved, pressed" (audit A-M9).
  const ariaLabel = listingTitle ? `Save ${listingTitle}` : 'Save';

  return (
    <button
      type="button"
      className={[styles.button, isWatching && styles.watched, className].filter(Boolean).join(' ')}
      onClick={handleClick}
      aria-disabled={isInert || undefined}
      aria-label={ariaLabel}
      aria-pressed={isWatching}
      aria-busy={isPending || memberAction.busy}
      {...early.earlyActionProps}
    >
      {isWatching ? (
        <FaHeart className={styles.icon} aria-hidden="true" />
      ) : (
        <FaRegHeart className={styles.icon} aria-hidden="true" />
      )}
    </button>
  );
}

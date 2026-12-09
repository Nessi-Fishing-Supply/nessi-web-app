'use client';

import { endSentence } from '@/features/shared/utils/sentence';
import { useCallback } from 'react';
import { useMemberAction } from '@/features/auth/hooks/use-member-action';
import { useToast } from '@/components/indicators/toast/context';
import { getFollowStatus } from '@/features/follows/services/follow';
import { useFollowStatus } from '@/features/follows/hooks/use-follow-status';
import { useFollowerCount } from '@/features/follows/hooks/use-follower-count';
import { useFollowToggle } from '@/features/follows/hooks/use-follow-toggle';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import type { FollowButtonProps } from '@/features/follows/types/follow-button';

import styles from './follow-button.module.scss';
import { formatCount } from '@/features/shared/utils/format';

export default function FollowButton({
  targetType,
  targetId,
  targetName,
  initialFollowerCount,
  size = 'md',
  showCount = true,
  className,
}: FollowButtonProps) {
  const memberAction = useMemberAction();
  const { showToast } = useToast();

  const { data: statusData, isLoading: isStatusLoading } = useFollowStatus(targetType, targetId);
  const { data: countData } = useFollowerCount(targetType, targetId);

  const isFollowing = statusData?.is_following ?? false;
  const followerCount = countData?.count ?? initialFollowerCount;

  const { mutate, isPending } = useFollowToggle({
    targetType,
    targetId,
    onError: () => {
      showToast({
        message: 'Couldn’t update who you follow',
        description: 'Check your connection and try again.',
        type: 'error',
      });
    },
  });

  // Follow unless the server says it already is. Used after sign-in and for a tap that came
  // before the session was known, when this render never had the member's follow state.
  const followUnlessFollowing = useCallback(() => {
    getFollowStatus(targetType, targetId)
      .then((status) => {
        if (status.is_following) return;
        mutate(false);
        showToast({
          message: 'Following',
          description: endSentence(`You are now following ${targetName}`),
          type: 'success',
        });
      })
      .catch(() => {
        showToast({
          message: 'Couldn’t follow this seller',
          description: 'Check your connection and try again.',
          type: 'error',
        });
      });
  }, [mutate, showToast, targetName, targetType, targetId]);

  const handleClick = useCallback(() => {
    memberAction.run({
      member: (_userId, { deferred }) => {
        if (deferred) {
          followUnlessFollowing();
          return;
        }
        const wasFollowing = isFollowing;
        mutate(isFollowing);
        if (wasFollowing) {
          showToast({
            message: 'Unfollowed',
            description: endSentence(`You unfollowed ${targetName}`),
            type: 'success',
          });
        } else {
          showToast({
            message: 'Following',
            description: endSentence(`You are now following ${targetName}`),
            type: 'success',
          });
        }
      },
      // The sign-in dialog is the gate (never a toast); the user stays on this page and, once
      // signed in, the follow they asked for goes through. The status is read fresh because the
      // guest never fetched it, and a returning member may already follow this target.
      guest: () =>
        useAuthModalStore.getState().openLogin({
          reason: 'follow',
          subject: targetName,
          continueWith: { kind: 'run', run: () => followUnlessFollowing() },
        }),
    });
  }, [memberAction, isFollowing, mutate, showToast, targetName, followUnlessFollowing]);

  // A guest's status query is disabled, so it is never "loading"; the button stays live. While the
  // session resolves it stays live too: useMemberAction holds the tap until the session is known.
  const isDisabled = isPending || isStatusLoading;

  // The label never changes under the pointer or on focus. It used to read "Unfollow" in red on
  // hover AND focus, so a member who had just followed (the button keeps focus after the click)
  // was shown a destructive warning for the opposite of what they did. The accessible name says
  // what a second activation does; the hover is pure CSS, pointer-only.
  const buttonText = isFollowing ? 'Following' : 'Follow';

  const ariaLabel = isFollowing
    ? `Following ${targetName}, activate to unfollow`
    : `Follow ${targetName}`;

  const buttonClassName = [styles.button, styles[size], isFollowing ? styles.following : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={[styles.wrapper, className].filter(Boolean).join(' ')}>
      <button
        type="button"
        className={buttonClassName}
        onClick={handleClick}
        disabled={isDisabled}
        aria-pressed={isFollowing}
        aria-label={ariaLabel}
        aria-busy={isPending || memberAction.busy}
      >
        {buttonText}
      </button>
      {showCount && followerCount !== undefined && (
        <span className={styles.count}>{formatCount(followerCount)}</span>
      )}
    </div>
  );
}

'use client';

import { endSentence } from '@/features/shared/utils/sentence';
import { useCallback, useState } from 'react';
import { useAuth } from '@/features/auth/context';
import { useToast } from '@/components/indicators/toast/context';
import { getFollowStatus } from '@/features/follows/services/follow';
import { useFollowStatus } from '@/features/follows/hooks/use-follow-status';
import { useFollowerCount } from '@/features/follows/hooks/use-follower-count';
import { useFollowToggle } from '@/features/follows/hooks/use-follow-toggle';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import type { FollowButtonProps } from '@/features/follows/types/follow-button';

import styles from './follow-button.module.scss';

export default function FollowButton({
  targetType,
  targetId,
  targetName,
  initialFollowerCount,
  size = 'md',
  showCount = true,
  className,
}: FollowButtonProps) {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const { showToast } = useToast();
  const [isHovered, setIsHovered] = useState(false);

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

  const handleClick = useCallback(() => {
    if (!isAuthenticated) {
      // The sign-in dialog is the gate (never a toast); the user stays on this page and, once
      // signed in, the follow they asked for goes through. The status is read fresh because the
      // guest never fetched it, and a returning member may already follow this target.
      useAuthModalStore.getState().openLogin({
        reason: 'follow',
        subject: targetName,
        continueWith: {
          kind: 'run',
          run: () => {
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
          },
        },
      });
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
  }, [isAuthenticated, isFollowing, mutate, showToast, targetName, targetType, targetId]);

  // A guest's status query is disabled, so it is never "loading"; the button stays live.
  const isDisabled = isPending || isAuthLoading || isStatusLoading;

  let buttonText = 'Follow';
  if (isFollowing) {
    buttonText = isHovered ? 'Unfollow' : 'Following';
  }

  const ariaLabel = isFollowing
    ? `Following ${targetName}, activate to unfollow`
    : `Follow ${targetName}`;

  const buttonClassName = [
    styles.button,
    styles[size],
    isFollowing ? styles.following : '',
    isFollowing && isHovered ? styles.hovering : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={[styles.wrapper, className].filter(Boolean).join(' ')}>
      <button
        type="button"
        className={buttonClassName}
        onClick={handleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
        disabled={isDisabled}
        aria-pressed={isFollowing}
        aria-label={ariaLabel}
        aria-busy={isPending}
      >
        {buttonText}
      </button>
      {showCount && followerCount !== undefined && (
        <span className={styles.count}>{followerCount.toLocaleString()}</span>
      )}
    </div>
  );
}

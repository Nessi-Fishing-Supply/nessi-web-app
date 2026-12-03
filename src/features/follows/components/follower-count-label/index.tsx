'use client';

import { useFollowerCount } from '@/features/follows/hooks/use-follower-count';
import type { FollowTargetType } from '@/features/follows/types/follow';
import { countLabel } from '@/features/shared/utils/format';

interface FollowerCountLabelProps {
  targetType: FollowTargetType;
  targetId: string;
  /** The server-rendered count, shown until the live count loads. */
  initialCount: number;
}

/**
 * The labeled "641 followers" line for a profile header. It shares the follower-count query with
 * FollowButton, so a successful follow or unfollow updates it without a reload.
 */
export default function FollowerCountLabel({
  targetType,
  targetId,
  initialCount,
}: FollowerCountLabelProps) {
  const { data } = useFollowerCount(targetType, targetId);
  const count = data?.count ?? initialCount;
  return <>{countLabel(count, 'follower')}</>;
}

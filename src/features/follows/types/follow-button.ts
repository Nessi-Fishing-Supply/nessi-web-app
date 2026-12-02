import type { FollowTargetType } from '@/features/follows/types/follow';

export type FollowButtonProps = {
  targetType: FollowTargetType;
  targetId: string;
  targetName: string;
  initialFollowerCount?: number;
  size?: 'sm' | 'md';
  /** Render the bare count beside the button. Profile pages turn it off: their header labels it. */
  showCount?: boolean;
  className?: string;
};

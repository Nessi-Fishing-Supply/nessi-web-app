'use client';

// From the hook's own module, not the `@/features/follows` barrel: the barrel has no side-effect
// marking, so importing one name from it ships every component it re-exports with this page.
import { useFollowerCount } from '@/features/follows/hooks/use-follower-count';
import { formatCount } from '@/features/shared/utils/format';

interface FollowerFigureProps {
  memberId: string;
  /** The server-rendered count, shown until the live count loads. */
  initialCount: number;
}

/**
 * The follower figure in the member profile's facts row. It reads the query `FollowButton`
 * writes, so following or unfollowing from the page moves the number without a reload.
 */
export default function FollowerFigure({ memberId, initialCount }: FollowerFigureProps) {
  const { data } = useFollowerCount('member', memberId);
  return <>{formatCount(data?.count ?? initialCount)}</>;
}

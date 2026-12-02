import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context';
import { getFollowStatus } from '@/features/follows/services/follow';
import type { FollowTargetType } from '@/features/follows/types/follow';

export function useFollowStatus(
  targetType: FollowTargetType | undefined,
  targetId: string | undefined,
) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['follows', 'status', targetType, targetId],
    queryFn: () => getFollowStatus(targetType!, targetId!),
    // /api/follows/status requires a session; guests would only collect 401s
    enabled: !!targetType && !!targetId && !!user?.id,
  });
}

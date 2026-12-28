import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FetchError } from '@/libs/fetch-error';
import { useAuth } from '@/features/auth/context';
import { submitFlag, checkDuplicateFlag } from '@/features/flags/services/flag';
import type { FlagFormData, FlagTargetType } from '@/features/flags/types/flag';

/**
 * "Has this person already reported this?" — a question that only has an answer for someone signed
 * in. `GET /api/flags/check` returns 401 without a session, correctly, and this hook used to ask
 * anyway: every signed-out visitor to a listing page fired it and logged a 401 to the console, three
 * times over on a page that mounts more than one flag trigger. A guest cannot report anything, so
 * there is nothing to check.
 */
export function useCheckDuplicateFlag(
  target_type: FlagTargetType | undefined,
  target_id: string | undefined,
) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['flags', 'check', target_type, target_id],
    queryFn: () => checkDuplicateFlag({ target_type: target_type!, target_id: target_id! }),
    enabled: isAuthenticated && !!target_type && !!target_id,
  });
}

type UseSubmitFlagOptions = {
  onSuccess?: () => void;
  onDuplicate?: () => void;
  onError?: (error: Error) => void;
};

export function useSubmitFlag(options: UseSubmitFlagOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: FlagFormData) => submitFlag(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flags', 'check'] });
      options.onSuccess?.();
    },
    onError: (error: Error) => {
      if (error instanceof FetchError && error.status === 409) {
        options.onDuplicate?.();
      } else {
        options.onError?.(error);
      }
    },
  });
}

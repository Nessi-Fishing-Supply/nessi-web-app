import { useMutation, useQueryClient } from '@tanstack/react-query';
import { reportProblem } from '@/features/orders/services/order';

type UseReportProblemOptions = {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
};

/** Buyer reports a problem; the order is held for review (`POST /api/orders/[id]/report-problem`). */
export function useReportProblem({ onSuccess, onError }: UseReportProblemOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      reason,
      description,
    }: {
      orderId: string;
      reason: string;
      description: string;
    }) => reportProblem(orderId, { reason, description }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      onSuccess?.();
    },
    onError: (error) => {
      onError?.(error instanceof Error ? error : new Error('Failed to send the report'));
    },
  });
}

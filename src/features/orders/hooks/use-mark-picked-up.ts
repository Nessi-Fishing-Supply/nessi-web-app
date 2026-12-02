import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markPickedUp } from '@/features/orders/services/order';

type UseMarkPickedUpOptions = {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
};

/** Seller: the buyer collected a pickup order — opens the buyer's 3-day check window. */
export function useMarkPickedUp({ onSuccess, onError }: UseMarkPickedUpOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => markPickedUp(orderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      onSuccess?.();
    },
    onError: (error) => {
      onError?.(error instanceof Error ? error : new Error('Failed to mark picked up'));
    },
  });
}

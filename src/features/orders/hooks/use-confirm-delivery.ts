import { useMutation, useQueryClient } from '@tanstack/react-query';
import { confirmDelivery } from '@/features/orders/services/order';

type UseConfirmDeliveryOptions = {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
};

/** Buyer says the gear arrived; starts the 3-day check window (`POST /api/orders/[id]/deliver`). */
export function useConfirmDelivery({ onSuccess, onError }: UseConfirmDeliveryOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => confirmDelivery(orderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      onSuccess?.();
    },
    onError: (error) => {
      onError?.(error instanceof Error ? error : new Error('Failed to confirm delivery'));
    },
  });
}

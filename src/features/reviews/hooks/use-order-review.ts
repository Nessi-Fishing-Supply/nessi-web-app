import { useQuery } from '@tanstack/react-query';
import { getOrderReview } from '@/features/reviews/services/review';

/** The buyer's review of one order, and whether one can still be left. */
export function useOrderReview(orderId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['reviews', 'order', orderId],
    queryFn: () => getOrderReview(orderId!),
    enabled: !!orderId && enabled,
  });
}

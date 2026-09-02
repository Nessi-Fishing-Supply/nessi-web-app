import { useQuery } from '@tanstack/react-query';
import { getOrders } from '@/features/orders/services/order';

export function useOrders(enabled = true) {
  return useQuery({
    queryKey: ['orders'],
    queryFn: getOrders,
    enabled,
  });
}

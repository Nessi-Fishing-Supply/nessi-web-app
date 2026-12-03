import { useQuery } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import { getSellerOrders } from '@/features/orders/services/order';

/** The seller's sales: the member's own, or in shop context the shop's (Orders permission). */
export function useSellerOrders(status?: string, enabled = true) {
  const activeContext = useContextStore.use.activeContext();
  const contextKey = activeContext.type === 'shop' ? `shop:${activeContext.shopId}` : 'member';
  return useQuery({
    queryKey: ['orders', 'seller', contextKey, status],
    queryFn: () => getSellerOrders(status),
    enabled,
  });
}

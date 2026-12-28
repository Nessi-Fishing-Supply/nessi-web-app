import { useQuery } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import { getSellerEarnings } from '@/features/orders/services/payout';

/** Where the seller's (or the shop's) money is, from orders. Works with no payment processor. */
export function useSellerEarnings(enabled = true) {
  const activeContext = useContextStore.use.activeContext();
  const contextKey = activeContext.type === 'shop' ? `shop:${activeContext.shopId}` : 'member';
  return useQuery({
    queryKey: ['orders', 'seller', contextKey, 'earnings'],
    queryFn: getSellerEarnings,
    enabled,
  });
}

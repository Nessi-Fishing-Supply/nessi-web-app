import { useQuery } from '@tanstack/react-query';
import { getSellerEarnings } from '@/features/orders/services/payout';

/** Where the seller's money is, from orders. Works with no payment processor connected. */
export function useSellerEarnings(enabled = true) {
  return useQuery({
    queryKey: ['orders', 'seller', 'earnings'],
    queryFn: getSellerEarnings,
    enabled,
  });
}

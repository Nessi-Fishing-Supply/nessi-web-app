import { useQuery } from '@tanstack/react-query';
import { getMyLiveOffers } from '@/features/messaging/services/offers';
import type { Offer } from '@/features/messaging/types/offer';

/**
 * The member's offers still in play, as buyer or seller. The account hub counts the ones waiting
 * on the member to decide which of its halves comes first. Under `['messages', 'offers']`, so every
 * offer action refreshes it.
 */
export function useMyLiveOffers(enabled = true) {
  return useQuery<Offer[]>({
    queryKey: ['messages', 'offers', 'mine'],
    queryFn: getMyLiveOffers,
    enabled,
  });
}

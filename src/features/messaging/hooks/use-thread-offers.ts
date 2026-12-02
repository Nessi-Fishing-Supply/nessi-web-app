import { useQuery } from '@tanstack/react-query';
import { getThreadOffers } from '@/features/messaging/services/offers';
import type { Offer } from '@/features/messaging/types/offer';

/**
 * Every offer in a thread. Offer bubbles render their status from these rows, not from the
 * snapshot in the message (audit SB-S15). Refetched whenever an offer action or a new message in
 * the thread invalidates `['messages', 'offers']`.
 */
export function useThreadOffers(threadId: string | undefined) {
  return useQuery<Offer[]>({
    queryKey: ['messages', 'offers', 'thread', threadId],
    queryFn: () => getThreadOffers(threadId!),
    enabled: !!threadId,
  });
}

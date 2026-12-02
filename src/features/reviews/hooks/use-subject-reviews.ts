import { useInfiniteQuery } from '@tanstack/react-query';
import { getReviews } from '@/features/reviews/services/review';
import type { ReviewSubjectType, ReviewsPage } from '@/features/reviews/types/review';

/**
 * A seller's or shop's reviews, a page at a time. The profile page renders the first page on the
 * server and passes it in as `initialPage`, so the list is there on first paint and Load more
 * only ever fetches what follows it.
 */
export function useSubjectReviews(
  subjectType: ReviewSubjectType,
  subjectId: string,
  initialPage?: ReviewsPage,
) {
  return useInfiniteQuery({
    queryKey: ['reviews', 'subject', subjectType, subjectId],
    queryFn: ({ pageParam }) => getReviews(subjectType, subjectId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
    ...(initialPage && {
      initialData: { pages: [initialPage], pageParams: [0] },
    }),
  });
}

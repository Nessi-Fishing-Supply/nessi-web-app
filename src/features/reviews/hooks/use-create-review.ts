import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createReview } from '@/features/reviews/services/review';
import type { CreateReviewInput, PublicReview } from '@/features/reviews/types/review';

type Options = {
  onSuccess?: (review: PublicReview) => void;
  onError?: (error: Error) => void;
};

export function useCreateReview({ onSuccess, onError }: Options = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateReviewInput) => createReview(input),
    onSuccess: (review) => {
      // The order panel's state and every cached review list may now be stale.
      void queryClient.invalidateQueries({ queryKey: ['reviews'] });
      onSuccess?.(review);
    },
    onError: (error) => onError?.(error instanceof Error ? error : new Error('Failed to save')),
  });
}

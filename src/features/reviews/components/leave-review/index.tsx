'use client';

import { useState } from 'react';
import { HiOutlineStar } from 'react-icons/hi';
import Button from '@/components/controls/button';
import Textarea from '@/components/controls/text-area';
import BottomSheet from '@/components/layout/bottom-sheet';
import { useToast } from '@/components/indicators/toast/context';
import StarInput from '@/features/reviews/components/star-input';
import ReviewStars from '@/features/reviews/components/review-stars';
import { useOrderReview } from '@/features/reviews/hooks/use-order-review';
import { useCreateReview } from '@/features/reviews/hooks/use-create-review';
import { REVIEW_BODY_MAX } from '@/features/reviews/validations/review';
import { reviewBodyPlaceholder } from '@/features/reviews/utils/review-prompt';
import styles from './leave-review.module.scss';

interface LeaveReviewProps {
  orderId: string;
  /** The order's status. Nothing is fetched or rendered until it is `released`. */
  status: string;
  /** The listing title, so the dialog names what is being reviewed. */
  itemTitle: string;
  /** `pickup` asks about the handover instead of the packing and shipping. */
  fulfillmentMethod?: string | null;
}

/**
 * The buyer's review entry point on a released order. Shows "Leave a Review" while one is
 * possible, the buyer's own review once it exists, and nothing for any other order.
 */
export default function LeaveReview({
  orderId,
  status,
  itemTitle,
  fulfillmentMethod,
}: LeaveReviewProps) {
  const isReleased = status === 'released';
  const { data } = useOrderReview(orderId, isReleased);
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [ratingError, setRatingError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();

  const createReview = useCreateReview({
    onSuccess: () => {
      setOpen(false);
      showToast({
        type: 'success',
        message: 'Review Posted',
        description: "Thanks. It is on the seller's profile now.",
      });
    },
    onError: (error) => setSubmitError(error.message),
  });

  if (!isReleased || !data) return null;

  if (data.review) {
    return (
      <div className={styles.section}>
        <h3 className={styles.title}>Your Review</h3>
        <ReviewStars rating={data.review.rating} />
        {data.review.body && <p className={styles.body}>{data.review.body}</p>}
      </div>
    );
  }

  if (!data.eligible) return null;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(undefined);
    if (!rating) {
      setRatingError('Pick a rating from one to five stars.');
      return;
    }
    createReview.mutate({ order_id: orderId, rating, body: body.trim() || null });
  };

  return (
    <div className={styles.section}>
      <h3 className={styles.title}>How did it go?</h3>
      <p className={styles.prompt}>
        A few honest words help the next angler decide. Your review shows on the seller&apos;s
        profile, under your first name.
      </p>
      <Button
        variant="primary"
        fullWidth
        icon={<HiOutlineStar aria-hidden="true" />}
        iconPosition="left"
        onClick={() => setOpen(true)}
      >
        Leave a Review
      </Button>

      {/* A bottom sheet on a phone, like every other dialog raised from a tap (DS overlay type 6). */}
      <BottomSheet isOpen={open} onClose={() => setOpen(false)} title={`Review: ${itemTitle}`}>
        <form className={styles.form} onSubmit={submit} noValidate>
          <StarInput
            value={rating}
            onChange={(value) => {
              setRating(value);
              setRatingError(undefined);
            }}
            error={ratingError}
            disabled={createReview.isPending}
          />
          <Textarea
            name="review-body"
            label="Your Review (Optional)"
            placeholder={reviewBodyPlaceholder(fulfillmentMethod)}
            helperText={`${body.length} / ${REVIEW_BODY_MAX}`}
            rows={5}
            maxLength={REVIEW_BODY_MAX}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            disabled={createReview.isPending}
          />
          {submitError && (
            <p className={styles.error} role="alert">
              {submitError}
            </p>
          )}
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={createReview.isPending}>
              Post Review
            </Button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}

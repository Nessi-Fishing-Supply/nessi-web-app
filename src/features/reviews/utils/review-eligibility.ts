export type ReviewEligibility =
  | { eligible: true }
  | {
      eligible: false;
      reason: 'not_found' | 'not_buyer' | 'not_released' | 'already_reviewed';
      httpStatus: 403 | 404 | 409;
      message: string;
    };

type EligibilityInput = {
  order: { buyer_id: string | null; status: string } | null;
  userId: string;
  hasReview: boolean;
};

/**
 * Whether `userId` may review this order. The same rule the `reviews` INSERT policy enforces in
 * the database; this copy exists so the API can answer with a specific reason, and the order
 * panel can decide whether to offer "Leave a review" at all.
 *
 * Released is the point: the buyer has the gear and has accepted it (or the verification window
 * closed), and funds have moved. Before that the order can still be disputed, and a review of an
 * order that turns into a refund describes a sale that did not happen.
 */
export function getReviewEligibility({
  order,
  userId,
  hasReview,
}: EligibilityInput): ReviewEligibility {
  if (!order) {
    return {
      eligible: false,
      reason: 'not_found',
      httpStatus: 404,
      message: 'We could not find that order.',
    };
  }

  if (!order.buyer_id || order.buyer_id !== userId) {
    return {
      eligible: false,
      reason: 'not_buyer',
      httpStatus: 403,
      message: 'Only the buyer can review an order.',
    };
  }

  if (order.status !== 'released') {
    return {
      eligible: false,
      reason: 'not_released',
      httpStatus: 409,
      message: 'You can review this order once it is complete.',
    };
  }

  if (hasReview) {
    return {
      eligible: false,
      reason: 'already_reviewed',
      httpStatus: 409,
      message: 'You have already reviewed this order.',
    };
  }

  return { eligible: true };
}

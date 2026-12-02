import { describe, it, expect } from 'vitest';
import { getReviewEligibility } from '../review-eligibility';

const BUYER = 'buyer-1';

describe('getReviewEligibility', () => {
  it('allows the buyer of a released order that has no review', () => {
    expect(
      getReviewEligibility({
        order: { buyer_id: BUYER, status: 'released' },
        userId: BUYER,
        hasReview: false,
      }),
    ).toEqual({ eligible: true });
  });

  it('reports a missing order as not found', () => {
    const result = getReviewEligibility({ order: null, userId: BUYER, hasReview: false });
    expect(result).toMatchObject({ eligible: false, reason: 'not_found', httpStatus: 404 });
  });

  it('refuses anyone but the buyer, including the seller', () => {
    const result = getReviewEligibility({
      order: { buyer_id: BUYER, status: 'released' },
      userId: 'seller-1',
      hasReview: false,
    });
    expect(result).toMatchObject({ eligible: false, reason: 'not_buyer', httpStatus: 403 });
  });

  it('refuses an order whose buyer account was deleted', () => {
    const result = getReviewEligibility({
      order: { buyer_id: null, status: 'released' },
      userId: BUYER,
      hasReview: false,
    });
    expect(result).toMatchObject({ eligible: false, reason: 'not_buyer' });
  });

  it('refuses every status before release, and disputed or refunded orders', () => {
    for (const status of ['paid', 'shipped', 'delivered', 'verification', 'disputed', 'refunded']) {
      const result = getReviewEligibility({
        order: { buyer_id: BUYER, status },
        userId: BUYER,
        hasReview: false,
      });
      expect(result).toMatchObject({ eligible: false, reason: 'not_released', httpStatus: 409 });
    }
  });

  it('refuses a second review of the same order', () => {
    const result = getReviewEligibility({
      order: { buyer_id: BUYER, status: 'released' },
      userId: BUYER,
      hasReview: true,
    });
    expect(result).toMatchObject({ eligible: false, reason: 'already_reviewed', httpStatus: 409 });
  });
});

import { describe, expect, it } from 'vitest';
import { reviewBodyPlaceholder } from '../review-prompt';

describe('reviewBodyPlaceholder', () => {
  it('asks about the packing and shipping only when it shipped', () => {
    expect(reviewBodyPlaceholder('shipping')).toMatch(/packing/);
  });

  it('asks about the handover, not shipping, on a pickup order', () => {
    const copy = reviewBodyPlaceholder('pickup');
    expect(copy).not.toMatch(/packing|shipping/i);
    expect(copy).toMatch(/pickup/i);
  });
});

import { describe, expect, it } from 'vitest';
import { getTimelineSteps } from '../get-timeline-steps';
import type { OrderWithListing } from '@/features/orders/types/order';

const order = (overrides: Partial<OrderWithListing>) =>
  ({
    status: 'paid',
    fulfillment_method: 'shipping',
    created_at: '2026-12-01T12:00:00Z',
    shipped_at: null,
    delivered_at: null,
    released_at: null,
    carrier: null,
    ...overrides,
  }) as OrderWithListing;

describe('getTimelineSteps', () => {
  it('keeps the shipped step for a shipped order', () => {
    const { steps } = getTimelineSteps(order({}));
    expect(steps.map((s) => s.label)).toContain('Shipped');
  });

  it('has no shipped step for a pickup order, and calls delivery a pickup', () => {
    const { steps, currentStep } = getTimelineSteps(order({ fulfillment_method: 'pickup' }));
    expect(steps.map((s) => s.label)).not.toContain('Shipped');
    expect(steps[1].label).toBe('Picked Up');
    expect(currentStep).toBe(0);
  });

  it('places a collected pickup order on the picked-up step', () => {
    const { currentStep } = getTimelineSteps(
      order({
        fulfillment_method: 'pickup',
        status: 'delivered',
        delivered_at: '2026-12-02T00:00:00Z',
      }),
    );
    expect(currentStep).toBe(1);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/stripe/client', () => ({
  isStripeConfigured: () => true,
  getStripe: () => ({
    webhooks: { constructEvent: () => ({ id: 'evt_1', type: 'payment_intent.succeeded' }) },
  }),
}));
vi.mock('@/features/webhooks/handlers/stripe/registry', () => ({ handleStripeEvent: vi.fn() }));
vi.mock('@/features/webhooks/services/event-logger', () => ({
  claimWebhookEvent: vi.fn(),
  insertWebhookEvent: vi.fn(),
  isEventAlreadyProcessed: vi.fn(),
  markEventFailed: vi.fn(),
  markEventProcessed: vi.fn(),
}));

import { POST } from '../route';
import { handleStripeEvent } from '@/features/webhooks/handlers/stripe/registry';
import {
  claimWebhookEvent,
  insertWebhookEvent,
  isEventAlreadyProcessed,
  markEventFailed,
  markEventProcessed,
} from '@/features/webhooks/services/event-logger';

const request = () =>
  new Request('http://localhost/api/webhooks/stripe', {
    method: 'POST',
    headers: { 'stripe-signature': 'sig' },
    body: '{}',
  });

describe('POST /api/webhooks/stripe', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
    vi.mocked(isEventAlreadyProcessed).mockResolvedValue(false);
    vi.mocked(claimWebhookEvent).mockResolvedValue(true);
  });

  it('answers non-2xx when the handler fails, so Stripe delivers the event again', async () => {
    vi.mocked(handleStripeEvent).mockRejectedValue(new Error('database timeout'));

    const res = await POST(request());

    expect(res.status).toBeGreaterThanOrEqual(500);
    expect(markEventFailed).toHaveBeenCalledWith('evt_1', 'database timeout');
    expect(markEventProcessed).not.toHaveBeenCalled();
  });

  it('processes a redelivery of an event that failed before', async () => {
    // The claim takes the failed row back to `received`; the handler runs again.
    vi.mocked(handleStripeEvent).mockResolvedValue(undefined);

    const res = await POST(request());

    expect(res.status).toBe(200);
    expect(claimWebhookEvent).toHaveBeenCalledWith('evt_1', 'payment_intent.succeeded', 'stripe', {
      id: 'evt_1',
      type: 'payment_intent.succeeded',
    });
    expect(handleStripeEvent).toHaveBeenCalledTimes(1);
    expect(markEventProcessed).toHaveBeenCalledWith('evt_1');
    expect(insertWebhookEvent).not.toHaveBeenCalled();
  });

  it('acknowledges a duplicate it could not claim without running the handler', async () => {
    vi.mocked(claimWebhookEvent).mockResolvedValue(false);
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(handleStripeEvent).not.toHaveBeenCalled();
  });
});

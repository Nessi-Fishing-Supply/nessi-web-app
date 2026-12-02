import { afterEach, describe, expect, it, vi } from 'vitest';

const ledger = vi.hoisted(() => ({ current: null as unknown }));

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock('@/libs/stripe/test-payments-store', () => ({
  createTestPaymentLedger: () => ledger.current,
}));
vi.mock('@/features/orders/services/stripe-transfer', () => ({
  executeStripeTransfer: vi.fn(async () => ({ id: 'tr_real' })),
}));

import { createInMemoryTestLedger } from '@/libs/stripe/test-payments';
import { executeStripeTransfer } from '@/features/orders/services/stripe-transfer';
import { stripeSellerTransfer } from '../release-escrow-store';

const input = {
  orderId: 'order-1',
  paymentIntentId: 'test_pi_1',
  amountCents: 9400,
  destination: 'acct_1',
  idempotencyKey: 'order-release:order-1',
};

describe('stripeSellerTransfer', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('under test payments records a test transfer and never calls Stripe', async () => {
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    vi.stubEnv('VERCEL_ENV', '');
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    const memory = createInMemoryTestLedger();
    ledger.current = memory;

    const result = await stripeSellerTransfer(input);

    expect(result.id.startsWith('test_tr_')).toBe(true);
    expect(executeStripeTransfer).not.toHaveBeenCalled();
    expect(memory.rows()).toEqual([
      expect.objectContaining({
        kind: 'transfer',
        amountCents: 9400,
        paymentIntentId: 'test_pi_1',
      }),
    ]);
  });

  it('with the switch off goes to Stripe', async () => {
    vi.stubEnv('NESSI_TEST_PAYMENTS', '');
    const result = await stripeSellerTransfer(input);
    expect(result.id).toBe('tr_real');
    expect(executeStripeTransfer).toHaveBeenCalledTimes(1);
  });
});

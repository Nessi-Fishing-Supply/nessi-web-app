import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn(() => ({})) }));

import { getPaymentGateway } from '../payments';
import { isTestPaymentGateway } from '../test-payments';
import { resetTestPaymentsWarningForTests } from '../test-mode';

describe('getPaymentGateway', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    resetTestPaymentsWarningForTests();
  });

  it('is null without Stripe keys and without the switch', () => {
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    vi.stubEnv('NESSI_TEST_PAYMENTS', '');
    expect(getPaymentGateway()).toBeNull();
  });

  it('is the test gateway with the switch on', () => {
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    vi.stubEnv('VERCEL_ENV', '');
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    expect(isTestPaymentGateway(getPaymentGateway())).toBe(true);
  });

  it('is the Stripe gateway, never the test one, with the switch on beside a live key', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_123');
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    const gateway = getPaymentGateway();
    expect(gateway).not.toBeNull();
    expect(isTestPaymentGateway(gateway)).toBe(false);
  });

  it('is never the test gateway on Vercel production', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('STRIPE_SECRET_KEY', '');
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    expect(getPaymentGateway()).toBeNull();
  });
});

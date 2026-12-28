import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/features/checkout/services/checkout-deps', () => ({ createCheckoutDeps: vi.fn() }));
vi.mock('@/features/checkout/services/checkout-server', () => ({
  confirmTestPayment: vi.fn(async () => ({ state: 'paid' })),
}));

import { createClient } from '@/libs/supabase/server';
import { createCheckoutDeps } from '@/features/checkout/services/checkout-deps';
import { confirmTestPayment } from '@/features/checkout/services/checkout-server';
import { resetTestPaymentsWarningForTests } from '@/libs/stripe/test-mode';
import { POST } from '../route';

const pay = (body: unknown) =>
  POST(
    new Request('http://localhost/api/checkout/co-1/test-payment', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: 'co-1' }) },
  );

describe('POST /api/checkout/[id]/test-payment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: 'buyer-1', email: 'b@nessi.test' } } }) },
    } as never);
    vi.stubEnv('VERCEL_ENV', '');
    vi.stubEnv('STRIPE_SECRET_KEY', '');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    resetTestPaymentsWarningForTests();
  });

  it('does not exist when the switch is off: 404, and nothing is read or paid', async () => {
    vi.stubEnv('NESSI_TEST_PAYMENTS', '');
    const res = await pay({ outcome: 'succeed' });
    expect(res.status).toBe(404);
    expect(createClient).not.toHaveBeenCalled();
    expect(createCheckoutDeps).not.toHaveBeenCalled();
    expect(confirmTestPayment).not.toHaveBeenCalled();
  });

  it('does not exist on Vercel production even with the switch on', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect((await pay({ outcome: 'succeed' })).status).toBe(404);
    expect(confirmTestPayment).not.toHaveBeenCalled();
  });

  it('does not exist beside a live Stripe key even with the switch on', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_x');
    expect((await pay({ outcome: 'succeed' })).status).toBe(404);
    expect(confirmTestPayment).not.toHaveBeenCalled();
  });

  it('with the switch on, pays the signed-in buyer’s checkout with the chosen outcome', async () => {
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    const res = await pay({ outcome: 'decline' });
    expect(res.status).toBe(200);
    expect(confirmTestPayment).toHaveBeenCalledWith(undefined, 'buyer-1', 'co-1', 'decline');
  });

  it('rejects an unknown outcome', async () => {
    vi.stubEnv('NESSI_TEST_PAYMENTS', '1');
    const res = await pay({ outcome: 'refund_everyone' });
    expect(res.status).toBe(400);
    expect(confirmTestPayment).not.toHaveBeenCalled();
  });
});

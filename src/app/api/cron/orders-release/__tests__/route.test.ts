import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/features/orders/services/order-server', () => ({
  getOrdersForAutoReleaseServer: vi.fn(),
  getOrdersWithStaleReleaseClaimServer: vi.fn(async () => []),
}));
vi.mock('@/features/orders/services/stripe-transfer', () => ({ executeStripeTransfer: vi.fn() }));
vi.mock('@/features/email/services/send-email', () => ({ sendEmail: vi.fn() }));

import { createAdminClient } from '@/libs/supabase/admin';
import { getOrdersForAutoReleaseServer } from '@/features/orders/services/order-server';
import { executeStripeTransfer } from '@/features/orders/services/stripe-transfer';
import { createFakeOrdersAdmin } from '@/features/orders/test-utils/fake-orders-admin';
import { GET } from '../route';

function dueOrder() {
  return {
    id: 'order-1',
    seller_id: 'seller-1',
    status: 'delivered',
    escrow_status: 'held',
    release_claimed_at: null as string | null,
    stripe_payment_intent_id: 'pi_shared',
    amount_cents: 10000,
    nessi_fee_cents: 600,
    delivered_at: '2026-11-20T00:00:00Z',
    seller: { first_name: 'Sam', stripe_account_id: 'acct_seller' },
    listing: { title: 'Rod' },
  };
}

const cron = () =>
  GET(
    new Request('http://localhost/api/cron/orders-release', {
      headers: { Authorization: 'Bearer cron-secret' },
    }),
  );

describe('GET /api/cron/orders-release', () => {
  let rows: ReturnType<typeof dueOrder>[];

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = 'cron-secret';
    rows = [dueOrder()];
    const admin = createFakeOrdersAdmin(rows);
    vi.mocked(createAdminClient).mockReturnValue({
      ...admin,
      auth: { admin: { getUserById: async () => ({ data: { user: null } }) } },
    } as never);
    vi.mocked(getOrdersForAutoReleaseServer).mockImplementation(
      async () => rows.map((r) => ({ ...r })) as never,
    );
    vi.mocked(executeStripeTransfer).mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { id: 'tr_1' } as never;
    });
  });

  it('pays the seller once when two runs overlap', async () => {
    await Promise.all([cron(), cron()]);
    expect(executeStripeTransfer).toHaveBeenCalledTimes(1);
    expect(rows[0]).toMatchObject({ status: 'released', escrow_status: 'released' });
  });

  it('skips an order another release has claimed', async () => {
    rows[0].release_claimed_at = new Date().toISOString();
    const res = await cron();
    expect(executeStripeTransfer).not.toHaveBeenCalled();
    expect(await res.json()).toMatchObject({ processed: 0 });
  });
});

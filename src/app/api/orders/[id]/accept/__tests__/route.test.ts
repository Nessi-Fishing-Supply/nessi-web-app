import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/features/orders/services/order-server', () => ({
  getOrderByIdServer: vi.fn(),
  updateOrderStatusServer: vi.fn(),
}));
vi.mock('@/features/orders/services/stripe-transfer', () => ({ executeStripeTransfer: vi.fn() }));
vi.mock('@/features/email/services/send-email', () => ({ sendEmail: vi.fn() }));

import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import {
  getOrderByIdServer,
  updateOrderStatusServer,
} from '@/features/orders/services/order-server';
import { executeStripeTransfer } from '@/features/orders/services/stripe-transfer';
import { createFakeOrdersAdmin } from '@/features/orders/test-utils/fake-orders-admin';
import { POST } from '../route';

const BUYER = 'buyer-1';

function heldOrder() {
  return {
    id: 'order-1',
    buyer_id: BUYER,
    seller_id: 'seller-1',
    status: 'delivered',
    escrow_status: 'held',
    release_claimed_at: null,
    fulfillment_method: 'shipping',
    stripe_payment_intent_id: 'pi_shared',
    amount_cents: 10000,
    nessi_fee_cents: 600,
    delivered_at: '2026-12-01T00:00:00Z',
    seller: { first_name: 'Sam', stripe_account_id: 'acct_seller' },
    listing: { title: 'Rod' },
  };
}

const accept = () =>
  POST(new Request('http://localhost/api/orders/order-1/accept', { method: 'POST' }), {
    params: Promise.resolve({ id: 'order-1' }),
  });

describe('POST /api/orders/[id]/accept', () => {
  let rows: ReturnType<typeof heldOrder>[];

  beforeEach(() => {
    vi.clearAllMocks();
    rows = [heldOrder()];
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: BUYER } } }) },
    } as never);
    vi.mocked(createAdminClient).mockReturnValue(createFakeOrdersAdmin(rows) as never);
    // Every request reads the order before anything changes it.
    vi.mocked(getOrderByIdServer).mockImplementation(async () => ({ ...rows[0] }) as never);
    vi.mocked(updateOrderStatusServer).mockImplementation(async (_id, update) => {
      Object.assign(rows[0], update);
      return { ...rows[0] } as never;
    });
    vi.mocked(executeStripeTransfer).mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { id: 'tr_1' } as never;
    });
  });

  it('pays the seller once when the buyer accepts twice at the same time', async () => {
    const responses = await Promise.all([accept(), accept()]);

    expect(executeStripeTransfer).toHaveBeenCalledTimes(1);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(rows[0]).toMatchObject({ status: 'released', escrow_status: 'released' });
  });

  it('passes an idempotency key derived from the order to Stripe', async () => {
    await accept();
    expect(executeStripeTransfer).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: 'order-release:order-1', orderId: 'order-1' }),
    );
  });

  it('leaves the order held and claimable again when the transfer fails', async () => {
    vi.mocked(executeStripeTransfer).mockRejectedValueOnce(new Error('Stripe down'));

    const failed = await accept();

    expect(failed.status).toBe(502);
    expect(rows[0]).toMatchObject({
      status: 'delivered',
      escrow_status: 'held',
      release_claimed_at: null,
    });
    expect((await accept()).status).toBe(200);
  });
});

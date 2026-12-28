import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/libs/shop-permissions', () => ({ canActAsOrderSeller: vi.fn(async () => true) }));
vi.mock('@/features/orders/services/order-server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/orders/services/order-server')>()),
  getOrderByIdServer: vi.fn(),
}));
vi.mock('@/features/notifications/utils/dispatch-notification', () => ({
  dispatchNotification: vi.fn(),
}));
vi.mock('@/features/notifications/services/member-email-server', () => ({
  sendMemberEmail: vi.fn(async () => {}),
}));

import { createClient } from '@/libs/supabase/server';
import { createAdminClient } from '@/libs/supabase/admin';
import { getOrderByIdServer } from '@/features/orders/services/order-server';
import { createFakeOrdersAdmin } from '@/features/orders/test-utils/fake-orders-admin';
import { POST as ship } from '../route';
import { POST as deliver } from '../../deliver/route';

function paidOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-1',
    buyer_id: 'buyer-1',
    seller_id: 'seller-1',
    shop_id: null,
    buyer_email: 'b@nessi.test',
    status: 'paid',
    escrow_status: 'held',
    release_claimed_at: null,
    fulfillment_method: 'shipping',
    stripe_payment_intent_id: 'pi_1',
    buyer: { first_name: 'Bea' },
    listing: { title: 'Kayak' },
    ...overrides,
  };
}

const call = (handler: typeof ship, body?: unknown) =>
  handler(
    new Request('http://localhost/api/orders/order-1/x', {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: 'order-1' }) },
  );

const TRACKING = { trackingNumber: '9400111899223334445566', carrier: 'USPS' };

describe('order status writes are compare-and-set', () => {
  let rows: Record<string, unknown>[];
  const signIn = (id: string) =>
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id } } }) },
    } as never);

  beforeEach(() => {
    vi.clearAllMocks();
    rows = [paidOrder()];
    signIn('seller-1');
    vi.mocked(createAdminClient).mockReturnValue(createFakeOrdersAdmin(rows) as never);
    vi.mocked(getOrderByIdServer).mockImplementation(async () => ({ ...rows[0] }) as never);
  });

  it('ships a paid, held order', async () => {
    const res = await call(ship, TRACKING);
    expect(res.status).toBe(200);
    expect(rows[0]).toMatchObject({ status: 'shipped', escrow_status: 'held' });
  });

  it('does not overwrite a dispute that lands between the check and the write', async () => {
    // The route read `paid`; the buyer's report froze the order before the write.
    vi.mocked(getOrderByIdServer).mockImplementationOnce(async () => {
      const snapshot = { ...rows[0] };
      Object.assign(rows[0], { status: 'disputed', escrow_status: 'disputed' });
      return snapshot as never;
    });
    const res = await call(ship, TRACKING);
    expect(res.status).toBe(409);
    expect(rows[0]).toMatchObject({ status: 'disputed', escrow_status: 'disputed' });
  });

  it('refuses to ship a pickup order', async () => {
    rows[0] = paidOrder({ fulfillment_method: 'pickup' });
    const res = await call(ship, TRACKING);
    expect(res.status).toBe(400);
    expect(rows[0]).toMatchObject({ status: 'paid' });
  });

  it('does not mark delivered an order frozen after the check', async () => {
    rows[0] = paidOrder({ status: 'shipped' });
    signIn('buyer-1');
    vi.mocked(getOrderByIdServer).mockImplementationOnce(async () => {
      const snapshot = { ...rows[0] };
      Object.assign(rows[0], { status: 'disputed', escrow_status: 'disputed' });
      return snapshot as never;
    });
    const res = await call(deliver);
    expect(res.status).toBe(409);
    expect(rows[0]).toMatchObject({ status: 'disputed', escrow_status: 'disputed' });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/features/orders/services/order-server', () => ({ getOrderByIdServer: vi.fn() }));
// The route sends these after it answers. Unstubbed, they failed against the fake database and
// logged it once the test had ended, which fails the run now and then.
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
import { POST } from '../route';

const SELLER = 'seller-1';

function pickupOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-1',
    buyer_id: 'buyer-1',
    seller_id: SELLER,
    buyer_email: 'b@nessi.test',
    status: 'paid',
    escrow_status: 'held',
    fulfillment_method: 'pickup',
    delivered_at: null,
    verification_deadline: null,
    stripe_payment_intent_id: 'pi_1',
    buyer: { first_name: 'Bea' },
    listing: { title: 'Kayak' },
    ...overrides,
  };
}

const markPickedUp = () =>
  POST(new Request('http://localhost/api/orders/order-1/picked-up', { method: 'POST' }), {
    params: Promise.resolve({ id: 'order-1' }),
  });

describe('POST /api/orders/[id]/picked-up', () => {
  let rows: Record<string, unknown>[];
  const signIn = (id: string) =>
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id } } }) },
    } as never);

  beforeEach(() => {
    vi.clearAllMocks();
    rows = [pickupOrder()];
    signIn(SELLER);
    vi.mocked(createAdminClient).mockReturnValue(createFakeOrdersAdmin(rows) as never);
    vi.mocked(getOrderByIdServer).mockImplementation(async () => ({ ...rows[0] }) as never);
  });

  it('moves a paid pickup order to delivered and opens the 3-day window', async () => {
    const res = await markPickedUp();

    expect(res.status).toBe(200);
    expect(rows[0].status).toBe('delivered');
    const window =
      new Date(rows[0].verification_deadline as string).getTime() -
      new Date(rows[0].delivered_at as string).getTime();
    expect(window).toBe(3 * 24 * 60 * 60 * 1000);
    expect(await res.json()).not.toHaveProperty('stripe_payment_intent_id');
  });

  it('is the seller’s action only', async () => {
    signIn('buyer-1');
    expect((await markPickedUp()).status).toBe(403);
    expect(rows[0].status).toBe('paid');
  });

  it('refuses a shipping order and a pickup order that has moved on', async () => {
    rows[0] = pickupOrder({ fulfillment_method: 'shipping' });
    expect((await markPickedUp()).status).toBe(400);
    rows[0] = pickupOrder({ status: 'released', escrow_status: 'released' });
    expect((await markPickedUp()).status).toBe(400);
  });

  it('does not overwrite an order the buyer accepted a moment earlier', async () => {
    vi.mocked(getOrderByIdServer).mockImplementation(async () => {
      const read = { ...rows[0] };
      // The buyer's accept lands between this read and the update.
      Object.assign(rows[0], { status: 'released', escrow_status: 'released' });
      return read as never;
    });
    const res = await markPickedUp();
    expect(res.status).toBe(409);
    expect(rows[0].status).toBe('released');
  });
});

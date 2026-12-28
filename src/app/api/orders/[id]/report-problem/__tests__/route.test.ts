import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/server', () => ({ createClient: vi.fn() }));
vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/features/orders/services/order-server', () => ({ getOrderByIdServer: vi.fn() }));
vi.mock('@/features/notifications/utils/dispatch-notification', () => ({
  dispatchNotification: vi.fn(),
}));
vi.mock('@/features/email/services/send-email', () => ({ sendEmail: vi.fn(async () => {}) }));

import { createClient } from '@/libs/supabase/server';
import { getOrderByIdServer } from '@/features/orders/services/order-server';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { createEscrowReleaseStore } from '@/features/orders/services/release-escrow-store';
import { createFakeOrdersAdmin } from '@/features/orders/test-utils/fake-orders-admin';
import { POST } from '../route';

const BUYER = 'buyer-1';
const SELLER = 'seller-1';
const DAY = 24 * 60 * 60 * 1000;

type Row = Record<string, unknown>;

function deliveredOrder(overrides: Row = {}): Row {
  return {
    id: 'order-1',
    buyer_id: BUYER,
    seller_id: SELLER,
    buyer_email: 'b@nessi.test',
    status: 'delivered',
    escrow_status: 'held',
    release_claimed_at: null,
    fulfillment_method: 'shipping',
    delivered_at: new Date(Date.now() - DAY).toISOString(),
    verification_deadline: new Date(Date.now() + 2 * DAY).toISOString(),
    stripe_payment_intent_id: 'pi_1',
    amount_cents: 5000,
    nessi_fee_cents: 300,
    buyer: { first_name: 'Bea' },
    seller: { first_name: 'Sol', stripe_account_id: 'acct_1' },
    listing: { title: 'Kayak' },
    ...overrides,
  };
}

/**
 * `open_order_dispute()` in memory: the same conditional UPDATE the migration runs (caller is the
 * buyer, escrow held, no release claim, the reason's stage reached, window open), then the insert.
 */
function fakeOpenOrderDispute(rows: Row[], disputes: Row[], caller: () => string) {
  return async (fn: string, args: Record<string, unknown>) => {
    if (fn !== 'open_order_dispute') throw new Error(`unexpected rpc ${fn}`);
    await Promise.resolve();
    const row = rows.find((r) => r.id === args.p_order_id);
    const deadline = row?.verification_deadline as string | null;
    const claimable =
      row &&
      row.buyer_id === caller() &&
      row.escrow_status === 'held' &&
      row.release_claimed_at === null &&
      !('p_from_statuses' in args) &&
      // The migration's own rules (20261203000800), derived from the row.
      (args.p_reason === 'not_shipped'
        ? row.status === 'paid' &&
          new Date(row.created_at as string).getTime() <=
            Date.now() - (row.fulfillment_method === 'pickup' ? 7 : 5) * DAY
        : !(row.fulfillment_method === 'pickup' && args.p_reason === 'never_arrived') &&
          ((row.fulfillment_method !== 'pickup' && row.status === 'shipped') ||
            (['delivered', 'verification'].includes(row.status as string) &&
              deadline !== null &&
              new Date(deadline).getTime() > Date.now())));
    if (!claimable) return { data: null, error: null };
    Object.assign(row, { status: 'disputed', escrow_status: 'disputed' });
    const id = `dispute-${disputes.length + 1}`;
    disputes.push({ id, order_id: row.id, reason: args.p_reason, description: args.p_description });
    return { data: id, error: null };
  };
}

const report = (body: unknown) =>
  POST(
    new Request('http://localhost/api/orders/order-1/report-problem', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: 'order-1' }) },
  );

const VALID = { reason: 'not_as_described', description: 'The reel grinds on every turn.' };

describe('POST /api/orders/[id]/report-problem', () => {
  let rows: Row[];
  let disputes: Row[];
  let userId: string | null;

  beforeEach(() => {
    vi.clearAllMocks();
    rows = [deliveredOrder()];
    disputes = [];
    userId = BUYER;
    vi.mocked(createClient).mockImplementation(
      async () =>
        ({
          auth: { getUser: async () => ({ data: { user: userId ? { id: userId } : null } }) },
          rpc: fakeOpenOrderDispute(rows, disputes, () => userId ?? ''),
        }) as never,
    );
    vi.mocked(getOrderByIdServer).mockImplementation(async () => ({ ...rows[0] }) as never);
  });

  it('freezes the order, records the report and tells the seller', async () => {
    const res = await report(VALID);

    expect(res.status).toBe(200);
    expect(rows[0]).toMatchObject({ status: 'disputed', escrow_status: 'disputed' });
    expect(disputes).toEqual([
      expect.objectContaining({ order_id: 'order-1', reason: 'not_as_described' }),
    ]);
    expect(dispatchNotification).toHaveBeenCalledWith(
      expect.objectContaining({ userId: SELLER, type: 'order_problem_reported' }),
    );
    expect(await res.json()).not.toHaveProperty('stripe_payment_intent_id');
  });

  it('requires a signed-in buyer of this order', async () => {
    userId = null;
    expect((await report(VALID)).status).toBe(401);

    userId = SELLER;
    expect((await report(VALID)).status).toBe(403);

    userId = 'someone-else';
    vi.mocked(getOrderByIdServer).mockResolvedValueOnce(null);
    expect((await report(VALID)).status).toBe(404);

    expect(rows[0].status).toBe('delivered');
    expect(disputes).toHaveLength(0);
    expect(dispatchNotification).not.toHaveBeenCalled();
  });

  it('requires a listed reason and a real description', async () => {
    expect((await report({ ...VALID, reason: 'changed_my_mind' })).status).toBe(400);
    expect((await report({ ...VALID, description: '  bad  ' })).status).toBe(400);
    expect((await report({ reason: 'damaged' })).status).toBe(400);
    expect(rows[0].status).toBe('delivered');
  });

  it('refuses once the check window has closed or the money has moved', async () => {
    rows[0] = deliveredOrder({ verification_deadline: new Date(Date.now() - 1000).toISOString() });
    expect((await report(VALID)).status).toBe(400);

    rows[0] = deliveredOrder({ status: 'released', escrow_status: 'released' });
    expect((await report(VALID)).status).toBe(400);
    expect(disputes).toHaveLength(0);
  });

  it('loses to a release that claimed the order after it was read', async () => {
    vi.mocked(getOrderByIdServer).mockImplementation(async () => {
      const read = { ...rows[0] };
      // The auto-release cron claims the order between this read and the report.
      rows[0].release_claimed_at = new Date().toISOString();
      return read as never;
    });

    const res = await report(VALID);

    expect(res.status).toBe(409);
    expect(rows[0]).toMatchObject({ status: 'delivered', escrow_status: 'held' });
    expect(disputes).toHaveLength(0);
    expect(dispatchNotification).not.toHaveBeenCalled();
  });

  it('leaves nothing for a release to claim once reported', async () => {
    expect((await report(VALID)).status).toBe(200);

    const store = createEscrowReleaseStore(createFakeOrdersAdmin(rows) as never);
    const claimed = await store.claim(
      'order-1',
      ['shipped', 'delivered', 'verification'],
      new Date().toISOString(),
    );
    expect(claimed).toBeNull();
    expect(rows[0].status).toBe('disputed');
  });

  it('accepts one report per order', async () => {
    expect((await report(VALID)).status).toBe(200);
    vi.mocked(getOrderByIdServer).mockImplementation(async () => ({ ...rows[0] }) as never);
    expect((await report(VALID)).status).toBe(400);
    expect(disputes).toHaveLength(1);
  });

  describe('the seller never shipped', () => {
    const NOT_SHIPPED = {
      reason: 'not_shipped',
      description: 'Paid a week ago and no word or tracking since.',
    };
    const paidOrder = (daysAgo: number, overrides: Row = {}) =>
      deliveredOrder({
        status: 'paid',
        delivered_at: null,
        verification_deadline: null,
        created_at: new Date(Date.now() - daysAgo * DAY).toISOString(),
        ...overrides,
      });

    it('is refused before the 5-day wait, with the reason why', async () => {
      rows[0] = paidOrder(3);
      const res = await report(NOT_SHIPPED);
      expect(res.status).toBe(400);
      expect((await res.json()).error).toMatch(/still has time to ship/);
      expect(disputes).toHaveLength(0);
    });

    it('freezes a paid order once the wait is over', async () => {
      rows[0] = paidOrder(6);
      const res = await report(NOT_SHIPPED);
      expect(res.status).toBe(200);
      expect(rows[0]).toMatchObject({ status: 'disputed', escrow_status: 'disputed' });
      expect(disputes).toEqual([expect.objectContaining({ reason: 'not_shipped' })]);
      expect(dispatchNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: SELLER,
          body: expect.stringContaining('Hasn’t Shipped'),
        }),
      );
    });

    it('waits 7 days for a pickup order', async () => {
      rows[0] = paidOrder(6, { fulfillment_method: 'pickup' });
      expect((await report(NOT_SHIPPED)).status).toBe(400);
      rows[0] = paidOrder(8, { fulfillment_method: 'pickup' });
      expect((await report(NOT_SHIPPED)).status).toBe(200);
    });

    it('is not a reason once the order has shipped', async () => {
      rows[0] = paidOrder(9, { status: 'shipped' });
      expect((await report(NOT_SHIPPED)).status).toBe(400);
      expect(disputes).toHaveLength(0);
    });

    it('still refuses item reasons on an unshipped order', async () => {
      rows[0] = paidOrder(9);
      expect((await report(VALID)).status).toBe(400);
    });

    it('refuses item reasons on a pickup order still awaiting pickup', async () => {
      rows[0] = paidOrder(9, { fulfillment_method: 'pickup' });
      const res = await report(VALID);
      expect(res.status).toBe(400);
      expect((await res.json()).error).toMatch(/collected/);
      expect(disputes).toHaveLength(0);
    });
  });
});

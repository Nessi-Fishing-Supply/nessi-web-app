import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/features/email/services/send-email', () => ({ sendEmail: vi.fn(async () => {}) }));
vi.mock('@/features/notifications/utils/dispatch-notification', () => ({
  dispatchNotification: vi.fn(),
}));

import type Stripe from 'stripe';
import { createAdminClient } from '@/libs/supabase/admin';
import { sendEmail } from '@/features/email/services/send-email';
import { dispatchNotification } from '@/features/notifications/utils/dispatch-notification';
import { createFakeOrdersAdmin } from '@/features/orders/test-utils/fake-orders-admin';
import { handleChargeDisputeCreated } from '../charge-dispute-created';

const event = {
  id: 'evt_dispute',
  type: 'charge.dispute.created',
  data: { object: { id: 'dp_1', payment_intent: 'pi_shared' } },
} as unknown as Stripe.Event;

function order(id: string, status: string, escrow: string) {
  return {
    id,
    status,
    escrow_status: escrow,
    release_claimed_at: null,
    stripe_payment_intent_id: 'pi_shared',
    buyer_id: 'buyer-1',
    seller_id: `seller-${id}`,
    buyer_email: 'b@nessi.test',
    listing: { title: `Item ${id}` },
  };
}

describe('charge.dispute.created', () => {
  let rows: ReturnType<typeof order>[];

  beforeEach(() => {
    vi.clearAllMocks();
    rows = [
      order('held', 'shipped', 'held'),
      order('released', 'released', 'released'),
      order('refunded', 'refunded', 'refunded'),
    ];
    vi.mocked(createAdminClient).mockReturnValue({
      ...createFakeOrdersAdmin(rows, { members: [] }),
      auth: { admin: { getUserById: async () => ({ data: { user: null } }) } },
    } as never);
  });

  it('freezes only the orders whose money is still held', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    await handleChargeDisputeCreated(event);

    expect(rows.map((r) => [r.id, r.status, r.escrow_status])).toEqual([
      ['held', 'disputed', 'disputed'],
      ['released', 'released', 'released'],
      ['refunded', 'refunded', 'refunded'],
    ]);
    // The dispute on money already paid out is recorded, not lost.
    expect(errors).toHaveBeenCalledWith(
      expect.stringContaining('already released'),
      expect.objectContaining({ orderId: 'released', disputeId: 'dp_1' }),
    );
    errors.mockRestore();
  });

  it('tells both sides in the app even when the email cannot be sent, and logs the failure', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(sendEmail).mockRejectedValue(new Error('RESEND_API_KEY is not set'));

    await handleChargeDisputeCreated(event);
    await new Promise((r) => setTimeout(r, 0));

    const notified = vi.mocked(dispatchNotification).mock.calls.map(([n]) => n.userId);
    expect(notified).toEqual(expect.arrayContaining(['seller-held', 'buyer-1']));
    expect(errors).toHaveBeenCalledWith(
      expect.stringContaining('dispute email failed'),
      expect.anything(),
    );
    errors.mockRestore();
  });
});

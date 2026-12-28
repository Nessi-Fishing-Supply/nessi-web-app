import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/libs/supabase/admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/features/notifications/utils/dispatch-notification', () => ({
  dispatchNotification: vi.fn(),
}));
vi.mock('@/features/notifications/services/resolve-notifications', () => ({
  resolveNotificationsServer: vi.fn(async () => undefined),
}));
vi.mock('@/features/messaging/utils/notification-email', () => ({
  sendNotificationEmail: vi.fn(async () => undefined),
}));

import { createAdminClient } from '@/libs/supabase/admin';
import { resolveNotificationsServer } from '@/features/notifications/services/resolve-notifications';
import type { Offer } from '@/features/messaging/types/offer';
import { notifyOfferEvent } from '../offer-notify-server';

const offer = (o: Partial<Offer> = {}): Offer => ({
  id: 'offer-1',
  thread_id: 't1',
  listing_id: 'l1',
  buyer_id: 'buyer',
  seller_id: 'seller',
  offered_by: 'buyer',
  amount_cents: 7500,
  consumed_at: null,
  consumed_order_id: null,
  ended_at: null,
  ended_reason: null,
  status: 'accepted',
  expires_at: new Date(Date.now() + 3_600_000).toISOString(),
  parent_offer_id: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ...o,
});

describe('notifyOfferEvent settles the notification it answers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const chain = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: async () => ({
        data: { title: 'Daiwa reel', first_name: 'Sam', last_name: 'Seller', shops: null },
      }),
    };
    vi.mocked(createAdminClient).mockReturnValue({ from: () => chain } as never);
  });

  it('accepting marks the "offered" notification read and says it was accepted', async () => {
    await notifyOfferEvent('accepted', offer(), 'seller');
    expect(resolveNotificationsServer).toHaveBeenCalledWith(
      { types: ['offer_received', 'offer_countered'], offerId: 'offer-1' },
      { body: 'Daiwa reel. Accepted at $75.00.' },
    );
  });

  it('countering settles the offer it answers, not the new counter', async () => {
    await notifyOfferEvent(
      'countered',
      offer({ id: 'offer-2', parent_offer_id: 'offer-1', status: 'pending', offered_by: 'seller' }),
      'seller',
    );
    expect(resolveNotificationsServer).toHaveBeenCalledWith(
      expect.objectContaining({ offerId: 'offer-1' }),
      { body: 'Daiwa reel. Countered at $75.00.' },
    );
  });

  it('a lapsed checkout settles the "accepted" notification', async () => {
    await notifyOfferEvent('checkout_lapsed', offer(), null);
    expect(resolveNotificationsServer).toHaveBeenCalledWith(
      { types: ['offer_accepted'], offerId: 'offer-1' },
      { body: 'Daiwa reel. The checkout window closed.' },
    );
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import type { Listing } from '@/features/listings/types/listing';
import type { OrderWithListing } from '@/features/orders/types/order';
import {
  deriveHubStats,
  isShopUpgradeSnoozed,
  snoozeShopUpgrade,
} from '@/features/dashboard/utils/derive-hub-stats';
import {
  HUB_SPARKLINE_WEEKS,
  SHOP_UPGRADE_DISMISSED_KEY,
  SHOP_UPGRADE_SNOOZE_MS,
} from '@/features/dashboard/constants';

// Fixed "now": 15 Sep 2026, noon local time
const NOW = new Date(2026, 8, 15, 12, 0, 0);
const DAY = 24 * 60 * 60 * 1000;

function daysAgo(days: number): string {
  return new Date(NOW.getTime() - days * DAY).toISOString();
}

function makeListing(overrides: Partial<Listing>): Listing {
  return { id: 'l1', status: 'active', view_count: 0, watcher_count: 0, ...overrides } as Listing;
}

function makeOrder(overrides: Partial<OrderWithListing>): OrderWithListing {
  return {
    id: 'o1',
    status: 'paid',
    escrow_status: 'held',
    amount_cents: 10000,
    nessi_fee_cents: 600,
    created_at: daysAgo(1),
    buyer_accepted_at: null,
    ...overrides,
  } as OrderWithListing;
}

beforeEach(() => {
  localStorage.clear();
});

describe('deriveHubStats', () => {
  it('returns zeros, no trend and 8 empty weekly buckets for empty input', () => {
    const stats = deriveHubStats({ now: NOW });
    expect(stats.activeListings).toBe(0);
    expect(stats.draftListings).toBe(0);
    expect(stats.totalViews).toBe(0);
    expect(stats.totalWatchers).toBe(0);
    expect(stats.toShip).toBe(0);
    expect(stats.pendingEscrowCents).toBe(0);
    expect(stats.salesThisMonth).toBe(0);
    expect(stats.salesLastMonth).toBe(0);
    expect(stats.salesTrend).toBeNull();
    expect(stats.salesCount).toBe(0);
    expect(stats.weeklyOrders).toEqual(new Array(HUB_SPARKLINE_WEEKS).fill(0));
    expect(stats.ordersLast8Weeks).toBe(0);
    expect(stats.ordersThisWeek).toBe(0);
    expect(stats.nonEmptyWeeks).toBe(0);
    expect(stats.buyerActiveOrders).toBe(0);
    expect(stats.awaitingConfirmation).toBe(0);
  });

  it('counts a listing on hold as active, like the Active tab it links to', () => {
    const stats = deriveHubStats({
      now: NOW,
      listings: [
        makeListing({ id: 'a', status: 'active' }),
        makeListing({ id: 'b', status: 'reserved' }),
        makeListing({ id: 'c', status: 'sold' }),
      ],
    });
    expect(stats.activeListings).toBe(2);
  });

  it('counts active/draft listings and sums views and watchers', () => {
    const stats = deriveHubStats({
      now: NOW,
      listings: [
        makeListing({ id: 'a', status: 'active', view_count: 10, watcher_count: 2 }),
        makeListing({ id: 'b', status: 'active', view_count: 5, watcher_count: 1 }),
        makeListing({ id: 'c', status: 'draft', view_count: 0, watcher_count: 0 }),
        makeListing({ id: 'd', status: 'sold', view_count: 7, watcher_count: 3 }),
      ],
    });
    expect(stats.activeListings).toBe(2);
    expect(stats.draftListings).toBe(1);
    expect(stats.totalViews).toBe(22);
    expect(stats.totalWatchers).toBe(6);
  });

  it('counts to-ship orders and sums held escrow net of the Nessi fee', () => {
    const stats = deriveHubStats({
      now: NOW,
      sellerOrders: [
        makeOrder({
          id: '1',
          status: 'paid',
          escrow_status: 'held',
          amount_cents: 10000,
          nessi_fee_cents: 600,
        }),
        makeOrder({
          id: '2',
          status: 'shipped',
          escrow_status: 'held',
          amount_cents: 5000,
          nessi_fee_cents: 300,
        }),
        makeOrder({
          id: '3',
          status: 'released',
          escrow_status: 'released',
          amount_cents: 9000,
          nessi_fee_cents: 540,
        }),
      ],
    });
    expect(stats.toShip).toBe(1);
    expect(stats.pendingEscrowCents).toBe(9400 + 4700);
    expect(stats.salesCount).toBe(3);
  });

  it('a paid pickup is to hand over, not to ship (verify-seller #8)', () => {
    const stats = deriveHubStats({
      now: NOW,
      sellerOrders: [
        makeOrder({ id: '1', status: 'paid', fulfillment_method: 'pickup' }),
        makeOrder({ id: '2', status: 'paid', fulfillment_method: 'shipping' }),
        makeOrder({ id: '3', status: 'shipped', fulfillment_method: 'shipping' }),
      ],
    });
    expect(stats.toShip).toBe(1);
    expect(stats.toHandOver).toBe(1);
    expect(stats.withBuyer).toBe(1);
  });

  it('derives month-over-month sales trend (up, down, flat) against a meaningful base', () => {
    const thisMonth = new Date(2026, 8, 3).toISOString();
    const lastMonth = new Date(2026, 7, 20).toISOString();
    const many = (n: number, created_at: string, prefix: string) =>
      Array.from({ length: n }, (_, i) => makeOrder({ id: `${prefix}${i}`, created_at }));

    const up = deriveHubStats({
      now: NOW,
      sellerOrders: [...many(9, thisMonth, 't'), ...many(6, lastMonth, 'l')],
    });
    expect(up.salesThisMonth).toBe(9);
    expect(up.salesLastMonth).toBe(6);
    expect(up.salesTrend).toEqual({ direction: 'up', value: '+50%', period: 'vs last month' });

    const down = deriveHubStats({
      now: NOW,
      sellerOrders: [...many(3, thisMonth, 't'), ...many(6, lastMonth, 'l')],
    });
    expect(down.salesTrend).toEqual({ direction: 'down', value: '−50%', period: 'vs last month' });

    const flat = deriveHubStats({
      now: NOW,
      sellerOrders: [...many(6, thisMonth, 't'), ...many(6, lastMonth, 'l')],
    });
    expect(flat.salesTrend).toEqual({ direction: 'flat', value: '0%', period: 'vs last month' });
  });

  it('never shows a percentage over a tiny base: it says how many sold last month', () => {
    const thisMonth = new Date(2026, 8, 3).toISOString();
    const lastMonth = new Date(2026, 7, 20).toISOString();
    // Nothing yet this month after 2 last month: not "−100%".
    const quiet = deriveHubStats({
      now: NOW,
      sellerOrders: [
        makeOrder({ id: '4', created_at: lastMonth }),
        makeOrder({ id: '5', created_at: lastMonth }),
      ],
    });
    expect(quiet.salesTrend).toEqual({ direction: 'flat', value: '2', period: 'last month' });

    const small = deriveHubStats({
      now: NOW,
      sellerOrders: [
        makeOrder({ id: '1', created_at: thisMonth }),
        makeOrder({ id: '2', created_at: thisMonth }),
        makeOrder({ id: '4', created_at: lastMonth }),
      ],
    });
    expect(small.salesTrend).toEqual({ direction: 'up', value: '1', period: 'last month' });
  });

  it('has no trend when there is nothing to compare against', () => {
    const fromZero = deriveHubStats({
      now: NOW,
      sellerOrders: [makeOrder({ id: '1', created_at: new Date(2026, 8, 3).toISOString() })],
    });
    expect(fromZero.salesTrend).toBeNull();

    const none = deriveHubStats({
      now: NOW,
      sellerOrders: [makeOrder({ id: '1', created_at: daysAgo(90) })],
    });
    expect(none.salesTrend).toBeNull();
  });

  it('says where the seller’s money is: held, and released but waiting for payouts', () => {
    const stats = deriveHubStats({
      now: NOW,
      payoutsReady: false,
      sellerOrders: [
        makeOrder({ id: '1' }), // held 9400
        makeOrder({
          id: '2',
          status: 'released',
          escrow_status: 'released',
          released_at: daysAgo(2),
          amount_cents: 5000,
          nessi_fee_cents: 300,
        }),
      ],
    });
    expect(stats.heldCents).toBe(9400);
    expect(stats.releasedCents).toBe(4700);
    expect(stats.releasedAwaitingPayouts).toBe(true);
  });

  it('lists the buyer’s orders in progress, the ones needing them first, with the next step', () => {
    const stats = deriveHubStats({
      now: NOW,
      buyerOrders: [
        makeOrder({
          id: 'waiting',
          status: 'paid',
          listing: { title: 'Reel', cover_photo_url: null },
          seller: { first_name: 'Tom', last_name: 'B' },
        } as Partial<OrderWithListing>),
        makeOrder({
          id: 'check',
          status: 'delivered',
          verification_deadline: new Date(NOW.getTime() + 2 * DAY).toISOString(),
          listing: { title: 'Rod', cover_photo_url: null },
          seller: { first_name: 'Dana', last_name: 'R' },
        } as Partial<OrderWithListing>),
        makeOrder({ id: 'done', status: 'released' }),
      ],
    });
    expect(stats.buyerNextUp.map((o) => o.id)).toEqual(['check', 'waiting']);
    expect(stats.buyerNextUp[0]).toMatchObject({
      title: 'Rod',
      label: 'Check It Over',
      tone: 'action',
    });
    expect(stats.buyerNextUp[1].label).toBe('Waiting to Ship');
  });

  it('buckets seller orders into 8 weekly windows ending now, oldest first', () => {
    const stats = deriveHubStats({
      now: NOW,
      sellerOrders: [
        makeOrder({ id: '1', created_at: daysAgo(1) }), // bucket 7 (this week)
        makeOrder({ id: '2', created_at: daysAgo(8) }), // bucket 6
        makeOrder({ id: '3', created_at: daysAgo(50) }), // bucket 0
        makeOrder({ id: '4', created_at: daysAgo(60) }), // outside the window
      ],
    });
    expect(stats.weeklyOrders).toEqual([1, 0, 0, 0, 0, 0, 1, 1]);
    expect(stats.ordersLast8Weeks).toBe(3);
    expect(stats.ordersThisWeek).toBe(1);
    expect(stats.nonEmptyWeeks).toBe(3);
  });

  it('counts buyer active orders and those awaiting confirmation (delivered + verification)', () => {
    const stats = deriveHubStats({
      now: NOW,
      buyerOrders: [
        makeOrder({ id: '1', status: 'paid' }),
        makeOrder({ id: '2', status: 'shipped' }),
        makeOrder({ id: '3', status: 'delivered', buyer_accepted_at: null }),
        makeOrder({ id: '4', status: 'verification', buyer_accepted_at: null }),
        makeOrder({ id: '5', status: 'delivered', buyer_accepted_at: daysAgo(1) }),
        makeOrder({ id: '6', status: 'released' }),
      ],
    });
    expect(stats.buyerActiveOrders).toBe(5);
    expect(stats.awaitingConfirmation).toBe(2);
  });
});

describe('shop upgrade snooze', () => {
  it('is not snoozed by default and snoozes for 30 days', () => {
    expect(isShopUpgradeSnoozed(NOW)).toBe(false);
    snoozeShopUpgrade(NOW);
    expect(localStorage.getItem(SHOP_UPGRADE_DISMISSED_KEY)).toBe(
      String(NOW.getTime() + SHOP_UPGRADE_SNOOZE_MS),
    );
    expect(isShopUpgradeSnoozed(NOW)).toBe(true);
    expect(isShopUpgradeSnoozed(new Date(NOW.getTime() + 31 * DAY))).toBe(false);
  });

  it('treats garbage storage values as not snoozed', () => {
    localStorage.setItem(SHOP_UPGRADE_DISMISSED_KEY, 'nope');
    expect(isShopUpgradeSnoozed(NOW)).toBe(false);
  });
});

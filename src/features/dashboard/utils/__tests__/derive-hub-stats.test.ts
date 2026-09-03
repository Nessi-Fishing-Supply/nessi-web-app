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

  it('derives month-over-month sales trend (up, down, flat, from-zero, null)', () => {
    const thisMonth = new Date(2026, 8, 3).toISOString();
    const lastMonth = new Date(2026, 7, 20).toISOString();
    const up = deriveHubStats({
      now: NOW,
      sellerOrders: [
        makeOrder({ id: '1', created_at: thisMonth }),
        makeOrder({ id: '2', created_at: thisMonth }),
        makeOrder({ id: '3', created_at: thisMonth }),
        makeOrder({ id: '4', created_at: lastMonth }),
        makeOrder({ id: '5', created_at: lastMonth }),
      ],
    });
    expect(up.salesThisMonth).toBe(3);
    expect(up.salesLastMonth).toBe(2);
    expect(up.salesTrend).toEqual({ direction: 'up', value: '+50%', period: 'vs last month' });

    const down = deriveHubStats({
      now: NOW,
      sellerOrders: [
        makeOrder({ id: '1', created_at: thisMonth }),
        makeOrder({ id: '4', created_at: lastMonth }),
        makeOrder({ id: '5', created_at: lastMonth }),
      ],
    });
    expect(down.salesTrend).toEqual({ direction: 'down', value: '−50%', period: 'vs last month' });

    const flat = deriveHubStats({
      now: NOW,
      sellerOrders: [
        makeOrder({ id: '1', created_at: thisMonth }),
        makeOrder({ id: '4', created_at: lastMonth }),
      ],
    });
    expect(flat.salesTrend).toEqual({ direction: 'flat', value: '0%', period: 'vs last month' });

    const fromZero = deriveHubStats({
      now: NOW,
      sellerOrders: [makeOrder({ id: '1', created_at: thisMonth })],
    });
    expect(fromZero.salesTrend).toEqual({
      direction: 'up',
      value: '+100%',
      period: 'vs last month',
    });

    const none = deriveHubStats({
      now: NOW,
      sellerOrders: [makeOrder({ id: '1', created_at: daysAgo(90) })],
    });
    expect(none.salesTrend).toBeNull();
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

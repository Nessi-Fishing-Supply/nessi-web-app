import { describe, it, expect } from 'vitest';
import { buildDashboardSummary } from '@/features/dashboard/utils/build-dashboard-summary';
import type {
  DashboardSummaryRows,
  SummaryBuyerOrderRow,
  SummaryOfferRow,
  SummarySellerOrderRow,
} from '@/features/dashboard/types/summary';

// Fixed "now": 15 Sep 2026, noon local time
const NOW = new Date(2026, 8, 15, 12, 0, 0);
const DAY = 24 * 60 * 60 * 1000;
const ME = 'member-1';
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();
const inHours = (hours: number) => new Date(NOW.getTime() + hours * 60 * 60 * 1000).toISOString();

function sale(overrides: Partial<SummarySellerOrderRow> = {}): SummarySellerOrderRow {
  return {
    id: 's1',
    listing_id: 'l1',
    status: 'paid',
    escrow_status: 'held',
    fulfillment_method: 'shipping',
    amount_cents: 10000,
    nessi_fee_cents: 600,
    shipping_cost_cents: 0,
    created_at: daysAgo(1),
    shipped_at: null,
    delivered_at: null,
    verification_deadline: null,
    released_at: null,
    release_claimed_at: null,
    buyer_accepted_at: null,
    ...overrides,
  };
}

function purchase(overrides: Partial<SummaryBuyerOrderRow> = {}): SummaryBuyerOrderRow {
  return {
    id: 'b1',
    status: 'shipped',
    escrow_status: 'held',
    fulfillment_method: 'shipping',
    created_at: daysAgo(3),
    shipped_at: daysAgo(2),
    delivered_at: null,
    verification_deadline: null,
    released_at: null,
    buyer_accepted_at: null,
    carrier: 'usps',
    seller: { first_name: 'Hank', last_name: 'Reed', slug: 'hank' },
    listing: { title: 'Baitcaster', location_city: null, location_state: null, shop: null },
    ...overrides,
  };
}

function offer(overrides: Partial<SummaryOfferRow> = {}): SummaryOfferRow {
  return {
    buyer_id: 'buyer-9',
    seller_id: ME,
    offered_by: 'buyer-9',
    status: 'pending',
    expires_at: inHours(4),
    created_at: daysAgo(0),
    consumed_at: null,
    ...overrides,
  };
}

function rows(overrides: Partial<DashboardSummaryRows> = {}): DashboardSummaryRows {
  return {
    context: 'member',
    is_seller: false,
    payouts_ready: false,
    listings: { active: 0, draft: 0, views: 0, watchers: 0 },
    seller_orders: [],
    buyer_orders: [],
    offers: [],
    saved: 0,
    following: 0,
    unread_messages: 0,
    unread_notifications: 0,
    pending_invites: null,
    activity: [],
    ...overrides,
  };
}

describe('buildDashboardSummary', () => {
  it('takes listing counts from the database rather than from listing rows', () => {
    const summary = buildDashboardSummary(
      rows({ is_seller: true, listings: { active: 4, draft: 2, views: 90, watchers: 7 } }),
      { userId: ME, now: NOW },
    );
    expect(summary.stats.activeListings).toBe(4);
    expect(summary.stats.draftListings).toBe(2);
    expect(summary.stats.totalViews).toBe(90);
    expect(summary.stats.totalWatchers).toBe(7);
  });

  it('derives the selling tiles with deriveHubStats: to ship, to hand over, held, released', () => {
    const summary = buildDashboardSummary(
      rows({
        is_seller: true,
        seller_orders: [
          sale({ id: 'a' }),
          sale({ id: 'b', fulfillment_method: 'pickup' }),
          sale({
            id: 'c',
            status: 'released',
            escrow_status: 'released',
            released_at: daysAgo(2),
            created_at: daysAgo(20),
          }),
        ],
      }),
      { userId: ME, now: NOW },
    );
    expect(summary.stats.toShip).toBe(1);
    expect(summary.stats.toHandOver).toBe(1);
    expect(summary.stats.heldCents).toBe(2 * 9400);
    expect(summary.stats.releasedCents).toBe(9400);
    // Payouts are not set up, so released money waits with Nessi.
    expect(summary.stats.releasedAwaitingPayouts).toBe(true);
    expect(summary.stats.salesCount).toBe(3);
  });

  it('released money is not "waiting" once payouts are ready', () => {
    const summary = buildDashboardSummary(
      rows({
        is_seller: true,
        payouts_ready: true,
        seller_orders: [sale({ status: 'released', escrow_status: 'released' })],
      }),
      { userId: ME, now: NOW },
    );
    expect(summary.stats.releasedAwaitingPayouts).toBe(false);
  });

  it('lists the buyer orders in progress with their next step, those needing the buyer first', () => {
    const summary = buildDashboardSummary(
      rows({
        buyer_orders: [
          purchase({ id: 'on-the-way' }),
          purchase({
            id: 'to-confirm',
            status: 'verification',
            delivered_at: daysAgo(1),
            verification_deadline: inHours(48),
          }),
        ],
      }),
      { userId: ME, now: NOW },
    );
    expect(summary.stats.buyerActiveOrders).toBe(2);
    expect(summary.stats.awaitingConfirmation).toBe(1);
    expect(summary.stats.buyerNextUp.map((o) => o.id)).toEqual(['to-confirm', 'on-the-way']);
    expect(summary.stats.buyerNextUp[1].title).toBe('Baitcaster');
  });

  it('puts selling first when more waits on the member as a seller', () => {
    const summary = buildDashboardSummary(
      rows({ is_seller: true, seller_orders: [sale()], offers: [offer()] }),
      { userId: ME, now: NOW },
    );
    expect(summary.sectionOrder).toEqual({ first: 'selling', selling: 2, buying: 0 });
  });

  it('puts buying first for a member who never sold, on a tie', () => {
    const summary = buildDashboardSummary(rows(), { userId: ME, now: NOW });
    expect(summary.sectionOrder.first).toBe('buying');
  });

  it('counts an offer addressed to the member as buyer (a counter) on the buying side', () => {
    const summary = buildDashboardSummary(
      rows({
        is_seller: true,
        offers: [offer({ buyer_id: ME, seller_id: 'seller-2', offered_by: 'seller-2' })],
      }),
      { userId: ME, now: NOW },
    );
    expect(summary.sectionOrder).toEqual({ first: 'buying', selling: 0, buying: 1 });
  });

  it('passes the counts through, keeping null as "not yours to see"', () => {
    const summary = buildDashboardSummary(
      rows({
        context: 'shop',
        is_seller: true,
        listings: null,
        seller_orders: null,
        buyer_orders: null,
        offers: null,
        saved: null,
        following: null,
        unread_messages: null,
        unread_notifications: 3,
        pending_invites: 2,
      }),
      { userId: ME, now: NOW },
    );
    expect(summary.context).toBe('shop');
    expect(summary.canSeeListings).toBe(false);
    expect(summary.canSeeSales).toBe(false);
    expect(summary.counts).toEqual({
      saved: null,
      following: null,
      unreadMessages: null,
      unreadNotifications: 3,
      pendingInvites: 2,
    });
    // A shop's hub never orders by the member's own buying.
    expect(summary.sectionOrder.first).toBe('selling');
  });

  it('keeps at most five activity rows, newest first as given', () => {
    const activity = Array.from({ length: 7 }, (_, i) => ({
      id: `n${i}`,
      user_id: ME,
      type: 'item_sold' as const,
      title: null,
      body: null,
      data: null,
      link: null,
      is_read: false,
      created_at: daysAgo(i),
    }));
    const summary = buildDashboardSummary(rows({ activity }), { userId: ME, now: NOW });
    expect(summary.activity.map((n) => n.id)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4']);
  });
});

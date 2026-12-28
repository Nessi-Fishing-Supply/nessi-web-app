import { formatCount } from '@/features/shared/utils/format';
import type { Listing } from '@/features/listings/types/listing';
import type { OrderWithListing } from '@/features/orders/types/order';
import type { KpiTrend } from '@/features/dashboard/components/kpi-stat-tile';
import {
  describeBuyerOrder,
  toBuyerOrderInput,
  type BuyerOrderTone,
} from '@/features/orders/utils/buyer-order-status';
import {
  countSellerWork,
  summarizeSellerEarnings,
  toSellerOrderInput,
} from '@/features/orders/utils/seller-order-status';
import {
  HUB_SPARKLINE_WEEKS,
  SHOP_UPGRADE_DISMISSED_KEY,
  SHOP_UPGRADE_SNOOZE_MS,
} from '@/features/dashboard/constants';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const BUYER_ACTIVE_STATUSES = new Set(['paid', 'shipped', 'delivered', 'verification']);
const AWAITING_CONFIRMATION_STATUSES = new Set(['delivered', 'verification']);
const TREND_PERIOD = 'vs last month';
/** Below this many sales last month a percentage says nothing; the hub states the count. */
const TREND_MIN_BASE = 5;
const BUYER_NEXT_UP_LIMIT = 3;
const BUYER_NEXT_UP_STATUSES = new Set([...BUYER_ACTIVE_STATUSES, 'disputed']);

/** One buyer order in progress, as the hub lists it: what it is and the next step. */
export interface HubBuyerOrder {
  id: string;
  title: string;
  label: string;
  tone: BuyerOrderTone;
  headline: string;
  nextStep: string;
}

export interface HubStats {
  activeListings: number;
  draftListings: number;
  totalViews: number;
  totalWatchers: number;
  /** Paid sales to ship (shipping only). */
  toShip: number;
  /** Paid pickup sales the seller still hands over. */
  toHandOver: number;
  /** Sales shipped or collected, in the buyer's hands. */
  withBuyer: number;
  pendingEscrowCents: number;
  salesThisMonth: number;
  salesLastMonth: number;
  salesTrend: KpiTrend | null;
  salesCount: number;
  weeklyOrders: number[];
  ordersLast8Weeks: number;
  ordersThisWeek: number;
  nonEmptyWeeks: number;
  buyerActiveOrders: number;
  awaitingConfirmation: number;
  /** The buyer's orders in progress, those needing them first, at most three. */
  buyerNextUp: HubBuyerOrder[];
  /** What the seller receives for sales still held (including those releasing now). */
  heldCents: number;
  /** What the seller received for released sales. */
  releasedCents: number;
  /** Released money is waiting with Nessi because payouts are not set up. */
  releasedAwaitingPayouts: boolean;
}

export interface DeriveHubStatsInput {
  listings?: Listing[];
  sellerOrders?: OrderWithListing[];
  buyerOrders?: OrderWithListing[];
  /** The seller has a connected payout account. */
  payoutsReady?: boolean;
  now?: Date;
}

function isSameMonth(date: Date, ref: Date): boolean {
  return date.getFullYear() === ref.getFullYear() && date.getMonth() === ref.getMonth();
}

function buildSalesTrend(thisMonth: number, lastMonth: number): KpiTrend | null {
  // Nothing last month: nothing to compare. A first sale is not "+100%".
  if (lastMonth === 0) return null;
  if (lastMonth < TREND_MIN_BASE) {
    // "−100%" greeted a seller who simply had not sold yet this month. Say the count instead.
    const direction =
      thisMonth > lastMonth ? 'up' : thisMonth < lastMonth && thisMonth > 0 ? 'down' : 'flat';
    return { direction, value: formatCount(lastMonth), period: 'last month' };
  }
  if (thisMonth === lastMonth) return { direction: 'flat', value: '0%', period: TREND_PERIOD };
  const pct = Math.round((Math.abs(thisMonth - lastMonth) / lastMonth) * 100);
  return thisMonth > lastMonth
    ? { direction: 'up', value: `+${pct}%`, period: TREND_PERIOD }
    : { direction: 'down', value: `−${pct}%`, period: TREND_PERIOD };
}

/** Pure reducers over the hub's existing query payloads. `now` is injectable for tests. */
export function deriveHubStats({
  listings = [],
  sellerOrders = [],
  buyerOrders = [],
  payoutsReady = false,
  now = new Date(),
}: DeriveHubStatsInput): HubStats {
  let activeListings = 0;
  let draftListings = 0;
  let totalViews = 0;
  let totalWatchers = 0;
  for (const listing of listings) {
    // A hold is a buyer paying for an active listing: it stays Active, as on the listings page.
    if (listing.status === 'active' || listing.status === 'reserved') activeListings += 1;
    else if (listing.status === 'draft') draftListings += 1;
    totalViews += listing.view_count ?? 0;
    totalWatchers += listing.watcher_count ?? 0;
  }

  const weeklyOrders = new Array<number>(HUB_SPARKLINE_WEEKS).fill(0);
  const lastMonthRef = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const nowMs = now.getTime();
  let pendingEscrowCents = 0;
  let salesThisMonth = 0;
  let salesLastMonth = 0;
  for (const order of sellerOrders) {
    if (order.escrow_status === 'held') {
      pendingEscrowCents += order.amount_cents - order.nessi_fee_cents;
    }
    const created = new Date(order.created_at);
    if (Number.isNaN(created.getTime())) continue;
    if (isSameMonth(created, now)) salesThisMonth += 1;
    else if (isSameMonth(created, lastMonthRef)) salesLastMonth += 1;
    const weeksAgo = Math.floor(Math.max(0, nowMs - created.getTime()) / WEEK_MS);
    if (weeksAgo < HUB_SPARKLINE_WEEKS) {
      weeklyOrders[HUB_SPARKLINE_WEEKS - 1 - weeksAgo] += 1;
    }
  }

  let buyerActiveOrders = 0;
  let awaitingConfirmation = 0;
  for (const order of buyerOrders) {
    if (BUYER_ACTIVE_STATUSES.has(order.status)) buyerActiveOrders += 1;
    if (AWAITING_CONFIRMATION_STATUSES.has(order.status) && !order.buyer_accepted_at) {
      awaitingConfirmation += 1;
    }
  }

  const nextUp: (HubBuyerOrder & { rank: number })[] = [];
  for (const order of buyerOrders) {
    if (!BUYER_NEXT_UP_STATUSES.has(order.status)) continue;
    const view = describeBuyerOrder(toBuyerOrderInput(order), now);
    nextUp.push({
      id: order.id,
      title: order.listing?.title ?? 'Your Order',
      label: view.label,
      tone: view.tone,
      headline: view.headline,
      nextStep: view.nextStep,
      rank: view.tone === 'action' ? 0 : view.tone === 'attention' ? 1 : 2,
    });
  }
  const buyerNextUp = nextUp
    .sort((a, b) => a.rank - b.rank)
    .slice(0, BUYER_NEXT_UP_LIMIT)
    .map(({ rank: _rank, ...order }) => order);

  const work = countSellerWork(sellerOrders);

  const earnings = summarizeSellerEarnings(
    sellerOrders.map(toSellerOrderInput),
    { payoutsReady },
    now,
  );

  return {
    activeListings,
    draftListings,
    totalViews,
    totalWatchers,
    toShip: work.toShip,
    toHandOver: work.toHandOver,
    withBuyer: work.withBuyer,
    pendingEscrowCents,
    salesThisMonth,
    salesLastMonth,
    salesTrend: buildSalesTrend(salesThisMonth, salesLastMonth),
    salesCount: sellerOrders.length,
    weeklyOrders,
    ordersLast8Weeks: weeklyOrders.reduce((sum, n) => sum + n, 0),
    ordersThisWeek: weeklyOrders[HUB_SPARKLINE_WEEKS - 1],
    nonEmptyWeeks: weeklyOrders.filter((n) => n > 0).length,
    buyerActiveOrders,
    awaitingConfirmation,
    buyerNextUp,
    heldCents: earnings.held.cents + earnings.releasing.cents,
    releasedCents: earnings.released.cents,
    releasedAwaitingPayouts: !payoutsReady && earnings.released.cents > 0,
  };
}

/** True while a per-device snooze written by `snoozeShopUpgrade` is still in the future. */
export function isShopUpgradeSnoozed(now: Date = new Date()): boolean {
  try {
    const raw = window.localStorage.getItem(SHOP_UPGRADE_DISMISSED_KEY);
    if (!raw) return false;
    const until = Number(raw);
    return Number.isFinite(until) && until > now.getTime();
  } catch {
    return false;
  }
}

export function snoozeShopUpgrade(now: Date = new Date()): void {
  try {
    window.localStorage.setItem(
      SHOP_UPGRADE_DISMISSED_KEY,
      String(now.getTime() + SHOP_UPGRADE_SNOOZE_MS),
    );
  } catch {
    // storage unavailable (private mode) — the prompt simply shows again next visit
  }
}

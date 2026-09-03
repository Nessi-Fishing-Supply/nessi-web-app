import type { Listing } from '@/features/listings/types/listing';
import type { OrderWithListing } from '@/features/orders/types/order';
import type { KpiTrend } from '@/features/dashboard/components/kpi-stat-tile';
import {
  HUB_SPARKLINE_WEEKS,
  SHOP_UPGRADE_DISMISSED_KEY,
  SHOP_UPGRADE_SNOOZE_MS,
} from '@/features/dashboard/constants';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const BUYER_ACTIVE_STATUSES = new Set(['paid', 'shipped', 'delivered', 'verification']);
const AWAITING_CONFIRMATION_STATUSES = new Set(['delivered', 'verification']);
const TREND_PERIOD = 'vs last month';

export interface HubStats {
  activeListings: number;
  draftListings: number;
  totalViews: number;
  totalWatchers: number;
  toShip: number;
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
}

export interface DeriveHubStatsInput {
  listings?: Listing[];
  sellerOrders?: OrderWithListing[];
  buyerOrders?: OrderWithListing[];
  now?: Date;
}

function isSameMonth(date: Date, ref: Date): boolean {
  return date.getFullYear() === ref.getFullYear() && date.getMonth() === ref.getMonth();
}

function buildSalesTrend(thisMonth: number, lastMonth: number): KpiTrend | null {
  if (thisMonth === 0 && lastMonth === 0) return null;
  if (thisMonth === lastMonth) return { direction: 'flat', value: '0%', period: TREND_PERIOD };
  const pct =
    lastMonth === 0 ? 100 : Math.round((Math.abs(thisMonth - lastMonth) / lastMonth) * 100);
  return thisMonth > lastMonth
    ? { direction: 'up', value: `+${pct}%`, period: TREND_PERIOD }
    : { direction: 'down', value: `−${pct}%`, period: TREND_PERIOD };
}

/** Pure reducers over the hub's existing query payloads. `now` is injectable for tests. */
export function deriveHubStats({
  listings = [],
  sellerOrders = [],
  buyerOrders = [],
  now = new Date(),
}: DeriveHubStatsInput): HubStats {
  let activeListings = 0;
  let draftListings = 0;
  let totalViews = 0;
  let totalWatchers = 0;
  for (const listing of listings) {
    if (listing.status === 'active') activeListings += 1;
    else if (listing.status === 'draft') draftListings += 1;
    totalViews += listing.view_count ?? 0;
    totalWatchers += listing.watcher_count ?? 0;
  }

  const weeklyOrders = new Array<number>(HUB_SPARKLINE_WEEKS).fill(0);
  const lastMonthRef = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const nowMs = now.getTime();
  let toShip = 0;
  let pendingEscrowCents = 0;
  let salesThisMonth = 0;
  let salesLastMonth = 0;
  for (const order of sellerOrders) {
    if (order.status === 'paid') toShip += 1;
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

  return {
    activeListings,
    draftListings,
    totalViews,
    totalWatchers,
    toShip,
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

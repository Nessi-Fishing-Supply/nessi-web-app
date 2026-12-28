# Step 6: Account hub

Part of `../2026-09-02-redesign-sp1-navigation-shell.md` (read its Global Constraints and Execution rules first; the interface contract is `contract.md` in this folder). Spec: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` §9 step 6.

Ships the zero-endpoint Account Hub on /dashboard (derive-hub-stats reducers, useHubSummary enabled-matrix, seven hub components, ShopUpgradePrompt trigger + 30-day snooze), the global context switcher (useContextSwitch, ContextSwitcher listbox, ContextSheet mounted in AppShell), the two listing-detail "Switch" buttons and the account-page owns-shops fix. Every task leaves the app compiling and tests green: new modules land first (pure utils → hooks → presentational components), consumers are wired only after their dependency exists, and the old dashboard markup/SCSS is deleted last in the same task that swaps dashboard/page.tsx.

**Produces:** src/features/dashboard/constants.ts: SHOP_UPGRADE_DISMISSED_KEY, SHOP_UPGRADE_SNOOZE_MS, SHOP_UPGRADE_MIN_ACTIVE_LISTINGS, SHOP_UPGRADE_MIN_SALES, HUB_ACTIVITY_LIMIT, HUB_SPARKLINE_WEEKS; src/features/dashboard/utils/derive-hub-stats.ts: HubStats, DeriveHubStatsInput, deriveHubStats, isShopUpgradeSnoozed, snoozeShopUpgrade; src/features/shell/hooks/use-context-switch.ts: useContextSwitch(): { activeContext, switchToShop(shopId, shopName?), switchToMember() } — the single switch-and-toast writer ('Now acting as {name}' / 'Your context has been switched.'); src/features/shell/components/nav-gate-sheet/index.tsx: no-permission 'Switch to my profile' now calls useContextSwitch().switchToMember() then closeGate() then router.push('/dashboard/messages') (inbox) or setPendingSell(true) (sell); inline useToast/useMember/formatMemberName removed; src/features/shell/components/context-switcher/index.tsx: default ContextSwitcher, ContextSwitcherProps { className?; onSwitched? } — <ul role=listbox aria-label='Act as'> with roving tabIndex, arrows move focus only, Enter/Space/click select; src/features/shell/components/context-sheet/index.tsx: default ContextSheet — BottomSheet 'Act as' driven by useShellStore.contextSheetOpen/closeContextSheet, cta Done; mounted in AppShell after SellEntryController; src/features/dashboard/hooks/use-hub-summary.ts: HubSummary, useHubSummary() — §5 enabled matrix (isMemberCtx/isShopCtx require mounted && isAuthenticated; permission-gated hooks wait for !isPending); src/features/dashboard/components/hub-skeleton/index.tsx: default HubSkeleton (section aria-busy + role=status 'Loading your dashboard'); src/features/dashboard/components/hub-kpi-grid/index.tsx: HubKpiTile, default HubKpiGrid({ tiles, note? }); src/features/dashboard/components/hub-quick-actions/index.tsx: HubQuickAction, default HubQuickActions({ actions }); src/features/dashboard/components/hub-sales-card/index.tsx: default HubSalesCard({ weeklyOrders, ordersLast8Weeks, ordersThisWeek }); src/features/dashboard/components/hub-header/index.tsx: default HubHeader({ summary, onSwitch }) — owns the page <h1>; src/features/dashboard/components/hub-activity/index.tsx: default HubActivity({ notifications, isLoading, isError, onRetry }); src/features/dashboard/components/account-hub/index.tsx: default AccountHub() — <div> root, one <h1>, never <main>; src/app/(frontend)/dashboard/page.tsx: 'use client' wrapper rendering <AccountHub />; dashboard.module.scss keeps only .dashboardLayout/.mainContent; src/app/(frontend)/listing/[id]/listing-detail.tsx: both shop-context notices gain a Button 'Switch' (aria-label 'Switch account') → useShellStore.getState().openContextSheet(); .shopContextNotice uses --surface-raised + --color-surface-500 border, .shopContextText --color-neutral-700 (7.0:1); src/app/(frontend)/dashboard/account/page.tsx: 'You own shops' links call useContextSwitch().switchToShop(shop.id, shop.shop_name) on click before navigating to /dashboard/shop/settings; Tests: derive-hub-stats, use-context-switch (5 cases), nav-gate-sheet (+1 case), context-switcher, context-sheet, use-hub-summary, hub-skeleton, hub-kpi-grid, hub-quick-actions, hub-sales-card, hub-header, hub-activity, account-hub

**Consumes:** useIsMounted — src/features/shared/hooks/use-is-mounted.ts (step 1); KpiStatTile { trend?, isLoading? }, KpiTrend — src/features/dashboard/components/kpi-stat-tile (step 1); QuickActionCard { badgeLabel, badgeLoading } — src/features/dashboard/components/quick-action-card (step 1); Sparkline (aria-hidden, token stroke) — src/features/dashboard/components/sparkline (step 1); InlineBanner { announce } — src/components/indicators/inline-banner (step 1); BottomSheet { initialFocusRef, Close button, inert when closed } — src/components/layout/bottom-sheet (step 1); Avatar { decorative, hasDot } — src/components/controls/avatar (step 1); useShopPermissions().isPending — src/features/shops/hooks/use-shop-permissions.ts (step 1); useSellerListings(status?, enabled?), useSellerOrders(status?, enabled?), useOrders(enabled?), useWatchlist(enabled?), useFollowing(targetType?, enabled?), useNotifications(limit, enabled?) (step 1); NOTIFICATIONS*PAGE_SIZE — src/features/notifications/constants.ts (step 1); useShellStore { contextSheetOpen, openContextSheet, closeContextSheet, openSellerOnboarding, sellerOnboardingOpen, reset } — src/features/shell/stores/shell-store.ts (step 2); useAuthModalStore.getState().openLogin — src/features/shell/stores/auth-modal-store.ts (step 2); useLogout — src/features/shell/hooks/use-logout.ts (step 2); AppShell — src/features/shell/components/app-shell/index.tsx (step 4); useSellEntry — src/features/shell/hooks/use-sell-entry.ts (step 4); useContextStore, ActiveContext — src/features/context/stores/context-store.ts; useMember, formatMemberName, MemberCompleteness, StartSellingCta — src/features/members/*; useShop, useShopsByMember, useShopMembers, useShopInvites, useOwnershipTransfer, hasAccess, CreateShopCta, MAX*MEMBERS_PER_SHOP — src/features/shops/*; useUnreadCount — src/features/messaging/hooks/use-unread-count.ts; useUnreadNotificationCount, NotificationItem, Notification, NotificationsResponse — src/features/notifications/_; useSellerBalance, OrderWithListing, SellerBalance — src/features/orders/_; RecentlyViewedStrip — src/features/recently-viewed; SettingsRow — src/components/indicators/settings-row; ErrorState — src/components/indicators/error-state; Button — src/components/controls/button; FetchError — src/libs/fetch-error.ts; formatPrice — src/features/shared/utils/format.ts; useToast — src/components/indicators/toast/context.tsx

---

## Step 6 — Account hub

Prerequisites already on `main` (consume by contract name, do not recreate): step 1 (`useIsMounted`, `KpiStatTile trend?/isLoading`, `QuickActionCard badgeLabel`/`badgeLoading`, `InlineBanner announce`, `Sparkline` token colour, `BottomSheet` Close button/`inert`/`initialFocusRef`, `Avatar decorative/hasDot`, `useShopPermissions().isPending`, `enabled` params on `useSellerListings/useSellerOrders/useOrders/useWatchlist/useFollowing/useNotifications`, `NOTIFICATIONS_PAGE_SIZE`), step 2 (`useShellStore` with `contextSheetOpen/openContextSheet/closeContextSheet/openSellerOnboarding/sellerOnboardingOpen/closeGate/setPendingSell/reset`, `useAuthModalStore.getState().openLogin()`, `useLogout`), step 4 (`AppShell`, `useSellEntry`, `SellEntryController`, `NavGateSheet`), step 5 (dashboard document scroll).

Repo idioms used everywhere below (copied from `src/features/watchlist/hooks/__tests__/use-watch-status.test.tsx`, `src/components/layout/bottom-sheet/__tests__/index.test.tsx`, `src/features/messaging/components/offer-sheet/__tests__/index.test.tsx`): `/// <reference types="@testing-library/jest-dom" />`, `cleanup()` + `vi.clearAllMocks()` in `beforeEach`, `fireEvent`, auth mocked with a `vi.hoisted` state object, services mocked with `vi.hoisted(() => vi.fn())`, fresh `QueryClient({ defaultOptions: { queries: { retry: false } } })`, real Zustand stores driven with `getState()`/`reset()`, `#modal-root` created before rendering sheets.

Token facts verified in `src/styles/variables/colors.scss`: the neutral scale is `--color-neutral-100…900` (there is **no** `--color-neutral-50`); surfaces are `--surface-page` (surface-300), `--surface-raised` (surface-200), `--surface-overlay` (surface-100), `--surface-sunken` (surface-400); `--color-surface-500` exists for borders. Measured contrast: `--color-neutral-700` on `--surface-raised` = 7.0:1 (passes), `--color-neutral-500` on `--surface-raised` = 2.33:1 (fails); for reference `--color-neutral-700` on `--surface-sunken` = 5.45:1, `--color-neutral-500` on `--surface-sunken` = 1.81:1.

---

### Task 6.1: Dashboard constants + `deriveHubStats` pure reducers + snooze helpers

**Files:**

- Create: `src/features/dashboard/constants.ts`
- Create: `src/features/dashboard/utils/derive-hub-stats.ts`
- Test: `src/features/dashboard/utils/__tests__/derive-hub-stats.test.ts`

**Interfaces:**

- Consumes: `Listing` (`@/features/listings/types/listing`), `OrderWithListing` (`@/features/orders/types/order`), `KpiTrend` (exported by `@/features/dashboard/components/kpi-stat-tile` since step 1).
- Produces: `SHOP_UPGRADE_DISMISSED_KEY`, `SHOP_UPGRADE_SNOOZE_MS`, `SHOP_UPGRADE_MIN_ACTIVE_LISTINGS`, `SHOP_UPGRADE_MIN_SALES`, `HUB_ACTIVITY_LIMIT`, `HUB_SPARKLINE_WEEKS` (constants.ts); `HubStats`, `DeriveHubStatsInput`, `deriveHubStats(input): HubStats`, `isShopUpgradeSnoozed(now?): boolean`, `snoozeShopUpgrade(now?): void` (derive-hub-stats.ts).

- [ ] **Step 1: Write the failing test**

```ts
// src/features/dashboard/utils/__tests__/derive-hub-stats.test.ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/dashboard/utils/__tests__/derive-hub-stats.test.ts`
Expected: FAIL with `Failed to resolve import "@/features/dashboard/utils/derive-hub-stats"`

- [ ] **Step 3: Write minimal implementation**

```ts
// src/features/dashboard/constants.ts
/** localStorage key holding an epoch-ms timestamp until which the shop upgrade prompt is hidden. */
export const SHOP_UPGRADE_DISMISSED_KEY = 'nessi-shop-upgrade-dismissed-until';
export const SHOP_UPGRADE_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
export const SHOP_UPGRADE_MIN_ACTIVE_LISTINGS = 3;
export const SHOP_UPGRADE_MIN_SALES = 1;
/** Number of NotificationItem rows the hub Activity section shows. */
export const HUB_ACTIVITY_LIMIT = 5;
/** Number of 7-day buckets in the hub sales sparkline. */
export const HUB_SPARKLINE_WEEKS = 8;
```

```ts
// src/features/dashboard/utils/derive-hub-stats.ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/dashboard/utils/__tests__/derive-hub-stats.test.ts`
Expected: PASS (8 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/dashboard/constants.ts src/features/dashboard/utils && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/dashboard/constants.ts src/features/dashboard/utils
git commit -m "feat(dashboard): add hub constants and deriveHubStats reducers with upgrade snooze"
```

---

### Task 6.2: `useContextSwitch` hook

**Files:**

- Create: `src/features/shell/hooks/use-context-switch.ts`
- Test: `src/features/shell/hooks/__tests__/use-context-switch.test.tsx`

**Interfaces:**

- Consumes: `useContextStore` + `ActiveContext` (`@/features/context/stores/context-store`; `switchToShop(shopId: string, shopName?: string)`, `switchToMember()`), `useAuth`, `useMember(userId, enabled)` (`@/features/members/hooks/use-member`, key `['members', userId]`), `formatMemberName(first, last)` (`@/features/members/utils/format-name`), `useToast` (`@/components/indicators/toast/context`, `showToast({ type, message, description })`).
- Produces: `useContextSwitch(): { activeContext: ActiveContext; switchToShop: (shopId: string, shopName?: string | null) => void; switchToMember: () => void }`.

- [ ] **Step 1: Write the failing test**

TanStack v5 delivers query results to observers through the notifyManager's `setTimeout(0)` batch, so "the service was called" does not mean the hook's `useMember` closure has data yet. The member test therefore subscribes to the **same** `['members', 'user-1']` query inside the same `renderHook` callback: both observers update in one batch and re-render together, so when `result.current.member` is present the hook's internal observer has the same data.

```tsx
// src/features/shell/hooks/__tests__/use-context-switch.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { useContextSwitch } from '../use-context-switch';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  useContextStore.getState().reset();
  authState.user = { id: 'user-1' };
  getMember.mockResolvedValue({ id: 'user-1', first_name: 'Ava', last_name: 'Stone' });
});

describe('useContextSwitch', () => {
  it('switches to a shop, stores its name and toasts "Now acting as {shop}"', () => {
    const { result } = renderHook(() => useContextSwitch(), { wrapper: createWrapper() });
    act(() => result.current.switchToShop('shop-1', 'Reel Deals'));
    expect(useContextStore.getState().activeContext).toEqual({
      type: 'shop',
      shopId: 'shop-1',
      shopName: 'Reel Deals',
    });
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Now acting as Reel Deals',
      description: 'Your context has been switched.',
    });
  });

  it('is a no-op when already acting as that shop', () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    const { result } = renderHook(() => useContextSwitch(), { wrapper: createWrapper() });
    act(() => result.current.switchToShop('shop-1', 'Reel Deals'));
    expect(showToast).not.toHaveBeenCalled();
  });

  it('switches back to the member and toasts the members-row name', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    // Observe the same ['members','user-1'] query in the same component as the hook so the
    // hook's internal useMember observer is guaranteed to hold the row when we act.
    const { result } = renderHook(
      () => ({ ctx: useContextSwitch(), member: useMember('user-1').data }),
      { wrapper: createWrapper() },
    );
    await waitFor(() => expect(result.current.member?.first_name).toBe('Ava'));
    expect(result.current.ctx.activeContext.type).toBe('shop');
    act(() => result.current.ctx.switchToMember());
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Now acting as Ava Stone',
      description: 'Your context has been switched.',
    });
  });

  it('falls back to "your profile" when the member row has not loaded', () => {
    getMember.mockReturnValue(new Promise(() => {})); // never resolves
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    const { result } = renderHook(() => useContextSwitch(), { wrapper: createWrapper() });
    act(() => result.current.switchToMember());
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Now acting as your profile',
      description: 'Your context has been switched.',
    });
  });

  it('is a no-op when already the member', () => {
    const { result } = renderHook(() => useContextSwitch(), { wrapper: createWrapper() });
    act(() => result.current.switchToMember());
    expect(showToast).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-context-switch.test.tsx`
Expected: FAIL with `Failed to resolve import "../use-context-switch"`

- [ ] **Step 3: Write minimal implementation**

```ts
// src/features/shell/hooks/use-context-switch.ts
'use client';

import { useCallback } from 'react';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import useContextStore, { type ActiveContext } from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { formatMemberName } from '@/features/members/utils/format-name';

const SWITCH_DESCRIPTION = 'Your context has been switched.';

/**
 * The single writer used by every switch UI (ContextSwitcher, NavGateSheet, popover, account page).
 * Never navigates; query invalidation on context change is SessionEffects' store subscription.
 */
export function useContextSwitch(): {
  activeContext: ActiveContext;
  switchToShop: (shopId: string, shopName?: string | null) => void;
  switchToMember: () => void;
} {
  const { showToast } = useToast();
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user);
  const activeContext = useContextStore.use.activeContext();

  const switchToShop = useCallback(
    (shopId: string, shopName?: string | null) => {
      const current = useContextStore.getState().activeContext;
      if (current.type === 'shop' && current.shopId === shopId) return;
      useContextStore.getState().switchToShop(shopId, shopName ?? undefined);
      showToast({
        type: 'success',
        message: `Now acting as ${shopName ?? 'your shop'}`,
        description: SWITCH_DESCRIPTION,
      });
    },
    [showToast],
  );

  const switchToMember = useCallback(() => {
    if (useContextStore.getState().activeContext.type === 'member') return;
    useContextStore.getState().switchToMember();
    const name = member ? formatMemberName(member.first_name, member.last_name) : 'your profile';
    showToast({
      type: 'success',
      message: `Now acting as ${name}`,
      description: SWITCH_DESCRIPTION,
    });
  }, [member, showToast]);

  return { activeContext, switchToShop, switchToMember };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-context-switch.test.tsx`
Expected: PASS (5 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/shell/hooks/use-context-switch.ts src/features/shell/hooks/__tests__/use-context-switch.test.tsx && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/hooks/use-context-switch.ts src/features/shell/hooks/__tests__/use-context-switch.test.tsx
git commit -m "feat(shell): add useContextSwitch with acting-as toasts"
```

---

### Task 6.2b: `NavGateSheet` no-permission branch goes through `useContextSwitch`

Step 4 (Task 4.8) shipped `NavGateSheet` with a hand-rolled `handleSwitchToMember` (direct `useContextStore.getState().switchToMember()` plus an inline "Now acting as …" toast built from `useMember`/`formatMemberName`) and the comment `Step 6 replaces this inline switch + toast with useContextSwitch().switchToMember()`. This task performs that replacement so the switch-and-toast logic exists exactly once.

**Files:**

- Modify: `src/features/shell/components/nav-gate-sheet/index.tsx` (step-4 file: the `handleSwitchToMember` function, its imports, and the `memberName` derivation)
- Modify: `src/features/shell/components/nav-gate-sheet/__tests__/index.test.tsx` (step-4 file: add one case)

**Interfaces:**

- Consumes: `useContextSwitch().switchToMember()` (Task 6.2), `useShellStore` (`@/features/shell/stores/shell-store`: `gate`, `closeGate`, `setPendingSell`, `setState`, `reset`), `useRouter` (`next/navigation`), `useContextStore` (`@/features/context/stores/context-store`).
- Produces: unchanged public surface (`export default function NavGateSheet()`); behaviour: "Switch to my profile" → `switchToMember()` (toast owned by `useContextSwitch`), `closeGate()`, then `router.push('/dashboard/messages')` for `inbox-no-permission` or `setPendingSell(true)` for `sell-no-permission`.

- [ ] **Step 1: Write the failing test**

Append this case inside the existing `describe('NavGateSheet', …)` block. It is self-contained: it builds its own `QueryClientProvider` and drives the real stores. The file already has (per the step-4 idioms) `const showToast = vi.hoisted(() => vi.fn())` mocking `@/components/indicators/toast/context`, the real `useShellStore`/`useContextStore` imports, `render`/`screen`/`fireEvent` from `@testing-library/react`, and `#modal-root` created in `beforeEach`; add `import { QueryClient, QueryClientProvider } from '@tanstack/react-query';` if it is not already imported. The file must also mock `@/features/members/services/member` (Task 4.8's inline `useMember` already required it); if that mock is missing add `const getMember = vi.hoisted(() => vi.fn().mockResolvedValue(null)); vi.mock('@/features/members/services/member', () => ({ getMember }));` next to the other service mocks.

```tsx
it('no-permission "Switch to my profile" switches via useContextSwitch (one toast), closes the gate and flags pendingSell', () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
  useShellStore.setState({
    gate: { reason: 'sell-no-permission', returnFocusTo: null, continueWith: null },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <NavGateSheet />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
  expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
  expect(useShellStore.getState().gate).toBeNull();
  expect(useShellStore.getState().pendingSell).toBe(true);
  expect(showToast).toHaveBeenCalledTimes(1);
  expect(showToast).toHaveBeenCalledWith({
    type: 'success',
    message: expect.stringMatching(/^Now acting as /),
    description: 'Your context has been switched.',
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/nav-gate-sheet`
Expected: the new case FAILS — either `expect(showToast).toHaveBeenCalledWith(…)` mismatches (the step-4 inline toast does not carry `description: 'Your context has been switched.'`) or `pendingSell` is not `true`; every pre-existing case still passes.

- [ ] **Step 3: Write minimal implementation**

In `src/features/shell/components/nav-gate-sheet/index.tsx`:

1. Add the import next to the other `@/features/shell/…` imports:

```tsx
import { useContextSwitch } from '@/features/shell/hooks/use-context-switch';
```

2. Delete the three imports that only served the inline toast — the lines importing `useToast` from `'@/components/indicators/toast/context'`, `useMember` from `'@/features/members/hooks/use-member'`, and `formatMemberName` from `'@/features/members/utils/format-name'` — and delete the `const { showToast } = useToast();`, the `useMember(...)` call and the `memberName` derivation inside the component. Keep `useAuth`/`useContextStore` imports only if something else in the file still uses them (the shop-name title still reads `useContextStore.use.activeContext()`).

3. Inside the component, next to the other hooks, add:

```tsx
const { switchToMember } = useContextSwitch();
```

4. Replace the whole `handleSwitchToMember` function (and the `Step 6 replaces this inline switch + toast …` comment above it) with:

```tsx
const handleSwitchToMember = () => {
  const reason = gate?.reason;
  switchToMember(); // toast "Now acting as {member}" is owned by useContextSwitch
  closeGate();
  if (reason === 'inbox-no-permission') {
    router.push('/dashboard/messages');
  } else {
    // sell-no-permission: SellEntryController re-runs the sell entry once the context flips
    useShellStore.getState().setPendingSell(true);
  }
};
```

(`gate`, `closeGate` and `router` are the same bindings the step-4 file already reads from `useShellStore.use.gate()`, `useShellStore.use.closeGate()` and `useRouter()`; `reason` is captured before `closeGate()` nulls the gate.)

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/nav-gate-sheet src/features/shell/hooks/__tests__/use-context-switch.test.tsx`
Expected: PASS (all pre-existing nav-gate-sheet cases + the new case + 5 hook cases)

- [ ] **Step 5: Verify the duplicate is gone, then lint + typecheck**

Run: `grep -c "formatMemberName\|useMember\|useToast\|Now acting as" src/features/shell/components/nav-gate-sheet/index.tsx; grep -c "useContextSwitch" src/features/shell/components/nav-gate-sheet/index.tsx`
Expected: `0` then `2` (import + call)

Run: `pnpm exec eslint src/features/shell/components/nav-gate-sheet && pnpm typecheck`
Expected: clean (an unused `useAuth` import left behind would fail `@typescript-eslint/no-unused-vars` — remove it if flagged)

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/nav-gate-sheet
git commit -m "refactor(shell): route NavGateSheet switch-to-member through useContextSwitch"
```

---

### Task 6.3: `ContextSwitcher` listbox

**Files:**

- Create: `src/features/shell/components/context-switcher/index.tsx`
- Create: `src/features/shell/components/context-switcher/context-switcher.module.scss`
- Test: `src/features/shell/components/context-switcher/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useContextSwitch` (Task 6.2), `useIsMounted` (`@/features/shared/hooks/use-is-mounted`), `Avatar` (`@/components/controls/avatar`, `decorative` prop), `useShopsByMember` (`@/features/shops/hooks/use-shops`), `useMember`, `formatMemberName`, `useAuth`.
- Produces: `export interface ContextSwitcherProps { className?: string; onSwitched?: () => void }`, `export default function ContextSwitcher(props)`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/shell/components/context-switcher/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import ContextSwitcher from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

const getShopsByMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/shops/services/shop', () => ({ getShopsByMember }));

function renderSwitcher(props: { onSwitched?: () => void } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<ContextSwitcher {...props} />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useContextStore.getState().reset();
  authState.user = { id: 'user-1' };
  getMember.mockResolvedValue({
    id: 'user-1',
    first_name: 'Ava',
    last_name: 'Stone',
    avatar_url: null,
  });
  getShopsByMember.mockResolvedValue([
    { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null },
    { id: 'shop-2', shop_name: 'Fly Co', avatar_url: null },
  ]);
});

describe('ContextSwitcher', () => {
  it('renders an "Act as" listbox with the member row selected and one option per shop', async () => {
    renderSwitcher();
    expect(screen.getByRole('listbox', { name: 'Act as' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveTextContent('Ava Stone');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveTextContent('Reel Deals');
    expect(options[1]).toHaveAttribute('aria-selected', 'false');
  });

  it('ArrowDown moves focus without changing the selection', async () => {
    renderSwitcher();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
    const options = screen.getAllByRole('option');
    options[0].focus();
    fireEvent.keyDown(options[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(options[1]);
    expect(options[1]).toHaveAttribute('tabindex', '0');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveAttribute('aria-selected', 'false');
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
  });

  it('Enter selects the focused shop, updates the store, toasts and calls onSwitched', async () => {
    const onSwitched = vi.fn();
    renderSwitcher({ onSwitched });
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
    const options = screen.getAllByRole('option');
    fireEvent.keyDown(options[1], { key: 'Enter' });
    expect(useContextStore.getState().activeContext).toEqual({
      type: 'shop',
      shopId: 'shop-1',
      shopName: 'Reel Deals',
    });
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Now acting as Reel Deals' }),
    );
    expect(onSwitched).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true');
  });

  it('click selects the member row when a shop is active', async () => {
    useContextStore.getState().switchToShop('shop-2', 'Fly Co');
    renderSwitcher();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(3));
    expect(screen.getAllByRole('option')[2]).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getAllByRole('option')[0]);
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/context-switcher/__tests__/index.test.tsx`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

```tsx
// src/features/shell/components/context-switcher/index.tsx
'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { HiCheck } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import { useAuth } from '@/features/auth/context';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { useMember } from '@/features/members/hooks/use-member';
import { formatMemberName } from '@/features/members/utils/format-name';
import { useShopsByMember } from '@/features/shops/hooks/use-shops';
import { useContextSwitch } from '@/features/shell/hooks/use-context-switch';
import styles from './context-switcher.module.scss';

export interface ContextSwitcherProps {
  className?: string;
  onSwitched?: () => void;
}

interface SwitcherOption {
  id: string;
  kind: 'member' | 'shop';
  name: string;
  hint: string;
  avatarUrl?: string;
  colorSeed: string;
  select: () => void;
}

/**
 * APG listbox with selection NOT following focus: arrows/Home/End move focus only,
 * Enter/Space/click select (a selection triggers a context switch).
 */
export default function ContextSwitcher({ className, onSwitched }: ContextSwitcherProps) {
  const mounted = useIsMounted();
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user);
  const { data: shops = [] } = useShopsByMember(user?.id ?? '', !!user);
  const { activeContext, switchToShop, switchToMember } = useContextSwitch();
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);

  const memberName = member
    ? formatMemberName(member.first_name, member.last_name)
    : 'Your profile';
  const options: SwitcherOption[] = [
    {
      id: 'member',
      kind: 'member',
      name: memberName,
      hint: 'Personal profile',
      avatarUrl: member?.avatar_url ?? undefined,
      colorSeed: user?.id ?? 'member',
      select: () => {
        switchToMember();
        onSwitched?.();
      },
    },
    ...shops.map<SwitcherOption>((shop) => ({
      id: shop.id,
      kind: 'shop',
      name: shop.shop_name,
      hint: 'Shop',
      avatarUrl: shop.avatar_url ?? undefined,
      colorSeed: shop.id,
      select: () => {
        switchToShop(shop.id, shop.shop_name);
        onSwitched?.();
      },
    })),
  ];

  const selectedId = mounted && activeContext.type === 'shop' ? activeContext.shopId : 'member';
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.id === selectedId),
  );
  const tabbableIndex =
    focusIndex !== null && focusIndex < options.length ? focusIndex : selectedIndex;

  const moveFocus = (index: number) => {
    const next = (index + options.length) % options.length;
    setFocusIndex(next);
    itemRefs.current[next]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLLIElement>, index: number) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveFocus(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveFocus(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        moveFocus(0);
        break;
      case 'End':
        event.preventDefault();
        moveFocus(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        options[index].select();
        break;
      default:
        break;
    }
  };

  return (
    <ul
      role="listbox"
      aria-label="Act as"
      className={`${styles.list}${className ? ` ${className}` : ''}`}
    >
      {options.map((option, index) => {
        const selected = option.id === selectedId;
        return (
          <li
            key={option.id}
            role="option"
            aria-selected={selected}
            tabIndex={index === tabbableIndex ? 0 : -1}
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            className={`${styles.option}${selected ? ` ${styles.selected}` : ''}`}
            onClick={option.select}
            onKeyDown={(event) => handleKeyDown(event, index)}
            onFocus={() => setFocusIndex(index)}
          >
            <Avatar
              size="sm"
              name={option.name}
              imageUrl={option.avatarUrl}
              isShop={option.kind === 'shop'}
              colorSeed={option.colorSeed}
              decorative
            />
            <span className={styles.text}>
              <span className={styles.name}>{option.name}</span>
              <span className={styles.hint}>{option.hint}</span>
            </span>
            {selected && <HiCheck className={styles.check} aria-hidden="true" />}
          </li>
        );
      })}
    </ul>
  );
}
```

```scss
// src/features/shell/components/context-switcher/context-switcher.module.scss
@use '@/styles/mixins/breakpoints' as *;

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-100);
}

.option {
  display: flex;
  align-items: center;
  gap: var(--spacing-300);
  min-height: var(--min-touch-target);
  padding: var(--spacing-200) var(--spacing-300);
  border-radius: var(--radius-300);
  cursor: pointer;
  transition: background-color var(--duration-200) var(--easing-out);

  &:hover {
    background: var(--surface-sunken);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
}

.selected {
  background: var(--surface-overlay);
}

.text {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.name {
  font-size: var(--font-size-600);
  font-weight: var(--font-weight-500);
  color: var(--color-neutral-900);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hint {
  font-size: var(--font-size-400);
  color: var(--color-neutral-700);
}

.check {
  width: var(--spacing-500);
  height: var(--spacing-500);
  flex-shrink: 0;
  color: var(--color-primary-500);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/context-switcher/__tests__/index.test.tsx`
Expected: PASS (4 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/shell/components/context-switcher && pnpm exec stylelint 'src/features/shell/components/context-switcher/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/context-switcher
git commit -m "feat(shell): add ContextSwitcher listbox with roving focus"
```

---

### Task 6.4: `ContextSheet` + mount in `AppShell`

**Files:**

- Create: `src/features/shell/components/context-sheet/index.tsx`
- Create: `src/features/shell/components/context-sheet/context-sheet.module.scss`
- Test: `src/features/shell/components/context-sheet/__tests__/index.test.tsx`
- Modify: `src/features/shell/components/app-shell/index.tsx` (created in step 4 — add one import and render `<ContextSheet />` directly after `<SellEntryController />`)
- Modify: `src/features/shell/components/app-shell/__tests__/index.test.tsx` (step 4 file — add a component mock + one assertion)

**Interfaces:**

- Consumes: `BottomSheet` (`@/components/layout/bottom-sheet`; step 1 adds the `aria-label="Close"` button and `inert` when closed), `useShellStore` (`@/features/shell/stores/shell-store`: `contextSheetOpen`, `openContextSheet`, `closeContextSheet`, `reset`), `ContextSwitcher` (Task 6.3).
- Produces: `export default function ContextSheet()`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/shell/components/context-sheet/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useShellStore from '@/features/shell/stores/shell-store';
import useContextStore from '@/features/context/stores/context-store';
import ContextSheet from '../index';

const authState = vi.hoisted(() => ({ user: { id: 'user-1' } as { id: string } | null }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({ user: authState.user, isAuthenticated: !!authState.user, isLoading: false }),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));
const getShopsByMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/shops/services/shop', () => ({ getShopsByMember }));

function renderSheet() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<ContextSheet />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useShellStore.getState().reset();
  useContextStore.getState().reset();
  getMember.mockResolvedValue({
    id: 'user-1',
    first_name: 'Ava',
    last_name: 'Stone',
    avatar_url: null,
  });
  getShopsByMember.mockResolvedValue([]);
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

describe('ContextSheet', () => {
  it('is hidden until openContextSheet() is called, then shows the "Act as" dialog', () => {
    renderSheet();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => useShellStore.getState().openContextSheet());
    expect(screen.getByRole('dialog', { name: 'Act as' })).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Act as' })).toBeInTheDocument();
  });

  it('"Done" closes the sheet via the store', () => {
    renderSheet();
    act(() => useShellStore.getState().openContextSheet());
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(useShellStore.getState().contextSheetOpen).toBe(false);
  });

  it('exposes the BottomSheet Close button', () => {
    renderSheet();
    act(() => useShellStore.getState().openContextSheet());
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(useShellStore.getState().contextSheetOpen).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/context-sheet/__tests__/index.test.tsx`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

```tsx
// src/features/shell/components/context-sheet/index.tsx
'use client';

import BottomSheet from '@/components/layout/bottom-sheet';
import useShellStore from '@/features/shell/stores/shell-store';
import ContextSwitcher from '@/features/shell/components/context-switcher';
import styles from './context-sheet.module.scss';

/** Global "Act as" sheet; opened from anywhere via useShellStore.getState().openContextSheet(). */
export default function ContextSheet() {
  const contextSheetOpen = useShellStore.use.contextSheetOpen();
  const closeContextSheet = useShellStore.use.closeContextSheet();

  return (
    <BottomSheet
      title="Act as"
      isOpen={contextSheetOpen}
      onClose={closeContextSheet}
      cta={{ label: 'Done', onClick: closeContextSheet }}
    >
      <ContextSwitcher className={styles.switcher} />
    </BottomSheet>
  );
}
```

```scss
// src/features/shell/components/context-sheet/context-sheet.module.scss
.switcher {
  padding-bottom: var(--spacing-300);
}
```

Then in `src/features/shell/components/app-shell/index.tsx` (step 4 file) add the import next to the other shell component imports and render the sheet directly after `<SellEntryController />`:

```tsx
import ContextSheet from '@/features/shell/components/context-sheet';
// …inside the returned tree, after <SellEntryController />:
<ContextSheet />;
```

In `src/features/shell/components/app-shell/__tests__/index.test.tsx` add, next to the file's other `vi.mock` calls, a lightweight mock so the shell test stays isolated from the switcher's queries, and one assertion in an existing render test:

```tsx
vi.mock('@/features/shell/components/context-sheet', () => ({
  default: () => <div data-testid="context-sheet" />,
}));
// in the test that renders <AppShell> on pathname '/':
expect(screen.getByTestId('context-sheet')).toBeInTheDocument();
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/context-sheet src/features/shell/components/app-shell`
Expected: PASS (3 new tests + the step-4 app-shell suite)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/shell/components/context-sheet src/features/shell/components/app-shell && pnpm exec stylelint 'src/features/shell/components/context-sheet/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/context-sheet src/features/shell/components/app-shell
git commit -m "feat(shell): add global ContextSheet and mount it in AppShell"
```

---

### Task 6.5: Wire consumers — listing-detail "Switch" buttons + account-page owns-shops fix

**Files:**

- Modify: `src/app/(frontend)/listing/[id]/listing-detail.tsx:28` (imports), `:221-227` (own-shop prompt), `:245-250` (shop-ctx prompt)
- Modify: `src/app/(frontend)/listing/[id]/listing-detail.module.scss:152-165` (`.shopContextNotice` + `.shopContextText`)
- Modify: `src/app/(frontend)/dashboard/account/page.tsx:20` (imports) and the `ownedShops.map` block currently at `:190-200` (was `:195-207` when this plan was written; step 2's `useLogout` migration net-removed 6 lines above it) (step 2 already changed lines 8 and 35–61 of this file for `useLogout`; locate the block by its `aria-label={`Go to ${shop.shop_name} settings`}` text)

**Interfaces:**

- Consumes: `useShellStore.getState().openContextSheet()` (step 2; sheet mounted in Task 6.4), `useContextSwitch().switchToShop(shopId, shopName)` (Task 6.2), `Button` (`@/components/controls/button`; props `style`, `outline`, `ariaLabel`, `onClick`).
- Produces: nothing new (behaviour only).

Neither file has a unit test today and both render a dozen data-bound children, so this task uses verification commands instead of a new unit test (the Playwright check is in the step verification).

- [ ] **Step 1: Verify the current behaviour is absent**

Run: `grep -c "openContextSheet" "src/app/(frontend)/listing/[id]/listing-detail.tsx"; grep -c "useContextSwitch" "src/app/(frontend)/dashboard/account/page.tsx"; grep -c "color-neutral-50)" "src/app/(frontend)/listing/[id]/listing-detail.module.scss"`
Expected: `0`, `0` and `1` (the non-existent token is still referenced)

- [ ] **Step 2: Apply the listing-detail change**

After line 28 (`import useContextStore …`) add:

```tsx
import useShellStore from '@/features/shell/stores/shell-store';
```

Replace lines 221–227 (the `isOwnShopListing` notice) with:

```tsx
          ) : isOwnShopListing ? (
            <>
              <div className={styles.shopContextNotice}>
                <span className={styles.shopContextText}>
                  You&apos;re an admin of {ownShopName ?? 'this shop'}. Switch to edit this listing.
                </span>
                <Button
                  style="secondary"
                  outline
                  ariaLabel="Switch account"
                  onClick={() => useShellStore.getState().openContextSheet()}
                >
                  Switch
                </Button>
              </div>
```

Replace lines 245–250 (the `isShopContext` notice) with:

```tsx
          ) : isShopContext ? (
            <div className={styles.shopContextNotice}>
              <span className={styles.shopContextText}>
                Switch to your member account to purchase
              </span>
              <Button
                style="secondary"
                outline
                ariaLabel="Switch account"
                onClick={() => useShellStore.getState().openContextSheet()}
              >
                Switch
              </Button>
            </div>
```

In `listing-detail.module.scss` replace lines 152–165 (the `.shopContextNotice` and `.shopContextText` blocks) with the token-only version below. `--color-neutral-50` does not exist in `src/styles/variables/colors.scss` (the scale starts at 100), so the notice becomes a card surface per spec §11.4 (`--surface-raised`) with a `--color-surface-500` hairline; the text moves from `--color-neutral-500` (2.33:1 on that surface) to `--color-neutral-700` (7.0:1) and its raw `font-weight: 500` becomes the token:

```scss
.shopContextNotice {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-300);
  padding: var(--spacing-400);
  background: var(--surface-raised);
  border: 1px solid var(--color-surface-500);
  border-radius: var(--radius-300);
  text-align: center;
  margin-bottom: var(--spacing-600);
}

.shopContextText {
  font-size: var(--font-size-500);
  font-weight: var(--font-weight-500);
  color: var(--color-neutral-700);
}
```

- [ ] **Step 3: Apply the account-page change**

After line 20 (`import type { Member } …`) add:

```tsx
import { useContextSwitch } from '@/features/shell/hooks/use-context-switch';
```

Inside `Account()` next to the other hooks (after the `useToast()` line) add:

```tsx
const { switchToShop } = useContextSwitch();
```

Replace the `<Link href="/dashboard/shop/settings" …>` inside `ownedShops.map` with the following. **Locate it by that `href`, not by line number** — it currently sits at `:192-198`, but the plan's original `198–204` now spans the Link's closing tag, `</li>`, the `))}` map close, `</ul>` and the opening of the delete-actions block, so applying the old range literally would shred the JSX:

```tsx
<Link
  href="/dashboard/shop/settings"
  className={styles.shopLink}
  aria-label={`Go to ${shop.shop_name} settings`}
  onClick={() => switchToShop(shop.id, shop.shop_name)}
>
  {shop.shop_name}
</Link>
```

(`switchToShop` writes the Zustand store synchronously in the click handler, so `ShopRouteGuard` sees shop context when `/dashboard/shop/settings` mounts and no longer bounces with "Switched to member".)

- [ ] **Step 4: Verify**

Run: `grep -c "openContextSheet" "src/app/(frontend)/listing/[id]/listing-detail.tsx"; grep -c "switchToShop(shop.id, shop.shop_name)" "src/app/(frontend)/dashboard/account/page.tsx"; grep -c "color-neutral-50)" "src/app/(frontend)/listing/[id]/listing-detail.module.scss"; grep -c "surface-raised" "src/app/(frontend)/listing/[id]/listing-detail.module.scss"`
Expected: `2`, `1`, `0`, `1`

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint "src/app/(frontend)/listing/[id]/listing-detail.tsx" "src/app/(frontend)/dashboard/account/page.tsx" && pnpm exec stylelint "src/app/(frontend)/listing/[id]/*.scss" && pnpm typecheck && pnpm format:check`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/listing/[id]/listing-detail.tsx" "src/app/(frontend)/listing/[id]/listing-detail.module.scss" "src/app/(frontend)/dashboard/account/page.tsx"
git commit -m "fix(context): open the context sheet from listing prompts and switch shop before owner settings link"
```

---

### Task 6.6: `useHubSummary` — the §5 enabled matrix

**Files:**

- Create: `src/features/dashboard/hooks/use-hub-summary.ts`
- Test: `src/features/dashboard/hooks/__tests__/use-hub-summary.test.tsx`

**Interfaces:**

- Consumes: `useIsMounted`, `useAuth`, `useContextStore`, `useMember`, `useShop`/`useShopsByMember`/`useShopMembers` (`@/features/shops/hooks/use-shops`), `useShopPermissions` (`isPending`), `useShopInvites`, `useOwnershipTransfer`, `hasAccess`, `useSellerListings(status?, enabled?)`, `useSellerOrders(status?, enabled?)`, `useOrders(enabled?)`, `useWatchlist(enabled?)`, `useFollowing(targetType?, enabled?)`, `useUnreadCount(enabled)`, `useUnreadNotificationCount(enabled)`, `useNotifications(limit, enabled)`, `useSellerBalance(enabled)`, `NOTIFICATIONS_PAGE_SIZE`, `deriveHubStats`/`isShopUpgradeSnoozed` (Task 6.1), `SHOP_UPGRADE_MIN_*` (Task 6.1).
- Produces: `export interface HubSummary { … }` (exact shape below), `export function useHubSummary(): HubSummary`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/dashboard/hooks/__tests__/use-hub-summary.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { snoozeShopUpgrade } from '@/features/dashboard/utils/derive-hub-stats';
import { useHubSummary } from '../use-hub-summary';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const svc = vi.hoisted(() => ({
  getMember: vi.fn(),
  getShop: vi.fn(),
  getShopsByMember: vi.fn(),
  getShopMembers: vi.fn(),
  getMyShopRole: vi.fn(),
  getShopInvites: vi.fn(),
  getOwnershipTransfer: vi.fn(),
  getSellerListings: vi.fn(),
  getSellerOrders: vi.fn(),
  getOrders: vi.fn(),
  getSellerBalance: vi.fn(),
  getWatchedListings: vi.fn(),
  getFollowing: vi.fn(),
  getMessagingUnreadCount: vi.fn(),
  getNotifications: vi.fn(),
  getNotificationUnreadCount: vi.fn(),
}));
vi.mock('@/features/members/services/member', () => ({ getMember: svc.getMember }));
vi.mock('@/features/shops/services/shop', () => ({
  getShop: svc.getShop,
  getShopsByMember: svc.getShopsByMember,
  getShopMembers: svc.getShopMembers,
  getMyShopRole: svc.getMyShopRole,
}));
vi.mock('@/features/shops/services/shop-invites', () => ({ getShopInvites: svc.getShopInvites }));
vi.mock('@/features/shops/services/shop-ownership-transfer', () => ({
  getOwnershipTransfer: svc.getOwnershipTransfer,
}));
vi.mock('@/features/listings/services/listing', () => ({
  getSellerListings: svc.getSellerListings,
}));
vi.mock('@/features/orders/services/order', () => ({
  getSellerOrders: svc.getSellerOrders,
  getOrders: svc.getOrders,
}));
vi.mock('@/features/orders/services/payout', () => ({ getSellerBalance: svc.getSellerBalance }));
vi.mock('@/features/watchlist/services/watchlist', () => ({
  getWatchedListings: svc.getWatchedListings,
}));
vi.mock('@/features/follows/services/follow', () => ({ getFollowing: svc.getFollowing }));
vi.mock('@/features/messaging/services/messaging', () => ({
  getUnreadCount: svc.getMessagingUnreadCount,
}));
vi.mock('@/features/notifications/services/notifications', () => ({
  getNotifications: svc.getNotifications,
  getUnreadCount: svc.getNotificationUnreadCount,
}));

const member = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  first_name: 'Ava',
  last_name: 'Stone',
  is_seller: false,
  is_stripe_connected: false,
  ...overrides,
});
const listing = (id: string, status = 'active') => ({
  id,
  status,
  view_count: 1,
  watcher_count: 0,
});
const role = (permissions: Record<string, string>) => ({
  shop_roles: { name: 'Role', slug: 'role', permissions },
});
const NONE = {
  listings: 'none',
  pricing: 'none',
  orders: 'none',
  messaging: 'none',
  shop_settings: 'none',
  members: 'none',
};

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  useContextStore.getState().reset();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  svc.getMember.mockResolvedValue(member());
  svc.getShop.mockResolvedValue({ id: 'shop-1', shop_name: 'Reel Deals', slug: 'reel-deals' });
  svc.getShopsByMember.mockResolvedValue([]);
  svc.getShopMembers.mockResolvedValue([]);
  svc.getMyShopRole.mockResolvedValue(role(NONE));
  svc.getShopInvites.mockResolvedValue([]);
  svc.getOwnershipTransfer.mockResolvedValue(null);
  svc.getSellerListings.mockResolvedValue([]);
  svc.getSellerOrders.mockResolvedValue([]);
  svc.getOrders.mockResolvedValue([]);
  svc.getSellerBalance.mockResolvedValue({ available: 0, pending: 0 });
  svc.getWatchedListings.mockResolvedValue([]);
  svc.getFollowing.mockResolvedValue([]);
  svc.getMessagingUnreadCount.mockResolvedValue({ count: 0 });
  svc.getNotifications.mockResolvedValue({ notifications: [], total: 0 });
  svc.getNotificationUnreadCount.mockResolvedValue({ count: 0 });
});

describe('useHubSummary', () => {
  it('calls no service for a guest', () => {
    authState.user = null;
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    for (const fn of Object.values(svc)) expect(fn).not.toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.orders.fetchStatus).toBe('idle');
  });

  it('member (non-seller): buyer queries run, seller queries stay idle', async () => {
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.member?.id).toBe('user-1'));
    await waitFor(() => expect(svc.getOrders).toHaveBeenCalledTimes(1));
    expect(svc.getWatchedListings).toHaveBeenCalledTimes(1);
    expect(svc.getFollowing).toHaveBeenCalledTimes(1);
    expect(svc.getMessagingUnreadCount).toHaveBeenCalledTimes(1);
    expect(svc.getNotificationUnreadCount).toHaveBeenCalledTimes(1);
    expect(svc.getNotifications).toHaveBeenCalledWith(20);
    expect(svc.getSellerListings).not.toHaveBeenCalled();
    expect(svc.getSellerOrders).not.toHaveBeenCalled();
    expect(svc.getSellerBalance).not.toHaveBeenCalled();
    expect(result.current.isMemberCtx).toBe(true);
    expect(result.current.isSeller).toBe(false);
    expect(result.current.listings.fetchStatus).toBe('idle');
  });

  it('member seller with Stripe: seller queries run and stats are derived', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true, is_stripe_connected: true }));
    svc.getSellerListings.mockResolvedValue([listing('a'), listing('b'), listing('c', 'draft')]);
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.stats.activeListings).toBe(2));
    expect(result.current.stats.draftListings).toBe(1);
    expect(svc.getSellerOrders).toHaveBeenCalledTimes(1);
    expect(svc.getSellerBalance).toHaveBeenCalledTimes(1);
    expect(result.current.isSeller).toBe(true);
  });

  it('seller without Stripe never requests the balance', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(svc.getSellerListings).toHaveBeenCalled());
    expect(svc.getSellerBalance).not.toHaveBeenCalled();
    expect(result.current.balance.fetchStatus).toBe('idle');
  });

  it('shop ctx with listings-only role: no members/messaging/balance/personal-order requests', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    svc.getMyShopRole.mockResolvedValue(role({ ...NONE, listings: 'view' }));
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.permsReady).toBe(true));
    await waitFor(() => expect(svc.getSellerListings).toHaveBeenCalledTimes(1));
    expect(result.current.isShopCtx).toBe(true);
    expect(result.current.can('listings')).toBe(true);
    expect(result.current.can('members')).toBe(false);
    expect(svc.getShopInvites).not.toHaveBeenCalled();
    expect(svc.getOwnershipTransfer).not.toHaveBeenCalled();
    expect(svc.getShopMembers).not.toHaveBeenCalled();
    expect(svc.getMessagingUnreadCount).not.toHaveBeenCalled();
    expect(svc.getSellerBalance).not.toHaveBeenCalled();
    expect(svc.getSellerOrders).not.toHaveBeenCalled();
    expect(svc.getOrders).not.toHaveBeenCalled();
    expect(svc.getWatchedListings).not.toHaveBeenCalled();
    expect(svc.getFollowing).not.toHaveBeenCalled();
    expect(svc.getNotifications).toHaveBeenCalledWith(20);
    expect(svc.getShop).toHaveBeenCalledWith('shop-1');
  });

  it('shop ctx: nothing permission-gated fires while permissions are pending; all fire once resolved with full access', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    let resolveRole: (value: unknown) => void = () => {};
    svc.getMyShopRole.mockReturnValue(new Promise((resolve) => (resolveRole = resolve)));
    const { result } = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(svc.getMyShopRole).toHaveBeenCalled());
    expect(result.current.permsReady).toBe(false);
    expect(svc.getSellerListings).not.toHaveBeenCalled();
    expect(svc.getShopInvites).not.toHaveBeenCalled();
    resolveRole(
      role({
        ...NONE,
        listings: 'full',
        messaging: 'full',
        members: 'full',
        shop_settings: 'full',
      }),
    );
    await waitFor(() => expect(result.current.permsReady).toBe(true));
    await waitFor(() => expect(svc.getShopInvites).toHaveBeenCalledWith('shop-1'));
    expect(svc.getOwnershipTransfer).toHaveBeenCalledWith('shop-1');
    expect(svc.getShopMembers).toHaveBeenCalledWith('shop-1');
    expect(svc.getMessagingUnreadCount).toHaveBeenCalledTimes(1);
    expect(svc.getSellerListings).toHaveBeenCalledTimes(1);
  });

  it('showShopUpgrade: seller, no shops, 3 active listings → true; snoozed → false', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    svc.getSellerListings.mockResolvedValue([listing('a'), listing('b'), listing('c')]);
    const first = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(first.result.current.showShopUpgrade).toBe(true));
    expect(first.result.current.hasShops).toBe(false);
    snoozeShopUpgrade();
    const second = renderHook(() => useHubSummary(), { wrapper: createWrapper() });
    await waitFor(() => expect(second.result.current.stats.activeListings).toBe(3));
    expect(second.result.current.showShopUpgrade).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/dashboard/hooks/__tests__/use-hub-summary.test.tsx`
Expected: FAIL with `Failed to resolve import "../use-hub-summary"`

- [ ] **Step 3: Write minimal implementation**

```ts
// src/features/dashboard/hooks/use-hub-summary.ts
'use client';

import { useCallback, useMemo } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { useAuth } from '@/features/auth/context';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import type { Member } from '@/features/members/types/member';
import { useShop, useShopMembers, useShopsByMember } from '@/features/shops/hooks/use-shops';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { useShopInvites } from '@/features/shops/hooks/use-shop-invites';
import { useOwnershipTransfer } from '@/features/shops/hooks/use-ownership-transfer';
import { hasAccess } from '@/features/shops/utils/check-permission';
import type { ShopPermissionFeature, ShopPermissions } from '@/features/shops/types/permissions';
import type { OwnershipTransfer, Shop, ShopMember } from '@/features/shops/types/shop';
import type { ShopInviteWithInviter } from '@/features/shops/types/invite';
import { useSellerListings } from '@/features/listings/hooks/use-listings';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { useSellerOrders } from '@/features/orders/hooks/use-seller-orders';
import { useOrders } from '@/features/orders/hooks/use-orders';
import { useSellerBalance } from '@/features/orders/hooks/use-seller-balance';
import type { OrderWithListing } from '@/features/orders/types/order';
import type { SellerBalance } from '@/features/orders/types/payout';
import { useWatchlist } from '@/features/watchlist/hooks/use-watchlist';
import type { WatchedListing } from '@/features/watchlist/types/watcher';
import { useFollowing } from '@/features/follows/hooks/use-following';
import type { FollowingItem } from '@/features/follows/types/follow';
import { useUnreadCount } from '@/features/messaging/hooks/use-unread-count';
import { useUnreadNotificationCount } from '@/features/notifications/hooks/use-unread-notification-count';
import { useNotifications } from '@/features/notifications/hooks/use-notifications';
import { NOTIFICATIONS_PAGE_SIZE } from '@/features/notifications/constants';
import type { NotificationsResponse } from '@/features/notifications/types/notification';
import {
  deriveHubStats,
  isShopUpgradeSnoozed,
  type HubStats,
} from '@/features/dashboard/utils/derive-hub-stats';
import {
  SHOP_UPGRADE_MIN_ACTIVE_LISTINGS,
  SHOP_UPGRADE_MIN_SALES,
} from '@/features/dashboard/constants';

export interface HubSummary {
  mounted: boolean;
  isAuthenticated: boolean;
  authLoading: boolean;
  isMemberCtx: boolean;
  isShopCtx: boolean;
  permsReady: boolean;
  can: (feature: ShopPermissionFeature) => boolean;
  isSeller: boolean;
  hasShops: boolean;
  user: User | null;
  member: Member | null | undefined;
  memberLoading: boolean;
  shops: Shop[];
  shopsLoading: boolean;
  shop: Shop | null | undefined;
  permissions: ShopPermissions;
  listings: UseQueryResult<ListingWithPhotos[]>;
  sellerOrders: UseQueryResult<OrderWithListing[]>;
  orders: UseQueryResult<OrderWithListing[]>;
  watchlist: UseQueryResult<WatchedListing[]>;
  following: UseQueryResult<FollowingItem[]>;
  unreadMessages: UseQueryResult<{ count: number }>;
  unreadNotifications: UseQueryResult<{ count: number }>;
  notifications: UseQueryResult<NotificationsResponse>;
  balance: UseQueryResult<SellerBalance>;
  invites: UseQueryResult<ShopInviteWithInviter[]>;
  ownershipTransfer: UseQueryResult<OwnershipTransfer | null>;
  shopMembers: UseQueryResult<ShopMember[]>;
  stats: HubStats;
  showShopUpgrade: boolean;
}

/**
 * Client-side composition of the hub's data with the §5 `enabled` matrix.
 * Every hook below carries its `enabled` expression inline; a hook not listed here is not called
 * from the hub. `isMemberCtx`/`isShopCtx` additionally require `isAuthenticated` so a guest or a
 * still-loading session never fires a request (the hub only renders for signed-in members).
 */
export function useHubSummary(): HubSummary {
  const mounted = useIsMounted();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const activeContext = useContextStore.use.activeContext();

  const isMemberCtx = mounted && isAuthenticated && activeContext.type === 'member';
  const isShopCtx = mounted && isAuthenticated && activeContext.type === 'shop';
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';

  const memberQuery = useMember(user?.id ?? '', !!user); // enabled: !!user
  const shopsQuery = useShopsByMember(user?.id ?? '', !!user); // enabled: !!user
  const shopQuery = useShop(shopId, isShopCtx); // enabled: isShopCtx
  const { permissions, isPending } = useShopPermissions(shopId); // internal enabled: !!shopId

  const permsReady = !isPending;
  const can = useCallback(
    (feature: ShopPermissionFeature) => isShopCtx && permsReady && hasAccess(permissions, feature),
    [isShopCtx, permsReady, permissions],
  );

  const member = memberQuery.data;
  const isSeller = member?.is_seller === true;
  const shops = useMemo(() => shopsQuery.data ?? [], [shopsQuery.data]);
  const hasShops = shopsQuery.isLoading || shops.length > 0;

  const listings = useSellerListings(undefined, isMemberCtx ? isSeller : can('listings'));
  const sellerOrders = useSellerOrders(undefined, isMemberCtx && isSeller); // context-blind — never in shop ctx
  const orders = useOrders(isMemberCtx);
  const watchlist = useWatchlist(isMemberCtx);
  const following = useFollowing(undefined, isMemberCtx);
  const unreadMessages = useUnreadCount(isMemberCtx || can('messaging')); // can 403 in shop ctx
  const unreadNotifications = useUnreadNotificationCount(isAuthenticated);
  const notifications = useNotifications(NOTIFICATIONS_PAGE_SIZE, isAuthenticated);
  const balance = useSellerBalance(isMemberCtx && isSeller && !!member?.is_stripe_connected); // 403 without Stripe
  const membersScopedShopId = can('members') ? shopId : undefined; // the hooks' own enabled is !!shopId
  const invites = useShopInvites(membersScopedShopId);
  const ownershipTransfer = useOwnershipTransfer(membersScopedShopId);
  const shopMembers = useShopMembers(shopId, can('members'));

  const stats = useMemo(
    () =>
      deriveHubStats({
        listings: listings.data,
        sellerOrders: sellerOrders.data,
        buyerOrders: orders.data,
      }),
    [listings.data, sellerOrders.data, orders.data],
  );

  const showShopUpgrade =
    mounted &&
    isSeller &&
    !hasShops &&
    (stats.activeListings >= SHOP_UPGRADE_MIN_ACTIVE_LISTINGS ||
      stats.salesCount >= SHOP_UPGRADE_MIN_SALES) &&
    !isShopUpgradeSnoozed();

  return {
    mounted,
    isAuthenticated,
    authLoading,
    isMemberCtx,
    isShopCtx,
    permsReady,
    can,
    isSeller,
    hasShops,
    user,
    member,
    memberLoading: memberQuery.isLoading,
    shops,
    shopsLoading: shopsQuery.isLoading,
    shop: shopQuery.data,
    permissions,
    listings,
    sellerOrders,
    orders,
    watchlist,
    following,
    unreadMessages,
    unreadNotifications,
    notifications,
    balance,
    invites,
    ownershipTransfer,
    shopMembers,
    stats,
    showShopUpgrade,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/dashboard/hooks/__tests__/use-hub-summary.test.tsx`
Expected: PASS (7 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/dashboard/hooks && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/dashboard/hooks
git commit -m "feat(dashboard): add useHubSummary with the shop-safe enabled matrix"
```

---

### Task 6.7: `HubSkeleton` + `HubKpiGrid`

**Files:**

- Create: `src/features/dashboard/components/hub-skeleton/index.tsx`, `hub-skeleton.module.scss`, `__tests__/index.test.tsx`
- Create: `src/features/dashboard/components/hub-kpi-grid/index.tsx`, `hub-kpi-grid.module.scss`, `__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `KpiStatTile` + `KpiTrend` (`@/features/dashboard/components/kpi-stat-tile`, step-1 `trend?`/`isLoading?`).
- Produces: `export default function HubSkeleton()`; `export interface HubKpiTile { id: string; label: string; value: string; trend?: KpiTrend; isLoading?: boolean }`, `export default function HubKpiGrid({ tiles, note }: { tiles: HubKpiTile[]; note?: string })`.

- [ ] **Step 1: Write the failing tests**

```tsx
// src/features/dashboard/components/hub-skeleton/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubSkeleton from '../index';

beforeEach(() => {
  cleanup();
});

describe('HubSkeleton', () => {
  it('announces loading via a polite status inside an aria-busy section', () => {
    const { container } = render(<HubSkeleton />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading your dashboard');
    expect(container.querySelector('section')).toHaveAttribute('aria-busy', 'true');
  });
});
```

```tsx
// src/features/dashboard/components/hub-kpi-grid/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubKpiGrid from '../index';

beforeEach(() => {
  cleanup();
});

describe('HubKpiGrid', () => {
  it('renders one tile per entry with label and value', () => {
    render(
      <HubKpiGrid
        tiles={[
          { id: 'a', label: 'Active listings', value: '3' },
          { id: 'b', label: 'To ship', value: '1' },
        ]}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Active listings')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('renders the em-dash placeholder while a tile is loading', () => {
    render(
      <HubKpiGrid tiles={[{ id: 'a', label: 'Sales this month', value: '9', isLoading: true }]} />,
    );
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('9')).not.toBeInTheDocument();
  });

  it('renders the optional note', () => {
    render(<HubKpiGrid tiles={[]} note="Shop sales reporting is coming" />);
    expect(screen.getByText('Shop sales reporting is coming')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/features/dashboard/components/hub-skeleton src/features/dashboard/components/hub-kpi-grid`
Expected: FAIL with `Failed to resolve import "../index"` (both suites)

- [ ] **Step 3: Write minimal implementation**

```tsx
// src/features/dashboard/components/hub-skeleton/index.tsx
import styles from './hub-skeleton.module.scss';

export default function HubSkeleton() {
  return (
    <section aria-busy="true" className={styles.root}>
      <p role="status" className="sr-only">
        Loading your dashboard
      </p>
      <div className={styles.headerRow} aria-hidden="true">
        <span className={`${styles.block} ${styles.avatar}`} />
        <span className={styles.lines}>
          <span className={`${styles.block} ${styles.lineLg}`} />
          <span className={`${styles.block} ${styles.lineSm}`} />
        </span>
      </div>
      <div className={styles.grid} aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`${styles.block} ${styles.tile}`} />
        ))}
      </div>
      <div className={styles.rows} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`${styles.block} ${styles.row}`} />
        ))}
      </div>
    </section>
  );
}
```

```scss
// src/features/dashboard/components/hub-skeleton/hub-skeleton.module.scss
@use '@/styles/mixins/breakpoints' as *;

.root {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-700);
}

.block {
  display: block;
  background: var(--surface-sunken);
  border-radius: var(--radius-300);
  animation: hub-skeleton-pulse var(--duration-500) var(--easing-linear) infinite alternate;
}

.headerRow {
  display: flex;
  align-items: center;
  gap: var(--spacing-400);
}

.avatar {
  width: var(--spacing-900);
  height: var(--spacing-900);
  border-radius: var(--radius-circle);
  flex-shrink: 0;
}

.lines {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--spacing-200);
}

.lineLg {
  height: var(--spacing-600);
  width: 60%;
}

.lineSm {
  height: var(--spacing-400);
  width: 40%;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--spacing-300);

  @include breakpoint(md) {
    grid-template-columns: repeat(4, 1fr);
    gap: var(--spacing-400);
  }
}

.tile {
  height: var(--spacing-1100);
}

.rows {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-300);
}

.row {
  height: var(--spacing-1000);
}

@keyframes hub-skeleton-pulse {
  from {
    opacity: 1;
  }

  to {
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .block {
    animation: none;
  }
}
```

```tsx
// src/features/dashboard/components/hub-kpi-grid/index.tsx
import KpiStatTile, { type KpiTrend } from '@/features/dashboard/components/kpi-stat-tile';
import styles from './hub-kpi-grid.module.scss';

export interface HubKpiTile {
  id: string;
  label: string;
  value: string;
  trend?: KpiTrend;
  isLoading?: boolean;
}

interface HubKpiGridProps {
  tiles: HubKpiTile[];
  note?: string;
}

export default function HubKpiGrid({ tiles, note }: HubKpiGridProps) {
  return (
    <div className={styles.root}>
      {tiles.length > 0 && (
        <ul className={styles.grid}>
          {tiles.map((tile) => (
            <li key={tile.id}>
              <KpiStatTile
                label={tile.label}
                value={tile.value}
                trend={tile.trend}
                isLoading={tile.isLoading}
              />
            </li>
          ))}
        </ul>
      )}
      {note && <p className={styles.note}>{note}</p>}
    </div>
  );
}
```

```scss
// src/features/dashboard/components/hub-kpi-grid/hub-kpi-grid.module.scss
@use '@/styles/mixins/breakpoints' as *;

.root {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-300);
}

.grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: var(--spacing-300);

  @include breakpoint(md) {
    grid-template-columns: repeat(4, 1fr);
    gap: var(--spacing-400);
  }
}

.note {
  margin: 0;
  font-size: var(--font-size-500);
  line-height: var(--line-height-300);
  color: var(--color-neutral-700);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/features/dashboard/components/hub-skeleton src/features/dashboard/components/hub-kpi-grid`
Expected: PASS (4 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/dashboard/components/hub-skeleton src/features/dashboard/components/hub-kpi-grid && pnpm exec stylelint 'src/features/dashboard/components/hub-{skeleton,kpi-grid}/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/dashboard/components/hub-skeleton src/features/dashboard/components/hub-kpi-grid
git commit -m "feat(dashboard): add HubSkeleton and HubKpiGrid"
```

---

### Task 6.8: `HubQuickActions` + `HubSalesCard`

**Files:**

- Create: `src/features/dashboard/components/hub-quick-actions/index.tsx`, `hub-quick-actions.module.scss`, `__tests__/index.test.tsx`
- Create: `src/features/dashboard/components/hub-sales-card/index.tsx`, `hub-sales-card.module.scss`, `__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `QuickActionCard` (step-1 `badgeLabel` + `badgeLoading`), `Sparkline` (step-1 `aria-hidden`, token colour).
- Produces: `export interface HubQuickAction { id: string; icon: React.ReactNode; label: string; href: string; badge?: number; badgeLabel?: string; badgeLoading?: boolean; subtitle?: string }`, `export default function HubQuickActions({ actions })` (forwards `badgeLoading` to `QuickActionCard`; there is no `highlighted` prop — the hub's empty-seller emphasis is a `<Button>` panel in Task 6.11); `export default function HubSalesCard({ weeklyOrders, ordersLast8Weeks, ordersThisWeek })`.

- [ ] **Step 1: Write the failing tests**

```tsx
// src/features/dashboard/components/hub-quick-actions/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubQuickActions from '../index';

beforeEach(() => {
  cleanup();
});

const icon = <svg data-testid="icon" />;

describe('HubQuickActions', () => {
  it('renders one link per action with href, badge label and subtitle', () => {
    render(
      <HubQuickActions
        actions={[
          {
            id: 'messages',
            icon,
            label: 'Messages',
            href: '/dashboard/messages',
            badge: 3,
            badgeLabel: '3 unread',
          },
          { id: 'saved', icon, label: 'Saved', href: '/dashboard/watchlist', subtitle: '4 items' },
        ]}
      />,
    );
    const messages = screen.getByRole('link', { name: /messages/i });
    expect(messages).toHaveAttribute('href', '/dashboard/messages');
    expect(messages).toHaveAccessibleDescription('3 unread');
    expect(screen.getByText('4 items')).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('forwards badgeLoading so the card reserves its badge slot with aria-busy', () => {
    render(
      <HubQuickActions
        actions={[
          { id: 'm', icon, label: 'Messages', href: '/dashboard/messages', badgeLoading: true },
        ]}
      />,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('aria-busy', 'true');
    expect(link).toHaveTextContent('—');
  });
});
```

```tsx
// src/features/dashboard/components/hub-sales-card/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubSalesCard from '../index';

beforeEach(() => {
  cleanup();
});

describe('HubSalesCard', () => {
  it('renders the sparkline and an sr-only summary', () => {
    const { container } = render(
      <HubSalesCard
        weeklyOrders={[0, 1, 0, 2, 1, 0, 3, 1]}
        ordersLast8Weeks={8}
        ordersThisWeek={1}
      />,
    );
    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(screen.getByText('8 orders in the last 8 weeks, 1 this week')).toHaveClass('sr-only');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/features/dashboard/components/hub-quick-actions src/features/dashboard/components/hub-sales-card`
Expected: FAIL with `Failed to resolve import "../index"` (both suites)

- [ ] **Step 3: Write minimal implementation**

```tsx
// src/features/dashboard/components/hub-quick-actions/index.tsx
import type { ReactNode } from 'react';
import QuickActionCard from '@/features/dashboard/components/quick-action-card';
import styles from './hub-quick-actions.module.scss';

export interface HubQuickAction {
  id: string;
  icon: ReactNode;
  label: string;
  href: string;
  badge?: number;
  badgeLabel?: string;
  badgeLoading?: boolean;
  subtitle?: string;
}

interface HubQuickActionsProps {
  actions: HubQuickAction[];
}

export default function HubQuickActions({ actions }: HubQuickActionsProps) {
  return (
    <ul className={styles.list}>
      {actions.map((action) => (
        <li key={action.id}>
          <QuickActionCard
            icon={action.icon}
            label={action.label}
            href={action.href}
            badge={action.badge}
            badgeLabel={action.badgeLabel}
            badgeLoading={action.badgeLoading}
            subtitle={action.subtitle}
          />
        </li>
      ))}
    </ul>
  );
}
```

```scss
// src/features/dashboard/components/hub-quick-actions/hub-quick-actions.module.scss
@use '@/styles/mixins/breakpoints' as *;

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--spacing-300);

  @include breakpoint(md) {
    grid-template-columns: repeat(2, 1fr);
    gap: var(--spacing-400);
  }
}
```

```tsx
// src/features/dashboard/components/hub-sales-card/index.tsx
import Sparkline from '@/features/dashboard/components/sparkline';
import styles from './hub-sales-card.module.scss';

interface HubSalesCardProps {
  weeklyOrders: number[];
  ordersLast8Weeks: number;
  ordersThisWeek: number;
}

export default function HubSalesCard({
  weeklyOrders,
  ordersLast8Weeks,
  ordersThisWeek,
}: HubSalesCardProps) {
  return (
    <div className={styles.card}>
      <p className={styles.label}>Orders · last 8 weeks</p>
      <div className={styles.row}>
        <p className={styles.value} aria-hidden="true">
          {ordersLast8Weeks}
        </p>
        <Sparkline data={weeklyOrders} width={120} height={32} />
      </div>
      <p className="sr-only">
        {ordersLast8Weeks} orders in the last 8 weeks, {ordersThisWeek} this week
      </p>
      <p className={styles.meta} aria-hidden="true">
        {ordersThisWeek} this week
      </p>
    </div>
  );
}
```

```scss
// src/features/dashboard/components/hub-sales-card/hub-sales-card.module.scss
.card {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-200);
  padding: var(--spacing-400);
  background: var(--surface-raised);
  border-radius: var(--radius-300);
  box-shadow: var(--shadow-200);
}

.label {
  margin: 0;
  font-size: var(--font-size-300);
  font-weight: var(--font-weight-600);
  letter-spacing: var(--letter-spacing-400);
  text-transform: uppercase;
  color: var(--color-neutral-700);
}

.row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--spacing-400);
}

.value {
  margin: 0;
  font-size: var(--font-size-1300);
  font-weight: var(--font-weight-700);
  line-height: var(--line-height-100);
  color: var(--color-neutral-900);
}

.meta {
  margin: 0;
  font-size: var(--font-size-400);
  color: var(--color-neutral-700);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/features/dashboard/components/hub-quick-actions src/features/dashboard/components/hub-sales-card`
Expected: PASS (3 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/dashboard/components/hub-quick-actions src/features/dashboard/components/hub-sales-card && pnpm exec stylelint 'src/features/dashboard/components/hub-{quick-actions,sales-card}/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/dashboard/components/hub-quick-actions src/features/dashboard/components/hub-sales-card
git commit -m "feat(dashboard): add HubQuickActions and HubSalesCard"
```

---

### Task 6.9: `HubHeader`

**Files:**

- Create: `src/features/dashboard/components/hub-header/index.tsx`, `hub-header.module.scss`, `__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `HubSummary` (Task 6.6), `Avatar` (`decorative`), `SettingsRow` (`@/components/indicators/settings-row`, `type="nav"`), `formatMemberName`.
- Produces: `export default function HubHeader({ summary, onSwitch }: { summary: HubSummary; onSwitch: () => void })` — owns the page `<h1>`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/dashboard/components/hub-header/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { HubSummary } from '@/features/dashboard/hooks/use-hub-summary';
import HubHeader from '../index';

beforeEach(() => {
  cleanup();
});

const member = {
  id: 'user-1',
  first_name: 'Ava',
  last_name: 'Stone',
  slug: 'ava-stone',
  avatar_url: null,
};
const shop = {
  id: 'shop-1',
  shop_name: 'Reel Deals',
  slug: 'reel-deals',
  avatar_url: null,
  follower_count: 12,
};

function makeSummary(overrides: Partial<HubSummary>): HubSummary {
  return {
    isShopCtx: false,
    isMemberCtx: true,
    user: { id: 'user-1' },
    member,
    shops: [],
    shop: undefined,
    ...overrides,
  } as unknown as HubSummary;
}

describe('HubHeader', () => {
  it('member ctx: h1 welcomes the member, links to the public profile, no switch row without shops', () => {
    render(<HubHeader summary={makeSummary({})} onSwitch={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome back, Ava Stone');
    expect(screen.getByRole('link', { name: 'View profile' })).toHaveAttribute(
      'href',
      '/member/ava-stone',
    );
    expect(screen.queryByRole('button', { name: /acting as/i })).not.toBeInTheDocument();
  });

  it('member with shops: switch row calls onSwitch', () => {
    const onSwitch = vi.fn();
    render(
      <HubHeader
        summary={makeSummary({ shops: [shop] as HubSummary['shops'] })}
        onSwitch={onSwitch}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /acting as ava stone/i }));
    expect(onSwitch).toHaveBeenCalledTimes(1);
  });

  it('shop ctx: h1 is the shop name, shows logged-in member, followers and shop page link', () => {
    render(
      <HubHeader
        summary={makeSummary({
          isShopCtx: true,
          isMemberCtx: false,
          shop: shop as HubSummary['shop'],
          shops: [shop] as HubSummary['shops'],
        })}
        onSwitch={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Reel Deals');
    expect(screen.getByText(/logged in as Ava Stone/i)).toBeInTheDocument();
    expect(screen.getByText(/12 followers/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View shop page' })).toHaveAttribute(
      'href',
      '/shop/reel-deals',
    );
    expect(screen.getByRole('button', { name: /acting as reel deals/i })).toBeInTheDocument();
  });

  it('renders a name-less welcome while the member row is loading', () => {
    render(<HubHeader summary={makeSummary({ member: undefined })} onSwitch={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome back');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/dashboard/components/hub-header`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

```tsx
// src/features/dashboard/components/hub-header/index.tsx
'use client';

import Link from 'next/link';
import { HiExternalLink } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import SettingsRow from '@/components/indicators/settings-row';
import { formatMemberName } from '@/features/members/utils/format-name';
import type { HubSummary } from '@/features/dashboard/hooks/use-hub-summary';
import styles from './hub-header.module.scss';

interface HubHeaderProps {
  summary: HubSummary;
  onSwitch: () => void;
}

export default function HubHeader({ summary, onSwitch }: HubHeaderProps) {
  const { isShopCtx, member, shop, shops, user } = summary;
  const memberName = member ? formatMemberName(member.first_name, member.last_name) : null;
  const showSwitch = shops.length > 0;

  if (isShopCtx) {
    const shopName = shop?.shop_name ?? 'Your shop';
    return (
      <div className={styles.root}>
        <div className={styles.identity}>
          <Avatar
            size="lg"
            name={shopName}
            imageUrl={shop?.avatar_url ?? undefined}
            isShop
            colorSeed={shop?.id ?? shopName}
            decorative
          />
          <div className={styles.text}>
            <h1 className={styles.title}>{shopName}</h1>
            <p className={styles.meta}>
              {shop ? `${shop.follower_count} followers` : null}
              {shop && memberName ? ' · ' : null}
              {memberName ? `Logged in as ${memberName}` : null}
            </p>
          </div>
        </div>
        {shop && (
          <Link href={`/shop/${shop.slug}`} className={styles.link}>
            View shop page <HiExternalLink aria-hidden="true" />
          </Link>
        )}
        {showSwitch && (
          <SettingsRow
            type="nav"
            label={`Acting as ${shopName}`}
            value="Switch"
            onClick={onSwitch}
            className={styles.switchRow}
          />
        )}
      </div>
    );
  }

  return (
    <div className={styles.root}>
      <div className={styles.identity}>
        <Avatar
          size="lg"
          name={memberName ?? 'You'}
          imageUrl={member?.avatar_url ?? undefined}
          colorSeed={user?.id ?? 'member'}
          decorative
        />
        <div className={styles.text}>
          <h1 className={styles.title}>
            {memberName ? `Welcome back, ${memberName}` : 'Welcome back'}
          </h1>
        </div>
      </div>
      {member?.slug && (
        <Link href={`/member/${member.slug}`} className={styles.link}>
          View profile <HiExternalLink aria-hidden="true" />
        </Link>
      )}
      {showSwitch && (
        <SettingsRow
          type="nav"
          label={`Acting as ${memberName ?? 'yourself'}`}
          value="Switch"
          onClick={onSwitch}
          className={styles.switchRow}
        />
      )}
    </div>
  );
}
```

```scss
// src/features/dashboard/components/hub-header/hub-header.module.scss
@use '@/styles/mixins/breakpoints' as *;

.root {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-400);
}

.identity {
  display: flex;
  align-items: center;
  gap: var(--spacing-400);
}

.text {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-50);
  min-width: 0;
}

.title {
  margin: 0;
  font-size: var(--font-size-1000);
  font-weight: var(--font-weight-600);
  line-height: var(--line-height-200);
  color: var(--color-neutral-900);
  overflow-wrap: anywhere;

  @include breakpoint(md) {
    font-size: var(--font-size-1200);
  }
}

.meta {
  margin: 0;
  font-size: var(--font-size-500);
  color: var(--color-neutral-700);
}

.link {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: var(--spacing-100);
  min-height: var(--min-touch-target);
  font-size: var(--font-size-600);
  font-weight: var(--font-weight-500);
  color: var(--color-primary-500);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
    border-radius: var(--radius-200);
  }
}

.switchRow {
  background: var(--surface-raised);
  border-radius: var(--radius-300);
  box-shadow: var(--shadow-100);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/dashboard/components/hub-header`
Expected: PASS (4 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/dashboard/components/hub-header && pnpm exec stylelint 'src/features/dashboard/components/hub-header/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/dashboard/components/hub-header
git commit -m "feat(dashboard): add HubHeader with identity, profile link and switch row"
```

---

### Task 6.10: `HubActivity`

**Files:**

- Create: `src/features/dashboard/components/hub-activity/index.tsx`, `hub-activity.module.scss`, `__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `NotificationItem` (`@/features/notifications/components/notification-item`), `Notification` type, `ErrorState` (`@/components/indicators/error-state`), `HUB_ACTIVITY_LIMIT` (Task 6.1).
- Produces: `export default function HubActivity({ notifications, isLoading, isError, onRetry }: { notifications: Notification[]; isLoading: boolean; isError: boolean; onRetry: () => void })`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/dashboard/components/hub-activity/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { Notification } from '@/features/notifications/types/notification';
import HubActivity from '../index';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));
vi.mock('@/features/notifications/services/notifications', () => ({ markAsRead: vi.fn() }));

function renderActivity(props: Partial<React.ComponentProps<typeof HubActivity>> = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(
    <HubActivity
      notifications={[]}
      isLoading={false}
      isError={false}
      onRetry={vi.fn()}
      {...props}
    />,
    { wrapper: Wrapper },
  );
}

function notification(id: string): Notification {
  return {
    id,
    user_id: 'user-1',
    type: 'new_message',
    title: `Title ${id}`,
    body: 'Body',
    data: null,
    link: '/dashboard/messages',
    is_read: false,
    created_at: new Date().toISOString(),
  };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('HubActivity', () => {
  it('renders at most five rows and a "See all" link', () => {
    renderActivity({ notifications: ['1', '2', '3', '4', '5', '6'].map(notification) });
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/dashboard/notifications',
    );
  });

  it('renders the empty copy', () => {
    renderActivity();
    expect(screen.getByText('No activity yet')).toBeInTheDocument();
  });

  it('renders an error banner whose Retry calls onRetry', () => {
    const onRetry = vi.fn();
    renderActivity({ isError: true, onRetry });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('marks the list busy while loading', () => {
    const { container } = renderActivity({ isLoading: true });
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/dashboard/components/hub-activity`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

```tsx
// src/features/dashboard/components/hub-activity/index.tsx
'use client';

import Link from 'next/link';
import ErrorState from '@/components/indicators/error-state';
import NotificationItem from '@/features/notifications/components/notification-item';
import type { Notification } from '@/features/notifications/types/notification';
import { HUB_ACTIVITY_LIMIT } from '@/features/dashboard/constants';
import styles from './hub-activity.module.scss';

interface HubActivityProps {
  notifications: Notification[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}

export default function HubActivity({
  notifications,
  isLoading,
  isError,
  onRetry,
}: HubActivityProps) {
  const rows = notifications.slice(0, HUB_ACTIVITY_LIMIT);

  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <h2 className={styles.title}>Activity</h2>
        <Link href="/dashboard/notifications" className={styles.seeAll}>
          See all
        </Link>
      </div>
      {isError ? (
        <ErrorState
          variant="banner"
          message="Couldn't load your activity"
          action={{ label: 'Retry', onClick: onRetry }}
        />
      ) : isLoading ? (
        <div className={styles.skeleton} aria-busy="true" aria-label="Loading activity">
          {[0, 1, 2].map((i) => (
            <span key={i} className={styles.skeletonRow} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className={styles.empty}>No activity yet</p>
      ) : (
        <ul className={styles.list}>
          {rows.map((n) => (
            <li key={n.id}>
              <NotificationItem notification={n} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

```scss
// src/features/dashboard/components/hub-activity/hub-activity.module.scss
.root {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-300);
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-300);
}

.title {
  margin: 0;
  font-size: var(--font-size-300);
  font-weight: var(--font-weight-600);
  letter-spacing: var(--letter-spacing-400);
  text-transform: uppercase;
  color: var(--color-neutral-700);
}

.seeAll {
  display: inline-flex;
  align-items: center;
  min-height: var(--min-touch-target);
  padding: 0 var(--spacing-200);
  font-size: var(--font-size-500);
  font-weight: var(--font-weight-500);
  color: var(--color-primary-500);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
    border-radius: var(--radius-200);
  }
}

.list {
  list-style: none;
  margin: 0;
  padding: var(--spacing-100);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-50);
  background: var(--surface-raised);
  border-radius: var(--radius-300);
  box-shadow: var(--shadow-100);
}

.empty {
  margin: 0;
  padding: var(--spacing-400);
  font-size: var(--font-size-600);
  color: var(--color-neutral-700);
  background: var(--surface-raised);
  border-radius: var(--radius-300);
}

.skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-200);
}

.skeletonRow {
  display: block;
  height: var(--spacing-1000);
  background: var(--surface-sunken);
  border-radius: var(--radius-300);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/dashboard/components/hub-activity`
Expected: PASS (4 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/dashboard/components/hub-activity && pnpm exec stylelint 'src/features/dashboard/components/hub-activity/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/dashboard/components/hub-activity
git commit -m "feat(dashboard): add HubActivity with latest notifications"
```

---

### Task 6.11: `AccountHub` composition

**Files:**

- Create: `src/features/dashboard/components/account-hub/index.tsx`, `account-hub.module.scss`, `__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useHubSummary`/`HubSummary` (6.6), `HubStats`/`snoozeShopUpgrade` (6.1), `HubHeader` (6.9), `HubKpiGrid`/`HubKpiTile` (6.7), `HubQuickActions`/`HubQuickAction` (6.8, forwards `badgeLoading`), `QuickActionCard.badgeLoading` (step 1 Task 1.13 — reserved `—` badge slot + `aria-busy="true"` on the card link while a count query loads), `HubSalesCard` (6.8), `HubActivity` (6.10), `HubSkeleton` (6.7), `ShopUpgradePrompt`, `StartSellingCta` (`@/features/members/components/start-selling-cta`), `CreateShopCta` (`@/features/shops/components/create-shop-cta`), `MemberCompleteness`, `RecentlyViewedStrip` (`@/features/recently-viewed`), `InlineBanner announce="none"`, `ErrorState`, `SettingsRow`, `Button`, `FetchError` (`@/libs/fetch-error`), `formatPrice`, `MAX_MEMBERS_PER_SHOP` (`@/features/shops/constants/limits`), `useShellStore` (`openContextSheet`, `openSellerOnboarding`), `useAuthModalStore.getState().openLogin()`, `useSellEntry`, `useLogout`.
- Produces: `export default function AccountHub()` — `<div className={styles.root}>` root, exactly one `<h1>` (via HubHeader), no `<main>`. The empty-seller state is the `.emptySeller` panel with a primary `<Button>` (spec §5 "highlighted action"); it is not a highlighted quick-action card.

- [ ] **Step 1: Write the failing test**

```tsx
// src/features/dashboard/components/account-hub/__tests__/index.test.tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { SHOP_UPGRADE_DISMISSED_KEY } from '@/features/dashboard/constants';
import AccountHub from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));
const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
const shell = vi.hoisted(() => ({ onSell: vi.fn(), logout: vi.fn() }));
vi.mock('@/features/shell/hooks/use-sell-entry', () => ({
  useSellEntry: () => ({ onSell: shell.onSell, busy: false }),
}));
vi.mock('@/features/shell/hooks/use-logout', () => ({ useLogout: () => shell.logout }));
vi.mock('@/features/recently-viewed', () => ({ RecentlyViewedStrip: () => null }));

const svc = vi.hoisted(() => ({
  getMember: vi.fn(),
  getShop: vi.fn(),
  getShopsByMember: vi.fn(),
  getShopMembers: vi.fn(),
  getMyShopRole: vi.fn(),
  getShopInvites: vi.fn(),
  getOwnershipTransfer: vi.fn(),
  getSellerListings: vi.fn(),
  getSellerOrders: vi.fn(),
  getOrders: vi.fn(),
  getSellerBalance: vi.fn(),
  getWatchedListings: vi.fn(),
  getFollowing: vi.fn(),
  getMessagingUnreadCount: vi.fn(),
  getNotifications: vi.fn(),
  getNotificationUnreadCount: vi.fn(),
  markAsRead: vi.fn(),
}));
vi.mock('@/features/members/services/member', () => ({ getMember: svc.getMember }));
vi.mock('@/features/shops/services/shop', () => ({
  getShop: svc.getShop,
  getShopsByMember: svc.getShopsByMember,
  getShopMembers: svc.getShopMembers,
  getMyShopRole: svc.getMyShopRole,
}));
vi.mock('@/features/shops/services/shop-invites', () => ({ getShopInvites: svc.getShopInvites }));
vi.mock('@/features/shops/services/shop-ownership-transfer', () => ({
  getOwnershipTransfer: svc.getOwnershipTransfer,
}));
vi.mock('@/features/listings/services/listing', () => ({
  getSellerListings: svc.getSellerListings,
}));
vi.mock('@/features/orders/services/order', () => ({
  getSellerOrders: svc.getSellerOrders,
  getOrders: svc.getOrders,
}));
vi.mock('@/features/orders/services/payout', () => ({ getSellerBalance: svc.getSellerBalance }));
vi.mock('@/features/watchlist/services/watchlist', () => ({
  getWatchedListings: svc.getWatchedListings,
}));
vi.mock('@/features/follows/services/follow', () => ({ getFollowing: svc.getFollowing }));
vi.mock('@/features/messaging/services/messaging', () => ({
  getUnreadCount: svc.getMessagingUnreadCount,
}));
vi.mock('@/features/notifications/services/notifications', () => ({
  getNotifications: svc.getNotifications,
  getUnreadCount: svc.getNotificationUnreadCount,
  markAsRead: svc.markAsRead,
}));

const member = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  first_name: 'Ava',
  last_name: 'Stone',
  slug: 'ava-stone',
  avatar_url: 'https://example.supabase.co/storage/v1/object/public/avatars/user-1.webp',
  bio: 'Fly angler',
  primary_species: ['trout'],
  primary_technique: ['fly'],
  home_state: 'MT',
  is_seller: false,
  is_stripe_connected: false,
  onboarding_completed_at: '2026-01-01T00:00:00Z',
  ...overrides,
});
const listing = (id: string, status = 'active') => ({
  id,
  status,
  view_count: 0,
  watcher_count: 0,
});
const NONE = {
  listings: 'none',
  pricing: 'none',
  orders: 'none',
  messaging: 'none',
  shop_settings: 'none',
  members: 'none',
};
const role = (permissions: Record<string, string>) => ({
  shop_roles: { name: 'R', slug: 'r', permissions },
});

function renderHub() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<AccountHub />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  svc.getMember.mockResolvedValue(member());
  svc.getShop.mockResolvedValue({
    id: 'shop-1',
    shop_name: 'Reel Deals',
    slug: 'reel-deals',
    avatar_url: null,
    follower_count: 4,
  });
  svc.getShopsByMember.mockResolvedValue([]);
  svc.getShopMembers.mockResolvedValue([]);
  svc.getMyShopRole.mockResolvedValue(role(NONE));
  svc.getShopInvites.mockResolvedValue([]);
  svc.getOwnershipTransfer.mockResolvedValue(null);
  svc.getSellerListings.mockResolvedValue([]);
  svc.getSellerOrders.mockResolvedValue([]);
  svc.getOrders.mockResolvedValue([]);
  svc.getSellerBalance.mockResolvedValue({ available: 12500, pending: 0 });
  svc.getWatchedListings.mockResolvedValue([{ id: 'w1' }, { id: 'w2' }]);
  svc.getFollowing.mockResolvedValue([]);
  svc.getMessagingUnreadCount.mockResolvedValue({ count: 2 });
  svc.getNotifications.mockResolvedValue({ notifications: [], total: 0 });
  svc.getNotificationUnreadCount.mockResolvedValue({ count: 0 });
});

describe('AccountHub', () => {
  it('shows the skeleton status while auth is loading', () => {
    authState.isLoading = true;
    renderHub();
    expect(screen.getByRole('status')).toHaveTextContent('Loading your dashboard');
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('member (non-seller): welcome h1, StartSellingCta opens seller onboarding, no seller actions, Log out calls useLogout', async () => {
    renderHub();
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        'Welcome back, Ava Stone',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start selling' }));
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(true);
    expect(screen.queryByRole('link', { name: /^listings/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^sales/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /payouts/i })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('2 items')).toBeInTheDocument());
    expect(screen.getByRole('link', { name: /messages/i })).toHaveAccessibleDescription('2 unread');
    fireEvent.click(screen.getByRole('button', { name: /log out/i }));
    expect(shell.logout).toHaveBeenCalledTimes(1);
    expect(document.querySelector('main')).toBeNull();
  });

  it('member seller: tiles, seller actions, Payouts only with Stripe, upgrade prompt with snooze', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true, is_stripe_connected: true }));
    svc.getSellerListings.mockResolvedValue([
      listing('a'),
      listing('b'),
      listing('c'),
      listing('d', 'draft'),
    ]);
    renderHub();
    await waitFor(() => expect(screen.getByText('Active listings')).toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /open your shop/i })).toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: /^listings/i })).toHaveAccessibleDescription('1 draft');
    expect(screen.getByRole('link', { name: /^sales/i })).toHaveAttribute(
      'href',
      '/dashboard/sales',
    );
    await waitFor(() => expect(screen.getByText('$125.00 available')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(localStorage.getItem(SHOP_UPGRADE_DISMISSED_KEY)).not.toBeNull();
    expect(screen.queryByRole('heading', { name: /open your shop/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /open your own shop/i })).toBeInTheDocument();
  });

  it('seller with zero listings gets the highlighted "Create your first listing" action wired to useSellEntry', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    renderHub();
    const cta = await screen.findByRole('button', { name: 'Create your first listing' });
    fireEvent.click(cta);
    expect(shell.onSell).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link', { name: /payouts/i })).not.toBeInTheDocument();
  });

  it('onboarding-incomplete member sees a non-live nudge (no alert role)', async () => {
    svc.getMember.mockResolvedValue(member({ onboarding_completed_at: null }));
    renderHub();
    await waitFor(() =>
      expect(screen.getByText('Finish setting up your profile')).toBeInTheDocument(),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue setup' }));
    expect(nav.push).toHaveBeenCalledWith('/onboarding');
  });

  it('member with shops: the switch row opens the context sheet', async () => {
    svc.getShopsByMember.mockResolvedValue([
      { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null },
    ]);
    renderHub();
    const row = await screen.findByRole('button', { name: /acting as ava stone/i });
    fireEvent.click(row);
    expect(useShellStore.getState().contextSheetOpen).toBe(true);
  });

  it('shop ctx (listings-only role): shop h1, note, no Sales/Payouts, gated services never called', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    svc.getShopsByMember.mockResolvedValue([
      { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null },
    ]);
    svc.getMyShopRole.mockResolvedValue(role({ ...NONE, listings: 'view' }));
    renderHub();
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Reel Deals'),
    );
    await waitFor(() => expect(screen.getByText('Total views')).toBeInTheDocument());
    expect(screen.getByText(/shop sales reporting is coming/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^sales/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /payouts/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^messages/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /notifications/i })).toHaveAttribute(
      'href',
      '/dashboard/notifications',
    );
    expect(svc.getShopInvites).not.toHaveBeenCalled();
    expect(svc.getOwnershipTransfer).not.toHaveBeenCalled();
    expect(svc.getShopMembers).not.toHaveBeenCalled();
    expect(svc.getMessagingUnreadCount).not.toHaveBeenCalled();
    expect(svc.getSellerBalance).not.toHaveBeenCalled();
    expect(svc.getSellerOrders).not.toHaveBeenCalled();
  });

  it('a failing seller query shows a per-section ErrorState whose Retry refetches', async () => {
    svc.getMember.mockResolvedValue(member({ is_seller: true }));
    svc.getSellerListings.mockRejectedValue(new Error('boom'));
    renderHub();
    const banner = await screen.findByText("Couldn't load your selling stats");
    expect(banner).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(svc.getSellerListings).toHaveBeenCalledTimes(2));
  });

  it('count badges reserve a "—" slot with aria-busy while loading, then show the number', async () => {
    let resolveUnread: (value: { count: number }) => void = () => {};
    svc.getMessagingUnreadCount.mockReturnValue(
      new Promise<{ count: number }>((resolve) => {
        resolveUnread = resolve;
      }),
    );
    renderHub();
    const messages = await screen.findByRole('link', { name: /messages/i });
    expect(messages).toHaveAttribute('aria-busy', 'true');
    expect(messages).toHaveTextContent('—');
    resolveUnread({ count: 2 });
    await waitFor(() => expect(messages).toHaveAccessibleDescription('2 unread'));
    expect(messages).not.toHaveAttribute('aria-busy', 'true');
    expect(messages).not.toHaveTextContent('—');
    expect(messages).toHaveTextContent('2');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/dashboard/components/account-hub`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

```tsx
// src/features/dashboard/components/account-hub/index.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { UseQueryResult } from '@tanstack/react-query';
import {
  HiOutlineBell,
  HiOutlineCash,
  HiOutlineChatAlt2,
  HiOutlineClipboardList,
  HiOutlineCog,
  HiOutlineCurrencyDollar,
  HiOutlineEye,
  HiOutlineHeart,
  HiOutlineShieldCheck,
  HiOutlineShoppingBag,
  HiOutlineUserCircle,
  HiOutlineUserGroup,
} from 'react-icons/hi';
import Button from '@/components/controls/button';
import ErrorState from '@/components/indicators/error-state';
import InlineBanner from '@/components/indicators/inline-banner';
import SettingsRow from '@/components/indicators/settings-row';
import { FetchError } from '@/libs/fetch-error';
import { formatPrice } from '@/features/shared/utils/format';
import MemberCompleteness from '@/features/members/components/member-completeness';
import StartSellingCta from '@/features/members/components/start-selling-cta';
import CreateShopCta from '@/features/shops/components/create-shop-cta';
import { MAX_MEMBERS_PER_SHOP } from '@/features/shops/constants/limits';
import { RecentlyViewedStrip } from '@/features/recently-viewed';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import { useLogout } from '@/features/shell/hooks/use-logout';
import ShopUpgradePrompt from '@/features/dashboard/components/shop-upgrade-prompt';
import HubHeader from '@/features/dashboard/components/hub-header';
import HubKpiGrid, { type HubKpiTile } from '@/features/dashboard/components/hub-kpi-grid';
import HubQuickActions, {
  type HubQuickAction,
} from '@/features/dashboard/components/hub-quick-actions';
import HubSalesCard from '@/features/dashboard/components/hub-sales-card';
import HubActivity from '@/features/dashboard/components/hub-activity';
import HubSkeleton from '@/features/dashboard/components/hub-skeleton';
import { useHubSummary, type HubSummary } from '@/features/dashboard/hooks/use-hub-summary';
import { snoozeShopUpgrade, type HubStats } from '@/features/dashboard/utils/derive-hub-stats';
import styles from './account-hub.module.scss';

const SHOP_SALES_NOTE =
  'Shop sales reporting is coming — your personal sales are under your member profile';

function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return `${n} ${n === 1 ? singular : pluralForm}`;
}

/** Badge number + sr label for a count query; `badgeLoading` keeps the badge slot reserved while it loads. */
function countBadge(query: UseQueryResult<{ count: number }>, noun: string) {
  const count = query.data?.count;
  return {
    badge: count,
    badgeLabel: count ? `${count} ${noun}` : undefined,
    badgeLoading: query.isLoading,
  };
}

/** Per-section retry; a 401 offers the login dialog instead (session expired). */
function errorAction(queries: UseQueryResult<unknown>[]): { label: string; onClick: () => void } {
  const unauthorized = queries.some(
    (q) => q.error instanceof FetchError && (q.error as FetchError).status === 401,
  );
  if (unauthorized) {
    return { label: 'Sign in again', onClick: () => useAuthModalStore.getState().openLogin() };
  }
  return {
    label: 'Retry',
    onClick: () => {
      queries.forEach((q) => {
        if (q.isError) void q.refetch();
      });
    },
  };
}

function memberTiles(s: HubSummary, stats: HubStats): HubKpiTile[] {
  return [
    {
      id: 'active',
      label: 'Active listings',
      value: String(stats.activeListings),
      isLoading: s.listings.isLoading,
    },
    {
      id: 'to-ship',
      label: 'To ship',
      value: String(stats.toShip),
      isLoading: s.sellerOrders.isLoading,
    },
    {
      id: 'escrow',
      label: 'Pending escrow',
      value: formatPrice(stats.pendingEscrowCents),
      isLoading: s.sellerOrders.isLoading,
    },
    {
      id: 'sales-month',
      label: 'Sales this month',
      value: String(stats.salesThisMonth),
      trend: stats.salesTrend ?? undefined,
      isLoading: s.sellerOrders.isLoading,
    },
  ];
}

function shopTiles(s: HubSummary, stats: HubStats): HubKpiTile[] {
  const isLoading = s.listings.isLoading;
  return [
    { id: 'active', label: 'Active', value: String(stats.activeListings), isLoading },
    { id: 'drafts', label: 'Drafts', value: String(stats.draftListings), isLoading },
    { id: 'views', label: 'Total views', value: String(stats.totalViews), isLoading },
    { id: 'watchers', label: 'Watchers', value: String(stats.totalWatchers), isLoading },
  ];
}

function memberActions(s: HubSummary, stats: HubStats): HubQuickAction[] {
  const actions: HubQuickAction[] = [
    {
      id: 'messages',
      icon: <HiOutlineChatAlt2 />,
      label: 'Messages',
      href: '/dashboard/messages',
      ...countBadge(s.unreadMessages, 'unread'),
    },
    {
      id: 'notifications',
      icon: <HiOutlineBell />,
      label: 'Notifications',
      href: '/dashboard/notifications',
      ...countBadge(s.unreadNotifications, 'unread'),
    },
    {
      id: 'orders',
      icon: <HiOutlineClipboardList />,
      label: 'Orders',
      href: '/dashboard/orders',
      badge: stats.buyerActiveOrders,
      badgeLabel: stats.buyerActiveOrders ? `${stats.buyerActiveOrders} active` : undefined,
      subtitle: stats.awaitingConfirmation
        ? `${stats.awaitingConfirmation} awaiting your confirmation`
        : undefined,
    },
    {
      id: 'saved',
      icon: <HiOutlineEye />,
      label: 'Saved',
      href: '/dashboard/watchlist',
      subtitle: s.watchlist.data ? plural(s.watchlist.data.length, 'item') : undefined,
    },
    {
      id: 'following',
      icon: <HiOutlineHeart />,
      label: 'Following',
      href: '/dashboard/following',
      subtitle: s.following.data ? plural(s.following.data.length, 'seller') : undefined,
    },
  ];
  if (s.isSeller) {
    actions.push(
      {
        id: 'listings',
        icon: <HiOutlineShoppingBag />,
        label: 'Listings',
        href: '/dashboard/listings',
        badge: stats.draftListings,
        badgeLabel: stats.draftListings ? plural(stats.draftListings, 'draft') : undefined,
      },
      {
        id: 'sales',
        icon: <HiOutlineCurrencyDollar />,
        label: 'Sales',
        href: '/dashboard/sales',
        badge: stats.toShip,
        badgeLabel: stats.toShip ? `${stats.toShip} to ship` : undefined,
      },
    );
    if (s.member?.is_stripe_connected) {
      actions.push({
        id: 'payouts',
        icon: <HiOutlineCash />,
        label: 'Payouts',
        href: '/dashboard/payouts',
        subtitle: s.balance.data
          ? `${formatPrice(s.balance.data.available)} available`
          : s.balance.isLoading
            ? '—'
            : undefined,
      });
    }
  }
  actions.push({
    id: 'account',
    icon: <HiOutlineUserCircle />,
    label: 'Account settings',
    href: '/dashboard/account',
  });
  return actions;
}

function shopActions(s: HubSummary, stats: HubStats): HubQuickAction[] {
  const actions: HubQuickAction[] = [];
  if (s.can('messaging')) {
    actions.push({
      id: 'messages',
      icon: <HiOutlineChatAlt2 />,
      label: 'Messages',
      href: '/dashboard/messages',
      ...countBadge(s.unreadMessages, 'unread'),
    });
  }
  actions.push({
    id: 'notifications',
    icon: <HiOutlineBell />,
    label: 'Notifications',
    href: '/dashboard/notifications',
    ...countBadge(s.unreadNotifications, 'unread'),
  });
  if (s.can('listings')) {
    actions.push({
      id: 'listings',
      icon: <HiOutlineShoppingBag />,
      label: 'Listings',
      href: '/dashboard/listings',
      badge: stats.draftListings,
      badgeLabel: stats.draftListings ? plural(stats.draftListings, 'draft') : undefined,
    });
  }
  if (s.can('members')) {
    const pending = s.invites.data?.filter((i) => i.status === 'pending').length ?? 0;
    actions.push({
      id: 'roles',
      icon: <HiOutlineShieldCheck />,
      label: 'Roles & permissions',
      href: '/dashboard/shop/roles',
      badge: pending,
      badgeLabel: pending ? `${pending} pending invites` : undefined,
    });
  }
  if (s.can('shop_settings')) {
    actions.push({
      id: 'shop-settings',
      icon: <HiOutlineCog />,
      label: 'Shop settings',
      href: '/dashboard/shop/settings',
    });
  }
  if (s.can('members')) {
    const subtitle =
      s.ownershipTransfer.data?.status === 'pending'
        ? 'Ownership transfer pending'
        : s.shopMembers.data
          ? `${s.shopMembers.data.length} of ${MAX_MEMBERS_PER_SHOP} members`
          : undefined;
    actions.push({
      id: 'team',
      icon: <HiOutlineUserGroup />,
      label: 'Team',
      href: '/dashboard/shop/settings',
      subtitle,
    });
  }
  return actions;
}

export default function AccountHub() {
  const summary = useHubSummary();
  const router = useRouter();
  const openContextSheet = useShellStore.use.openContextSheet();
  const openSellerOnboarding = useShellStore.use.openSellerOnboarding();
  const { onSell, busy: sellBusy } = useSellEntry();
  const logout = useLogout();
  const [upgradeDismissed, setUpgradeDismissed] = useState(false);

  const {
    mounted,
    authLoading,
    isShopCtx,
    isMemberCtx,
    permsReady,
    isSeller,
    hasShops,
    member,
    stats,
  } = summary;

  if (!mounted || authLoading || (isShopCtx && !permsReady)) {
    return (
      <div className={styles.root}>
        <HubSkeleton />
      </div>
    );
  }

  const sellerQueries = [summary.listings, summary.sellerOrders];
  const sellerError = sellerQueries.some((q) => q.isError);
  const sellerEmpty = isSeller && summary.listings.isSuccess && stats.activeListings === 0;
  const showKpis = isShopCtx ? summary.can('listings') : isSeller;

  return (
    <div className={styles.root}>
      <HubHeader summary={summary} onSwitch={openContextSheet} />

      {isMemberCtx && member && (
        <>
          {!member.onboarding_completed_at && (
            <InlineBanner
              variant="warning"
              announce="none"
              title="Finish setting up your profile"
              description="Add your fishing identity so buyers and sellers know who they're dealing with."
              action={{ label: 'Continue setup', onClick: () => router.push('/onboarding') }}
            />
          )}
          <MemberCompleteness member={member} />
        </>
      )}

      {isMemberCtx && !isSeller && (
        <section aria-label="Start selling">
          <StartSellingCta onStartSelling={openSellerOnboarding} />
        </section>
      )}

      {(showKpis || isShopCtx) && (
        <section className={styles.section} aria-labelledby="hub-kpis-title">
          <h2 id="hub-kpis-title" className={styles.sectionTitle}>
            {isShopCtx ? 'Shop performance' : 'Your selling'}
          </h2>
          {sellerError ? (
            <ErrorState
              variant="banner"
              message="Couldn't load your selling stats"
              action={errorAction(sellerQueries)}
            />
          ) : (
            <HubKpiGrid
              tiles={
                isShopCtx
                  ? showKpis
                    ? shopTiles(summary, stats)
                    : []
                  : memberTiles(summary, stats)
              }
              note={isShopCtx ? SHOP_SALES_NOTE : undefined}
            />
          )}
          {sellerEmpty && (
            <div className={styles.emptySeller}>
              <p className={styles.emptyText}>Your gear is waiting for its first listing.</p>
              <Button style="primary" loading={sellBusy} onClick={() => onSell()}>
                Create your first listing
              </Button>
            </div>
          )}
        </section>
      )}

      {isMemberCtx && isSeller && stats.nonEmptyWeeks >= 2 && (
        <HubSalesCard
          weeklyOrders={stats.weeklyOrders}
          ordersLast8Weeks={stats.ordersLast8Weeks}
          ordersThisWeek={stats.ordersThisWeek}
        />
      )}

      <section className={styles.section} aria-labelledby="hub-actions-title">
        <h2 id="hub-actions-title" className={styles.sectionTitle}>
          Quick actions
        </h2>
        <HubQuickActions
          actions={isShopCtx ? shopActions(summary, stats) : memberActions(summary, stats)}
        />
      </section>

      {isMemberCtx && (
        <section className={styles.section} aria-label="Grow">
          {summary.showShopUpgrade && !upgradeDismissed ? (
            <ShopUpgradePrompt
              listingCount={stats.activeListings}
              totalSales={stats.salesCount}
              onUpgrade={() => router.push('/dashboard/shop/create')}
              onDismiss={() => {
                snoozeShopUpgrade();
                setUpgradeDismissed(true);
              }}
            />
          ) : (
            !hasShops && <CreateShopCta />
          )}
        </section>
      )}

      <HubActivity
        notifications={summary.notifications.data?.notifications ?? []}
        isLoading={summary.notifications.isLoading}
        isError={summary.notifications.isError}
        onRetry={() => void summary.notifications.refetch()}
      />

      {isMemberCtx && <RecentlyViewedStrip />}

      <SettingsRow
        type="nav"
        label="Log out"
        onClick={() => void logout()}
        className={styles.logoutRow}
      />
    </div>
  );
}
```

```scss
// src/features/dashboard/components/account-hub/account-hub.module.scss
@use '@/styles/mixins/breakpoints' as *;

.root {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-700);
  max-width: var(--width-column);
  padding: var(--spacing-600) var(--spacing-400);

  @include breakpoint(md) {
    padding: var(--spacing-700) var(--spacing-600);
  }

  @include breakpoint(lg) {
    padding: var(--spacing-700);
  }
}

.section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-300);
}

.sectionTitle {
  margin: 0;
  font-size: var(--font-size-300);
  font-weight: var(--font-weight-600);
  letter-spacing: var(--letter-spacing-400);
  text-transform: uppercase;
  color: var(--color-neutral-700);
}

.emptySeller {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--spacing-300);
  padding: var(--spacing-400);
  background: var(--surface-raised);
  border-radius: var(--radius-300);
  box-shadow:
    inset 3px 0 0 var(--color-accent-500),
    var(--shadow-100);
}

.emptyText {
  margin: 0;
  font-size: var(--font-size-600);
  color: var(--color-neutral-700);
}

.logoutRow {
  background: var(--surface-raised);
  border-radius: var(--radius-300);
  box-shadow: var(--shadow-100);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/dashboard/components/account-hub`
Expected: PASS (9 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/dashboard/components/account-hub && pnpm exec stylelint 'src/features/dashboard/components/account-hub/*.scss' && pnpm typecheck && pnpm format:check`
Expected: clean (run `pnpm format` first if Prettier re-wraps the long object literals)

- [ ] **Step 6: Commit**

```bash
git add src/features/dashboard/components/account-hub
git commit -m "feat(dashboard): add AccountHub composition with context-aware sections"
```

---

### Task 6.12: Swap `/dashboard` to the hub, delete old markup/SCSS, run the step gates

**Files:**

- Modify: `src/app/(frontend)/dashboard/page.tsx:1-104` (replace whole file)
- Modify: `src/app/(frontend)/dashboard/dashboard.module.scss` (delete every rule from `.page {` through the closing brace of `.shopPlaceholder` — `.page`, `.header`, `.title`, `.contextHint`, `.ctaGrid`, `.sellerSection`, `.sellerHeading`, `.shopPlaceholder`; keep the header comment and `.dashboardLayout`/`.mainContent` as step 5 left them)
- Modify: `src/features/dashboard/CLAUDE.md` is NOT touched here (step 8 rewrites it)

**Interfaces:**

- Consumes: `AccountHub` (Task 6.11).
- Produces: `/dashboard` renders `<AccountHub />`; `dashboard.module.scss` exports only layout classes.

- [ ] **Step 1: Verify the old classes are only used by the old page**

Run: `grep -rn "styles\.\(page\|header\|title\|contextHint\|ctaGrid\|sellerSection\|sellerHeading\|shopPlaceholder\)" "src/app/(frontend)/dashboard/page.tsx" "src/app/(frontend)/dashboard/layout.tsx" | wc -l`
Expected: `8` (all in page.tsx; layout.tsx uses only `dashboardLayout`/`mainContent`)

- [ ] **Step 2: Replace the page**

```tsx
// src/app/(frontend)/dashboard/page.tsx
'use client';

import AccountHub from '@/features/dashboard/components/account-hub';

export default function DashboardPage() {
  return <AccountHub />;
}
```

- [ ] **Step 3: Delete the dead SCSS**

In `src/app/(frontend)/dashboard/dashboard.module.scss` delete every rule from `.page {` through the closing brace of `.shopPlaceholder` (in file order: `.page`, `.header`, `.title`, `.contextHint`, `.ctaGrid`, `.sellerSection`, `.sellerHeading`, `.shopPlaceholder`). Anchor on the selectors, not on line numbers — step 5 edited this file. Leave the header comment, `.dashboardLayout` and `.mainContent` untouched; after the edit those two are the file's only rules.

- [ ] **Step 4: Verify**

Run: `grep -c "AccountHub" "src/app/(frontend)/dashboard/page.tsx"; grep -cE "^\.(page|header|title|contextHint|ctaGrid|sellerSection|sellerHeading|shopPlaceholder) \{" "src/app/(frontend)/dashboard/dashboard.module.scss"; grep -cE "^\.[a-zA-Z]+ \{" "src/app/(frontend)/dashboard/dashboard.module.scss"; grep -rn "SellerOnboardingModal" "src/app/(frontend)/dashboard/page.tsx" | wc -l; grep -rn "Now acting as" src --include='*.tsx' --include='*.ts' -l | grep -v __tests__`
Expected: `2`, `0`, `2` (only `.dashboardLayout` and `.mainContent` remain), `0`, and exactly one source file for the last grep: `src/features/shell/hooks/use-context-switch.ts` (the switch-and-toast logic exists once)

- [ ] **Step 5: Full step gates**

Run: `pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build`
Expected: all green; `pnpm test:run` includes the 9 new suites from this step plus the extended nav-gate-sheet suite

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/dashboard/page.tsx" "src/app/(frontend)/dashboard/dashboard.module.scss"
git commit -m "feat(dashboard): replace the dashboard page with the Account Hub and drop old page styles"
```

---

## Step 6 verification (run before opening the PR)

## End-of-step verification (spec §9 row 6, expanded)

### CI gates (must all pass on the PR)

```bash
pnpm lint
pnpm lint:styles
pnpm typecheck
pnpm format:check
pnpm test:run
pnpm build
```

### Static checks

```bash
# No <main> or router.back() introduced by this step
grep -rn "<main" src/features/dashboard src/features/shell/components/context-sheet src/features/shell/components/context-switcher ; echo "expect: no hits"
grep -rn "router.back" src ; echo "expect: no hits"
# Old dashboard classes gone; page is the thin wrapper
grep -cE "^\.(page|header|title|contextHint|ctaGrid|sellerSection|sellerHeading|shopPlaceholder) \{" "src/app/(frontend)/dashboard/dashboard.module.scss" ; echo "expect: 0"
grep -c "AccountHub" "src/app/(frontend)/dashboard/page.tsx" ; echo "expect: 2"
# Every hub hook call carries its enabled expression (matrix rule)
grep -nE "useSellerListings\(|useSellerOrders\(|useOrders\(|useWatchlist\(|useFollowing\(|useUnreadCount\(|useUnreadNotificationCount\(|useNotifications\(|useSellerBalance\(|useShopInvites\(|useOwnershipTransfer\(|useShopMembers\(" src/features/dashboard/hooks/use-hub-summary.ts ; echo "expect: 12 lines, each with an enabled argument"
# Tokens only in new SCSS (no raw hex / rgb)
grep -rnE "#[0-9a-fA-F]{3,6}\b|rgb\(" src/features/dashboard/components/{account-hub,hub-header,hub-kpi-grid,hub-quick-actions,hub-sales-card,hub-activity,hub-skeleton} src/features/shell/components/{context-sheet,context-switcher} --include='*.scss' ; echo "expect: no hits"
# Sheet mounted once in the shell
grep -c "<ContextSheet" src/features/shell/components/app-shell/index.tsx ; echo "expect: 1"
```

### Unit suites added this step (all green under `pnpm test:run`)

- `src/features/dashboard/utils/__tests__/derive-hub-stats.test.ts` — counts, escrow sum, MoM trend (up/down/flat/from-zero/null), 8 weekly buckets, awaiting-confirmation includes delivered + verification, snooze in localStorage
- `src/features/dashboard/hooks/__tests__/use-hub-summary.test.tsx` — guest calls nothing; member/seller matrix; shop ctx without `members`: invites/ownership-transfer/shop-members never called; without `messaging`: unread never called; balance never called in shop ctx; pending permissions gate everything; upgrade trigger + snooze
- `src/features/dashboard/components/account-hub/__tests__/index.test.tsx` — loading `status` text; non-seller sees `StartSellingCta`; shop ctx omits Payouts and the Sales quick action; per-section ErrorState Retry; hub nudge has no `role="alert"`; switch row opens the sheet; no `<main>`; count badges reserve a `—` slot with `aria-busy` while loading and show the number once resolved
- `src/features/shell/hooks/__tests__/use-context-switch.test.tsx`, `context-switcher/__tests__`, `context-sheet/__tests__` — listbox/option, `aria-selected`, ArrowDown moves focus without selecting, Enter/Space select → store + toast; sheet opens from `openContextSheet()`, "Done" closes, Close button present
- `hub-header`, `hub-kpi-grid`, `hub-quick-actions`, `hub-sales-card`, `hub-activity`, `hub-skeleton` component suites

### Playwright (`/ui-test`, dev server running, signed-in fixtures)

- 375×812 `/dashboard` as a **member non-seller**: `h1` reads "Welcome back, {name}"; "Start selling" button opens `SellerOnboardingModal`; quick-action links Messages/Notifications/Orders/Saved/Following/Account settings present; no Listings/Sales/Payouts links; no console errors; `document.querySelectorAll('main').length === 1`
- 375×812 `/dashboard` as a **member seller**: four KPI tiles (Active listings, To ship, Pending escrow, Sales this month) render numbers (no `—` after load); Listings + Sales links present; Payouts only if Stripe-connected; with ≥3 active listings and no shop the "Open Your Shop" card shows, "Later" hides it and writes `localStorage['nessi-shop-upgrade-dismissed-until']`
- 375×812 `/dashboard` in **shop context with a role lacking `members` and `messaging`**: page renders with `h1` = shop name; network panel shows **no** requests to `/api/shops/{id}/invites`, `/api/shops/{id}/ownership-transfer`, `/api/messaging/unread-count`, `/api/stripe/balance`; **no 403 responses and no "Access to … was revoked" toast**; no Sales quick action; note "Shop sales reporting is coming…" visible
- 375×812 `/dashboard` as a member with shops: "Acting as {name} · Switch" row opens the "Act as" dialog; selecting a shop toasts "Now acting as {shop}" and the header becomes the shop; "Done" closes and focus returns to the row
- 375×812 `/listing/[id]` while acting as a shop: "Switch to your member account to purchase" shows a **Switch** button that opens the "Act as" sheet; as a member viewing own shop's listing the "You're an admin of {shop}…" prompt shows the same button
- 375×812 `/dashboard/account` → Delete Account → (409 with owned shops) → click a shop link: lands on `/dashboard/shop/settings` **without** the "Switched to member" bounce toast
- Error retry: block `/api/listings/seller` (route abort) as a seller → "Couldn't load your selling stats" banner with Retry; unblock, click Retry → tiles populate
- 768×1024 and 1280×800 `/dashboard`: KPI grid is 4-up, quick actions 2 columns, the md/lg SideNav still renders (step 5 state); hub content max-width var(--width-column)
- 320×568 `/dashboard`: no horizontal scroll (`document.documentElement.scrollWidth <= 320`), all links/buttons ≥ 44px tall

### Accessibility (`/a11y-audit` on `/dashboard` at 375 and 1280)

- exactly one `h1`; no `landmark-no-duplicate-main`; hub nudge renders without `role="alert"`; KPI/quick-action text contrast on `--surface-raised` ≥ 4.5:1 (step-1 tokens); `listbox`/`option` semantics in the sheet; Escape closes the sheet and restores focus; closed sheet content is `inert`

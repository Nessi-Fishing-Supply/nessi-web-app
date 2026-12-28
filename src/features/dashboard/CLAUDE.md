# Dashboard Feature

## Overview

> **2026-12-02 layout (audit SS-S31, SS-S32, SB-S7, SB-P14).** The hub takes `dashboard-page` width
> and at `lg` is two columns: left, "Your Selling" (sellers only: tiles incl. "Held for You", a money
> note when released money waits for payouts, sales card, Sales/Listings/Payouts actions) **above**
> "Your Buying" (`HubBuyerOrders`: `stats.buyerNextUp`, the member's orders in progress with
> `describeBuyerOrder`'s label and next step, action first; then Orders/Messages/Saved/Following/
> Notifications/Account actions); right, Activity, then either the calm `StartSellingCta` (never
> sold) or the Grow section (sellers). A member who never sold sees no selling section. Payouts is a
> quick action for every seller (the page works without Stripe). `salesTrend` is `null` with no
> sales last month and states the count ("2 last month") under a base of 5. `/dashboard` has its own
> title ("Your Account"). The section list below predates this.

> **2026-12-03 (verify-seller #4/#8).** Shop context: staff with Orders get the shop's sales
> tiles (to ship / to hand over, in progress, held, released) from `deriveHubStats` over the
> shop's orders (`useSellerOrders` is now context-keyed, `['orders', 'seller', contextKey, status]`,
> enabled `can('orders')`) plus Sales and Payouts actions; the "Shop sales reporting is coming"
> note is gone. `/api/listings/seller` returns the shop's listings to every role with Listings,
> so a Manager's tiles match the owner's. `HubStats` gained `toHandOver` and `withBuyer`
> (`countSellerWork`); "To Ship" counts shipping orders only.

> **2026-12-03 (verify-buyer #9).** Member context orders the two halves by what waits on the
> member: `utils/hub-section-order.ts` (`hubSectionOrder`) counts selling (paid orders to ship or
> hand over, offers addressed to them as seller) against buying (orders whose buyer view is an
> action, counters addressed to them, accepted offers to pay); the larger goes first, a tie goes
> to selling for a seller and buying for a member who never sold. Offers come from
> `useMyLiveOffers(isMemberCtx)` (`GET /api/offers?scope=live`, never 403s). "Recently viewed"
> renders `contained` (no gutter of its own inside the hub) and, like every strip, leaves out the
> member's own listings and gear they bought (`context: 'recently_viewed'` on
> `/api/listings/recommendations`).

> **2026-12-03 (perf follow-up, audit P-4): one summary.** The hub's first paint is one read:
> `public.get_dashboard_summary(p_shop_id)` (migration `20261203001400`, SECURITY INVOKER, access
> tests in `supabase/tests/dashboard_summary_access.sql`) returns listing counts, the seller's
> orders (lifecycle fields), the buyer's orders in motion, live offers, saved / following / unread
> counts, pending invites and the five latest activity rows (shop context: only those about the
> shop's orders and listings; a block the role may not see is `null`). `buildDashboardSummary`
> (`utils/`) runs `deriveHubStats` and `hubSectionOrder` over it. Server: `getDashboardSummaryServer`
> (`services/dashboard-summary-server.ts`); browser: `GET /api/dashboard/summary` (context from
> `X-Nessi-Context`, membership checked with `getShopMemberWithRole`) through
> `useDashboardSummary(contextKey)`, key `['dashboard', 'summary', 'member' | 'shop:<id>']`. The
> page prefetches it with identity in member context and renders the hub in the server HTML when
> the `nessi-ctx` cookie (mirrored by the context store) says `member`. `useHubSummary` now calls
> only identity, shop + permissions, the summary, and (shop, Members) ownership transfer and team
> size; the matrix below predates this. `HubSkeleton` takes `variant` (`buyer` / `seller` / `shop`)
> and mirrors that hub's sections and action counts. **Invalidation:** `wireDashboardSummaryInvalidation`
> (`utils/summary-invalidation.ts`, wired in `src/libs/query-client.ts`) invalidates the summary
> whenever a source family is invalidated (`listings`, `orders`, `offers`, `messages`,
> `watchlist`, `follows`, `notifications`, `members`, `shops`, `stripe`; Realtime included) and
> after every successful mutation (covers optimistic-only ones: save, follow, mark read).
> `utils/shop-activity.ts` is gone (the database filters shop activity).

The **Account Hub** at `/dashboard` — a single-column page (max-width `var(--width-column)`) built from
the finished DS dashboard components with **zero new endpoints**. It composes existing feature queries
through one hook rather than adding an API surface of its own.

`src/app/(frontend)/dashboard/page.tsx` is a server component: it prefetches the reads that decide
the hub's layout (identity, buyer orders, and member sales for sellers) through
`services/dashboard-prefetch.ts` into a `HydrationBoundary`, then renders `<AccountHub />`. The
dashboard `layout.tsx` seeds the session (`AuthSeed`) and prefetches identity for every dashboard
page. Prefetches are member-context only, user-scoped (never the admin client) and per request.
`useHubSummary().layoutPending` keeps `HubSkeleton` (the hub's own two-column geometry) up until
those reads and live offers land, so the hub lays out once instead of section by section.
`AccountHub` renders a plain `<div>` root carrying the page `<h1>` (inside `HubHeader`) — the shell owns
`<main>`, so the hub must never add one. Everything context-dependent sits behind `useIsMounted()` and
`!authLoading`, and shop context additionally waits for `permsReady`.

The domain also owns the four reusable dashboard molecules the design system names: KPI Stat Tile,
Quick Action Card, Sparkline and Shop Upgrade Prompt.

## Components

- **components/account-hub/** — the page body; calls `useHubSummary()` once and composes every section below
- **components/hub-header/** — `Avatar size="lg" decorative`, plus:
  - member context: `<h1>Welcome back, {name}</h1>`, a "View Profile" link to `/member/{slug}` when the
    member has a slug
  - shop context: `<h1>{shop_name}</h1>`, a meta line "{follower_count} followers · Logged in as {member}",
    and a "View Shop Page" link to `/shop/{slug}`
  - both: a `SettingsRow type="nav"` labeled `Acting as {name}` with `value="Switch"`, rendered only when
    `shops.length > 0`, calling the `onSwitch` prop (`AccountHub` passes `useShellStore.use.openContextSheet()`)
- **components/hub-kpi-grid/** — `{ tiles: HubKpiTile[]; note?: string }`; the grid renders only when
  `tiles.length > 0`, 2-up at base, 4-up at `md`, and 2-up again from `lg` (the hub is two columns
  there and this one is 400 to 650px wide: four across clipped a money figure at 1024). At `lg` it
  shares its two columns with the quick actions under it. `HubSkeleton`'s tile grid should mirror
  this. `HubKpiTile = { id, label, value, trend?, isLoading? }`
- **components/hub-quick-actions/** — `{ actions: HubQuickAction[] }` rendering `QuickActionCard`s
  (one grouped card of rows on a phone, two columns of tiles from `md`; with an odd number of
  actions the first takes the whole row, so no link is ever left alone beside a hole).
  `HubQuickAction = { id, icon, label, href, badge?, badgeLabel?, badgeLoading?, subtitle? }` —
  `badgeLoading` reserves the badge slot with an em dash and marks the link `aria-busy` while a count
  query loads. **There is no `highlighted` prop.**
- **components/hub-sales-card/** — `{ weeklyOrders, ordersLast8Weeks, ordersThisWeek }`; a `Sparkline`
  beside an `aria-hidden` figure, with an sr-only "{n} orders in the last 8 weeks, {m} this week"
  carrying the same numbers
- **components/hub-activity/** — the latest `HUB_ACTIVITY_LIMIT` (5) `NotificationItem` rows, an
  `<h2>Activity</h2>` with "See All" → `/dashboard/notifications`, an empty state ("No Activity Yet"),
  and `ErrorState variant="banner"` + Retry
- **components/hub-skeleton/** — the hub's loading view; a `SkeletonGroup label="Loading your dashboard"`
  around a `SkeletonCircle` + two `SkeletonText` header lines, a four-bone grid and three row bones
- **components/kpi-stat-tile/** — label + value + optional trend; the trend sits beside the value
  (two short lines the figure's height), never under it, so a tile with a trend is as tall as one
  without and a row of tiles has no empty space. `isLoading` renders `—` with `aria-busy` and
  suppresses the trend. `KpiTrend = { direction: 'up' | 'down' | 'flat'; value: string; period: string }`
- **components/quick-action-card/** — icon + label + badge + chevron `Link`. The link is named by
  `aria-labelledby` (the label only); `subtitle` and the sr-only badge sentence are folded into
  `aria-describedby`. A badge over 99 renders `99+`
- **components/sparkline/** — SVG micro-chart, no library, `aria-hidden`; color is applied through
  `style={{ stroke }}` / `style={{ fill }}` so `var(--token)` resolves (default `var(--color-primary-400)`).
  Returns `null` for fewer than two points
- **components/shop-upgrade-prompt/** — the conversion card for the shop upgrade, snoozeable via its
  `onDismiss`

## Loading states — one shared skeleton, and its ARIA shape is load-bearing

**Every loading view here composes `@/components/indicators/skeleton`. Nothing hand-rolls a shimmer, and
nothing here may.** Phase 0 collapsed eleven hand-rolled shimmers and three unrelated skeleton components
into that one implementation; `grep -i shimmer src/` returning no implementation is a standing invariant.

`SkeletonGroup` renders **one** element carrying both the role and the busy state:

```html
<div role="status" aria-busy="true">
  <span class="sr-only">Loading your dashboard</span>
  …bones…
</div>
```

It is a `<div>`, not a `<section>`, and `role="status"` sits on the **same** element as `aria-busy`
rather than on a nested `<p>`. A screen reader hears the label once and then silence; the bones carry
`aria-hidden` themselves. They paint `--color-surface-600` and breathe on opacity — they do **not**
sweep a gradient, because the DS has no gradient anywhere.

- **`HubSkeleton`** — `SkeletonGroup label="Loading your dashboard"`.
- **`HubActivity`'s loading state** — `SkeletonGroup label="Loading your activity"` on the **raised
  card**, matching `.list` exactly, so there is no ground-and-position jump the moment data arrives. It
  renders no `listitem`s while loading. Its avatar bone is `SkeletonCircle size="md"`
  (40px, `--size-avatar-md`) against the real 36px icon circle (`--size-icon-disc`): a bone is a
  placeholder rather than a measurement.

If you change the sr-only phrasing, the hub-activity tests break — they assert a single `role="status"`
carrying `aria-busy` and the sentence. That coupling is deliberate: the change is entirely about what a
screen reader hears.

`HubActivity` renders `NotificationItem`, which is itself a thin adapter over the shared
`@/components/indicators/notification-row`.

## Architecture

- **hooks/use-hub-summary.ts** — client-side composition of every hub query with the `enabled` matrix
  below; returns `HubSummary`
- **utils/derive-hub-stats.ts** — pure reducers: `deriveHubStats({ listings, sellerOrders, buyerOrders, now })`
  → `HubStats` (`now` is injectable for tests; the hub does not pass it), plus
  `isShopUpgradeSnoozed(now)` / `snoozeShopUpgrade(now)`
- **constants.ts** — `SHOP_UPGRADE_DISMISSED_KEY = 'nessi-shop-upgrade-dismissed-until'`,
  `SHOP_UPGRADE_SNOOZE_MS` (30 days), `SHOP_UPGRADE_MIN_ACTIVE_LISTINGS = 3`,
  `SHOP_UPGRADE_MIN_SALES = 1`, `HUB_ACTIVITY_LIMIT = 5`, `HUB_SPARKLINE_WEEKS = 8`

## `useHubSummary` — the `enabled` matrix

Let `isMemberCtx = mounted && isAuthenticated && activeContext.type === 'member'`,
`isShopCtx = mounted && isAuthenticated && activeContext.type === 'shop'`,
`permsReady = !useShopPermissions(shopId).isPending`,
`can(f) = isShopCtx && permsReady && hasAccess(permissions, f)`, `isSeller = member?.is_seller === true`.

**Every hook call in `useHubSummary` appears in this table; a hook not in the table is not called from
the hub.** The hub must never trigger a 403 in shop context — a 403 causes context revocation.

| Hook                                           | Key                                             | Can 403?                         | `enabled`                                                  |
| ---------------------------------------------- | ----------------------------------------------- | -------------------------------- | ---------------------------------------------------------- |
| `useMember(user.id, …)`                        | `['members', id]`                               | no                               | `!!user`                                                   |
| `useShopsByMember(user.id, …)`                 | `['shops', 'member', id]`                       | no                               | `!!user`                                                   |
| `useShop(shopId, …)`                           | `['shops', id]`                                 | no                               | `isShopCtx`                                                |
| `useShopPermissions(shopId)`                   | `['shops', id, 'my-permissions']`               | no                               | internal `!!shopId`                                        |
| `useSellerListings(undefined, …)`              | `['listings', 'seller', contextKey, undefined]` | membership only                  | `isMemberCtx ? isSeller : can('listings')`                 |
| `useSellerOrders(undefined, …)`                | `['orders', 'seller', undefined]`               | no (member-scoped)               | `isMemberCtx && isSeller` — never in shop ctx              |
| `useOrders(…)`                                 | `['orders']`                                    | no                               | `isMemberCtx`                                              |
| `useWatchlist(…)`                              | `['watchlist']`                                 | no                               | `isMemberCtx`                                              |
| `useFollowing(undefined, …)`                   | `['follows', 'following', undefined]`           | no                               | `isMemberCtx`                                              |
| `useUnreadCount(…)`                            | `['messages', 'unread-count']`                  | **yes** (shop w/o `messaging`)   | `isMemberCtx \|\| can('messaging')`                        |
| `useUnreadNotificationCount(…)`                | `['notifications', 'unread-count']`             | no                               | `isAuthenticated`                                          |
| `useNotifications(NOTIFICATIONS_PAGE_SIZE, …)` | `['notifications', 'list', 20]`                 | no                               | `isAuthenticated`                                          |
| `useSellerBalance(…)`                          | `['stripe', 'balance']`                         | **yes** (`!is_stripe_connected`) | `isMemberCtx && isSeller && !!member?.is_stripe_connected` |
| `useShopInvites(id \| undefined)`              | `['shops', id, 'invites']`                      | **yes** (`members:view`)         | pass `can('members') ? shopId : undefined`                 |
| `useOwnershipTransfer(id \| undefined)`        | `['shops', id, 'ownership-transfer']`           | **yes** (`members:view`)         | pass `can('members') ? shopId : undefined`                 |
| `useShopMembers(shopId, …)`                    | `['shops', id, 'members']`                      | no                               | `can('members')`                                           |

`isMemberCtx` / `isShopCtx` fold in `isAuthenticated` on purpose, so a guest or a still-loading session
never fires a request. The last three rows are gated by passing `undefined` for the shop id rather than
by an `enabled` flag, because those hooks compute their own `enabled` from `!!shopId`.

`HubSummary` also exposes `stats = deriveHubStats(...)` and

```ts
showShopUpgrade =
  mounted &&
  isSeller &&
  !hasShops &&
  (stats.activeListings >= SHOP_UPGRADE_MIN_ACTIVE_LISTINGS ||
    stats.salesCount >= SHOP_UPGRADE_MIN_SALES) &&
  !isShopUpgradeSnoozed();
```

where `hasShops = shopsQuery.isLoading || shops.length > 0` — loading counts as "has shops" so the
CTA never flashes.

## `deriveHubStats` (`HubStats`)

Seventeen fields, all pure reductions over query payloads the hub already holds:

`activeListings` (`active`, or `reserved` by a checkout hold, as the listings page's Active tab
counts; the hub's number comes from `get_dashboard_summary`), `draftListings`, `totalViews` (Σ `view_count`), `totalWatchers`
(Σ `watcher_count`), `toShip` (seller orders with `status === 'paid'`), `pendingEscrowCents`
(Σ `amount_cents − nessi_fee_cents` where `escrow_status === 'held'`), `salesThisMonth` /
`salesLastMonth` / `salesTrend`, `salesCount` (`sellerOrders.length`), `weeklyOrders`
(`HUB_SPARKLINE_WEEKS` = 8 buckets, oldest → newest), `ordersLast8Weeks`, `ordersThisWeek`,
`nonEmptyWeeks` (the sales card shows at ≥ 2), `buyerActiveOrders` (paid/shipped/delivered/verification),
`awaitingConfirmation` (delivered/verification without `buyer_accepted_at`).

`salesTrend` is a `KpiTrend | null`: `null` when both months are 0, `flat`/`0%` when they are equal,
otherwise up/down with a rounded percentage (`100%` when last month was 0) and the period
`'vs last month'`. It is **the only tile with an honest trend** — no other KPI passes one.

## Sections

**Member context** (`AccountHub`, top to bottom):

1. `HubHeader`
2. Attention — `InlineBanner variant="warning" announce="none"` "Finish Setting Up Your Profile" with a
   "Continue Setup" action pushing `/onboarding`, shown while `!member.onboarding_completed_at`; then
   `MemberCompleteness`
3. `StartSellingCta` for non-sellers, opening the shell's shared seller-onboarding modal via
   `useShellStore.use.openSellerOnboarding()`
4. KPI grid for sellers under an `<h2>Your Selling</h2>` — Active listings, To ship, Pending escrow,
   Sales this month (the only tile carrying `salesTrend`)
5. `HubSalesCard`, when `isSeller && stats.nonEmptyWeeks >= 2`
6. Quick actions under `<h2>Quick Actions</h2>` — Messages, Notifications, Orders, Saved
   (`/dashboard/watchlist`), Following, then Listings + Sales for sellers, Payouts when the seller also
   has `is_stripe_connected`, and finally Account settings
7. Grow — `ShopUpgradePrompt` when `showShopUpgrade` and it has not been dismissed this render
   (`onDismiss` snoozes 30 days through `snoozeShopUpgrade()`), otherwise `CreateShopCta` when `!hasShops`
8. `HubActivity`
9. `RecentlyViewedStrip`
10. A `SettingsRow type="nav"` "Log out" calling `useLogout()`

**Shop context:** the shop header (shop avatar, follower count, "Logged in as {member}"). KPI tiles come
from the context-scoped `useSellerListings()` alone — Active, Drafts, Total views, Watchers, no trend —
under an `<h2>Shop Performance</h2>`, and only when `can('listings')`; the grid always carries the note
"Shop sales reporting is coming — your personal sales are under your member profile". Quick actions are
gated with `can()`: Messages (`messaging`), Notifications (**unconditional** — notifications are per-user
and no shop permission gates them), Listings (`listings`), "Roles & Permissions" (`members`, badge =
pending invites), Shop settings (`shop_settings`), and Team (`members`, subtitle
"{n} of {MAX_MEMBERS_PER_SHOP} members", or "Ownership transfer pending" when one is). **There is no
Sales quick action and there are no sales, escrow or payout tiles** — `/api/orders/seller` and
`/api/stripe/*` are member-scoped. Rendering waits for `permsReady`. `HubActivity` and the log-out row
render in both contexts; `RecentlyViewedStrip` and the Grow section are member-only.

## States

- **Loading:** while `!mounted || authLoading || (isShopCtx && !permsReady)` the whole body is
  `HubSkeleton` — the header is not painted early. After that gate, individual sections show their own
  loading affordances: KPI tiles render `—` with `aria-busy`, quick actions reserve their badge slot
  through `badgeLoading` (no layout shift), and `HubActivity` shows its own skeleton
- **Error:** two sections carry an `ErrorState variant="banner"` — the selling stats (`listings` +
  `sellerOrders`) and Activity (`notifications`) — each retrying only its own failed queries, so one
  failing endpoint never blanks the hub. The selling-stats action swaps Retry for "Sign In Again"
  (opening the login modal via `useAuthModalStore.getState().openLogin()`) when a failure is a
  `FetchError` with status 401
- **Empty:** a seller whose listings query succeeded with 0 active listings gets a panel under the KPI
  grid — "Your gear is waiting for its first listing." plus a primary `Button` "Create your first
  listing" wired to `useSellEntry()`. That is spec §5's "highlighted action": a primary Button panel,
  **not** a highlighted quick-action card, because `HubQuickAction` has no `highlighted` prop

## Rules

- Badges render `—` while loading so tests can distinguish loading from zero
- Never surface `members.total_transactions` / `average_rating` / `review_count` or the `shops.*`
  equivalents — app code never writes them
- Gate on `useShopPermissions().isPending`, never `isLoading`
- Context switching from the hub goes through the shell's context sheet (`openContextSheet()`);
  switching never navigates
- Every query is context-aware. Read the `enabled` matrix before adding one, and check whether it can
  403 in shop context

## Known duplication

A member with incomplete onboarding sees the same nudge twice on `/dashboard`: once from
`OnboardingBanner`'s global chrome strip (mounted by `AppShell`) and once from the account hub's own
`InlineBanner`. Same title, same variant, same "Continue Setup" action. This predates Phase 0 — it was
just less obvious when the two looked different. Someone owning the hub should decide which instance
suppresses itself.

## Future

The summary endpoint exists (see the 2026-12-03 perf note at the top). Price-drop counts are not
in it yet.

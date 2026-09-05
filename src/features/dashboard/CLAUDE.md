# Dashboard Feature

## Overview

The **Account Hub** at `/dashboard` — a single-column page (max-width `var(--width-column)`) built
from the DS dashboard components with **zero new endpoints**. It composes existing feature queries
through one hook rather than adding an API surface of its own.

The domain also owns the four reusable dashboard molecules the design system names: KPI Stat Tile,
Quick Action Card, Sparkline and Shop Upgrade Prompt.

## Components

- **components/account-hub/** — the page body; calls `useHubSummary()` once and composes the sections
- **components/hub-header/** — `Avatar size="lg"` + welcome heading (member) or shop name (shop), profile links, `SettingsRow`s
- **components/hub-kpi-grid/** — `{ tiles: HubKpiTile[]; note?: string }`, 2×2 at base, 4-up at md
- **components/hub-quick-actions/** — renders `QuickActionCard`s from `HubQuickAction[]`
- **components/hub-sales-card/** — `Sparkline` plus an sr-only sentence carrying the same figures
- **components/hub-activity/** — the latest `HUB_ACTIVITY_LIMIT` (5) notification rows, "See all" → `/dashboard/notifications`, empty state, `ErrorState` + Retry
- **components/hub-skeleton/** — the hub's loading view
- **components/kpi-stat-tile/** — label + value + optional trend; `isLoading` renders `—` with `aria-busy`
- **components/quick-action-card/** — icon + label + badge + chevron link, named by `aria-labelledby`
- **components/sparkline/** — SVG micro-chart, no library, `aria-hidden`
- **components/shop-upgrade-prompt/** — conversion card for the shop upgrade, snoozeable

## Loading states — one shared skeleton, and its ARIA shape is load-bearing

**Both loading views compose `@/components/indicators/skeleton`. Neither hand-rolls a shimmer, and
nothing here may.** Phase 0 collapsed eleven hand-rolled shimmers and three unrelated skeleton
components into that one implementation; `grep -i shimmer src/` returning no implementation is a
standing invariant.

`SkeletonGroup` renders **one** element carrying both the role and the busy state:

```html
<div role="status" aria-busy="true">
  <span class="sr-only">Loading your dashboard</span>
  …bones…
</div>
```

It is a `<div>`, not a `<section>`, and the `role="status"` sits on the **same** element as
`aria-busy` rather than on a nested `<p>`. A screen reader hears the label once and then silence; the
bones themselves are silent by design. The bones paint `--color-surface-600` and breathe on opacity —
they do **not** sweep a gradient, because the DS has no gradient anywhere.

- **`HubSkeleton`** — `SkeletonGroup label="Loading your dashboard"` wrapping a `SkeletonCircle` +
  two `SkeletonText` header rows, a four-bone grid and three row bones.
- **`HubActivity`'s loading state** — `SkeletonGroup label="Loading your activity"` on the **raised
  card**, matching `.list` exactly, so there is no ground-and-position jump the moment data arrives.
  It renders no `listitem`s while loading. Its avatar bone is `SkeletonCircle size="var(--spacing-800)"`
  (40px) against the real 36px icon circle: no token names 36px, the token files are frozen, and a
  bone is a placeholder rather than a measurement.

If you change the sr-only phrasing, the hub-activity tests break — they assert a single `role="status"`
carrying `aria-busy` and the sentence. That coupling is deliberate: the change is entirely about what a
screen reader hears.

`HubActivity` renders `NotificationItem`, which is itself a thin adapter over the shared
`@/components/indicators/notification-row`.

## Architecture

- **hooks/use-hub-summary.ts** — client-side composition of every hub query with an `enabled` matrix; returns `HubSummary`
- **utils/derive-hub-stats.ts** — pure reducers: `deriveHubStats({ listings, sellerOrders, buyerOrders, now })` → `HubStats`; `isShopUpgradeSnoozed(now)` / `snoozeShopUpgrade(now)`
- **constants.ts** — `SHOP_UPGRADE_DISMISSED_KEY`, `SHOP_UPGRADE_SNOOZE_MS` (30 days), `SHOP_UPGRADE_MIN_ACTIVE_LISTINGS`, `SHOP_UPGRADE_MIN_SALES`, `HUB_ACTIVITY_LIMIT`

Every query is context-aware: member context and shop context enable different subsets, and several
can 403 in shop context without the right permission. Read the `enabled` matrix before adding a query.

## Known duplication

A member with incomplete onboarding sees the same nudge twice on `/dashboard`: once from
`OnboardingBanner`'s global chrome strip and once from the account hub's own `InlineBanner`. Same
title, same variant, same "Continue setup" action. This predates Phase 0 — it was just less obvious
when the two looked different. Someone owning the hub should decide which instance suppresses itself.

## Future

- `services/analytics.ts` — dashboard analytics data
- `hooks/use-dashboard.ts` — Tanstack Query hooks

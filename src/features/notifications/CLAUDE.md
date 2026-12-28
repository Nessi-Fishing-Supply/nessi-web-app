# Notifications Feature

## Overview

Per-user in-app notifications. They surface in four places and nowhere else:

- an unread **dot** on the shell's account avatar (`AccountTrigger` → `useShellBadges().accountDot`, backed by `['notifications', 'unread-count']`)
- the **`/dashboard/notifications` page** — a list with "Load more" up to the API's 100-row cap
- the **latest five** rows in the Account Hub's Activity section (`HUB_ACTIVITY_LIMIT`)
- a native browser notification, when the user has granted permission

There is no bell button and no numeric badge in the shell chrome — the design system uses dots only.
Counts appear in `aria-label`s (`AccountTrigger`: "Account, new notifications") and inside the hub's
`QuickActionCard` badge. Notifications are created server-side by other features as fire-and-forget
side effects.

## Database Schema

### `notifications` table

| Column     | Type        | Default           | Notes                              |
| ---------- | ----------- | ----------------- | ---------------------------------- |
| id         | UUID        | gen_random_uuid() | PK                                 |
| user_id    | UUID        |                   | FK → auth.users, ON DELETE CASCADE |
| type       | TEXT        |                   | NOT NULL, one of NotificationType  |
| title      | TEXT        |                   | Nullable                           |
| body       | TEXT        |                   | Nullable                           |
| data       | JSONB       |                   | Nullable, arbitrary metadata       |
| link       | TEXT        |                   | Nullable, navigation target        |
| is_read    | BOOLEAN     | false             |                                    |
| created_at | TIMESTAMPTZ | NOW()             |                                    |

**RLS:** Users can only SELECT/UPDATE their own notifications. INSERT via admin client (cross-user
notification creation).

**Index:** `(user_id, is_read, created_at)` for efficient unread count and paginated listing.

**Cap:** 100 notifications per user, enforced in `createNotificationServer` (counts after each insert
and deletes the oldest rows over the cap). `getNotificationsServer` clamps `limit` to 100 as well, and
`GET /api/notifications` clamps it a second time before the service ever sees it.

## Notification Types

Every type is dispatched from a real event, and every link is built by `notificationLinks`
(`utils/notification-links.ts`). `NOTIFICATION_LINK_EXAMPLES` is typed `Record<NotificationType,
string>`, and `utils/__tests__/notification-links.test.ts` proves each one resolves to a page under
`src/app/(frontend)`. Add a type there or the build fails. (`listing_watched` was removed: nothing
dispatched it.)

| Type                     | To     | Written by                                                      | Link                             |
| ------------------------ | ------ | --------------------------------------------------------------- | -------------------------------- |
| `new_message`            | both   | `notifyNewMessage` (message + photo routes)                     | `/dashboard/messages/{thread}`   |
| `offer_received`         | seller | `notifyOfferEvent('received')` (`POST /api/offers`)             | `/dashboard/messages/{thread}`   |
| `offer_countered`        | either | `notifyOfferEvent('countered')`                                 | `/dashboard/messages/{thread}`   |
| `offer_accepted`         | either | `notifyOfferEvent('accepted')` — to whoever made the offer      | `/dashboard/messages/{thread}`   |
| `offer_declined`         | either | `notifyOfferEvent('declined')`                                  | `/dashboard/messages/{thread}`   |
| `offer_expired`          | either | offers-expiry cron (unanswered; or the buyer's checkout window) | `/dashboard/messages/{thread}`   |
| `item_sold`              | seller | `fulfillCheckoutPayment` (orders), per order created            | `/dashboard/sales?orderId=<id>`  |
| `order_shipped`          | buyer  | `POST /api/orders/[id]/ship`                                    | `/dashboard/orders?orderId={id}` |
| `order_picked_up`        | buyer  | `POST /api/orders/[id]/picked-up`                               | `/dashboard/orders?orderId={id}` |
| `order_delivered`        | seller | `POST /api/orders/[id]/deliver` (buyer confirmed arrival)       | `/dashboard/sales?orderId=<id>`  |
| `order_released`         | both   | `notifyOrderReleased` (buyer accept, auto-release cron)         | orders (buyer) / sales (seller)  |
| `order_problem_reported` | seller | `POST /api/orders/[id]/report-problem`                          | `/dashboard/sales?orderId=<id>`  |
| `order_problem_received` | buyer  | `POST /api/orders/[id]/report-problem`                          | `/dashboard/orders?orderId={id}` |
| `review_received`        | seller | `notifyReviewReceived` (`POST /api/reviews`)                    | `/{shop\|member}/{slug}#reviews` |
| `price_drop`             | buyer  | price-drops cron, per watcher                                   | `/listing/{id}`                  |

## Email switches

The four switches in Account settings → Notifications (`members.notification_preferences.email`)
are read by `emailAllowed()` (`utils/email-preferences.ts`, missing = on) inside
`sendMemberEmail({ memberId, category, subject, html, to? })`
(`services/member-email-server.ts`). Every member-facing email goes through it:

| Switch               | Emails                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------ |
| `community_messages` | new message (first unread), offer received / countered / accepted / declined                     |
| `order_updates`      | order shipped, picked up / auto-delivered (3-day check), payment released, problem report (both) |
| `listing_activity`   | price drop on a saved listing                                                                    |
| `marketing`          | none exist yet                                                                                   |

Not gated, deliberately: the support team's copy of a problem report, shop invites, shop ownership
transfers and the chargeback notice — transactional or account mail, not preferences.

## Architecture

### Constants (`constants.ts`)

- `NOTIFICATIONS_PAGE_SIZE = 20` — the first page and the "Load more" step
- `NOTIFICATIONS_MAX = 100` — the API cap; nothing asks for more
- `NOTIFICATIONS_LIST_KEY_PREFIX = ['notifications', 'list']` — the prefix `getQueriesData` /
  `setQueriesData` sweep in the mark-read mutations
- `notificationsListKey(limit)` → `['notifications', 'list', min(limit, NOTIFICATIONS_MAX)]`
- `NOTIFICATIONS_UNREAD_KEY = ['notifications', 'unread-count']`

### Types (`types/notification.ts`)

- `NotificationType` — string union of all 15 notification types
- `Notification` — row type (hand-written, not derived from `database.ts`)
- `NotificationInsert` — insert type (omits id, is_read, created_at)
- `NotificationsResponse` — `{ notifications: Notification[]; total: number }`

### Server Services (`services/notifications-server.ts`)

- `createNotificationServer(userId, type, payload)` — insert + 100-cap pruning (admin client)
- `getNotificationsServer(userId, limit = 20, offset = 0)` — newest first, `limit` clamped to 100,
  returns `{ notifications, total }` where `total` is the **unclamped** row count
- `markAsReadServer(notificationId, userId)` — single mark-read with an ownership check
- `markAllAsReadServer(userId)` — bulk mark-read
- `getUnreadCountServer(userId)` — returns a bare `number`; the route wraps it as `{ count }`
- `resolveNotificationsServer({ types, link? | offerId?, userId? }, { title?, body?, link? })`
  (`services/resolve-notifications.ts`) — once a notification's subject is settled (invite
  accepted, withdrawn or expired; transfer accepted, declined, canceled or expired; offer accepted,
  declined, countered, expired; accepted offer's checkout lapsed) it is marked read and its body says
  how it ended. Never throws.

### Client Services (`services/notifications.ts`)

Thin fetch wrappers over the `@/libs/fetch` helpers:

- `getNotifications(limit?, offset?)` → `GET /api/notifications`
- `getUnreadCount()` → `GET /api/notifications/unread-count`
- `markAsRead(notificationId)` → `PATCH /api/notifications/{id}/read`
- `markAllAsRead()` → `PATCH /api/notifications/read-all`

### API Routes (`src/app/api/notifications/`)

| Route                             | Method | Purpose                                |
| --------------------------------- | ------ | -------------------------------------- |
| `/api/notifications`              | GET    | List (`limit` clamped ≤ 100, `offset`) |
| `/api/notifications/unread-count` | GET    | `{ count }` for the avatar dot         |
| `/api/notifications/[id]/read`    | PATCH  | Mark a single notification read        |
| `/api/notifications/read-all`     | PATCH  | Mark every notification read           |

All four answer 401 for a signed-out caller and carry `AUTH_CACHE_HEADERS`.

### Hooks (`hooks/`)

- `useNotifications(limit = NOTIFICATIONS_PAGE_SIZE, enabled = true)` — key `notificationsListKey(limit)`
  = `['notifications', 'list', limit]`, one full `NotificationsResponse` per distinct limit. The hub
  calls it at 20; the page grows `limit` by 20 per "Load more" up to 100, re-requesting from offset 0
  each time so every cache entry keeps the same shape. `placeholderData: keepPreviousData` keeps the
  visible rows on screen while the larger page loads, so "Load more" appends without a skeleton flash;
  the hub's fixed-limit call is unaffected.
- `useUnreadNotificationCount(enabled = true)` — key `['notifications', 'unread-count']`. No
  `refetchInterval`: it is driven by `useRealtimeNotifications`.
- `useRealtimeNotifications(userId, enabled = true)` — Supabase Realtime subscription on the
  `notifications` table via `subscribeToTable`, channel `realtime-notifications-<uid>`, filtered
  `user_id=eq.<uid>` and **INSERT-only** (read-state changes reach the cache through the optimistic
  mark-read mutations instead). On each INSERT it invalidates the `['notifications']` prefix and
  `['notifications', 'unread-count']`, then fires a browser notification when the row carries a title.
  **Mounted once, in `SessionEffects`** (`src/features/shell/components/session-effects/`) — never
  mount it anywhere else: a second mount shares the channel and tears it down on the first unmount.
- `useMarkNotificationRead()` / `useMarkAllNotificationsRead()` — optimistic mutations. Both
  `cancelQueries` on the bare `['notifications']` prefix, snapshot every list entry with
  `getQueriesData({ queryKey: NOTIFICATIONS_LIST_KEY_PREFIX })`, patch every list entry with
  `setQueriesData` plus the unread count directly, restore each `[key, data]` pair on error, and
  invalidate the `['notifications']` prefix on settle.

### Components (`components/`)

- `notification-item/` — a thin adapter over the shared `NotificationRow`
  (`@/components/indicators/notification-row`) that supplies mark-read plus link navigation. It owns
  no markup and no styles of its own: click → `useMarkNotificationRead` (only when unread) then
  `router.push(notification.link)` (only when there is a link). The row's anatomy, unread treatment
  and timestamp live in the shared component — change appearance there, not here.

### Page (`src/app/(frontend)/dashboard/notifications/`)

- `page.tsx` (server) — `metadata.title = 'Notifications'`, renders the client component
- `notifications-page.tsx` (client) — `limit` state seeded from `NOTIFICATIONS_PAGE_SIZE`; a
  "Mark All as Read" button shown only while something is unread. The shared `Pagination`
  (`@/components/controls/pagination`) supplies Load more **and** auto-load on scroll, enabled while
  `!atCap && total > notifications.length && limit < NOTIFICATIONS_MAX`; once
  `notifications.length >= NOTIFICATIONS_MAX` the line "Showing your latest 100 notifications"
  takes over. The results counter is deliberately **not** wired up: the API serves at most
  `NOTIFICATIONS_MAX` rows while `total` counts every notification, so at the cap it would read
  "Showing 100 of 150" and promise fifty that will never arrive. Empty state "All Caught Up" via the
  shared `EmptyState`; `ErrorState variant="banner"` with Retry. Loading is `SkeletonGroup` +
  `SkeletonCircle` + `SkeletonText`, never a local shimmer.
- Registered in the shell route registry (`src/features/shell/config/routes.ts`) as an exact row with
  `topBar: 'detail'`, `detailTitle: 'Notifications'` and the registry's default `backHref: '/dashboard'`;
  listed in both `SideNav` lists (member and shop) and in the `AccountMenu` popover, where it carries a
  "New" pill while `accountDot` is true. Below `lg` the sidebar is hidden and the detail bar hides the
  avatar row, so the Account Hub's Notifications quick action is the practical entry point there.

### Utils (`utils/`)

- `notification-config.ts` — maps `NotificationType` → icon + label + color class. It also resolves
  the design system's five short aliases (`sale`, `offer`, `message`, `price-drop`, `review`) and
  returns a generic-bell fallback for an unrecognized type instead of throwing, because a type can
  ship server-side ahead of the client.
- `dispatch-notification.ts` — fire-and-forget wrapper for cross-feature use; dynamically imports the
  server service and swallows every error so a notification can never break the parent operation.
- `notification-links.ts` — `notificationLinks` (every link target) and `NOTIFICATION_LINK_EXAMPLES`.
- `email-preferences.ts` — `emailAllowed(prefs, category)`; `services/member-email-server.ts` sends.
- `order-notifications.ts` — `notifyOrderReleased`; `services/review-notify-server.ts` —
  `notifyReviewReceived`.
- `browser-notifications.ts` — wrapper for the Web Notifications API.

## Key Patterns

- **Admin client for inserts** — notifications are written for other users, so they bypass RLS
- **Fire-and-forget dispatch** — `dispatchNotification(...)` never blocks or fails the parent request
- **Supabase Realtime, no polling** — `SessionEffects` owns the single subscription;
  `useUnreadNotificationCount` has no `refetchInterval`
- **Optimistic UI across the list prefix** — mark-read patches every `['notifications', 'list', *]`
  entry and the unread count at once, so the page and the hub's Activity section repaint together and
  before the round-trip
- **Signals are dots** — the shell shows `useShellBadges().accountDot`; numbers live in `aria-label`s
  and in the hub
- **100-notification cap** — enforced in `createNotificationServer` and stated on the page. True
  offset pagination past 100 is deferred by design for SP1.

## Directory Structure

```
src/features/notifications/
├── CLAUDE.md
├── constants.ts
├── index.ts
├── types/
│   └── notification.ts
├── services/
│   ├── notifications-server.ts
│   └── notifications.ts
├── hooks/
│   ├── use-notifications.ts
│   ├── use-unread-notification-count.ts
│   ├── use-realtime-notifications.ts
│   ├── use-mark-notification-read.ts
│   ├── use-mark-all-notifications-read.ts
│   └── __tests__/
├── components/
│   └── notification-item/
│       ├── index.tsx
│       └── __tests__/
└── utils/
    ├── notification-config.ts
    ├── dispatch-notification.ts
    └── browser-notifications.ts
```

`index.ts` re-exports the four types, the four client services and the four query/mutation hooks —
but **not** `useRealtimeNotifications`, which is imported directly by `SessionEffects` precisely
because it must stay a single-mount hook.

## Related Features

- **Shell** (`src/features/shell/`) — the avatar dot, `SessionEffects`'s ownership of the realtime
  subscription, and the route-registry entry for `/dashboard/notifications`
- **Dashboard** (`src/features/dashboard/`) — the Activity section renders the latest five rows out of
  the shared `['notifications', 'list', 20]` entry
- **Messaging, orders, reviews, watchlist** — dispatch the types in the table above

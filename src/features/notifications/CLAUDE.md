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

**Only `new_message` is dispatched today.** It is sent from the two messaging write routes —
`src/app/api/messaging/threads/[thread_id]/messages/route.ts` and `.../upload/route.ts` — to every
other thread participant plus every shop member holding `messaging:view`, with
`link: /dashboard/messages/{thread_id}`. Every other row below is the type's _intended_ target, not a
live dispatch; two of those targets are not routes yet.

| Type              | Trigger                         | Link target                       | Route exists |
| ----------------- | ------------------------------- | --------------------------------- | ------------ |
| `new_message`     | Message sent in thread          | `/dashboard/messages/{thread_id}` | yes          |
| `offer_received`  | Buyer submits offer             | `/dashboard/messages/{thread_id}` | yes          |
| `offer_accepted`  | Seller accepts offer            | `/dashboard/messages/{thread_id}` | yes          |
| `offer_declined`  | Seller declines offer           | `/dashboard/messages/{thread_id}` | yes          |
| `offer_expired`   | Offer TTL expires               | `/dashboard/messages/{thread_id}` | yes          |
| `item_sold`       | Listing purchased               | `/dashboard/orders/{id}`          | **no**       |
| `order_shipped`   | Order marked shipped            | `/dashboard/orders/{id}`          | **no**       |
| `order_delivered` | Order marked delivered          | `/dashboard/orders/{id}`          | **no**       |
| `review_received` | Review left on profile          | `/dashboard/reviews`              | **no**       |
| `price_drop`      | Watched listing price decreased | `/listing/{id}`                   | yes          |
| `listing_watched` | Someone watched your listing    | `/dashboard/listings`             | yes          |

`/dashboard/orders` is a single page with no `[id]` segment, and there is no `/dashboard/reviews`
route at all. Ship those routes before dispatching the types that point at them, or the notification
lands on a 404.

## Architecture

### Constants (`constants.ts`)

- `NOTIFICATIONS_PAGE_SIZE = 20` — the first page and the "Load more" step
- `NOTIFICATIONS_MAX = 100` — the API cap; nothing asks for more
- `NOTIFICATIONS_LIST_KEY_PREFIX = ['notifications', 'list']` — the prefix `getQueriesData` /
  `setQueriesData` sweep in the mark-read mutations
- `notificationsListKey(limit)` → `['notifications', 'list', min(limit, NOTIFICATIONS_MAX)]`
- `NOTIFICATIONS_UNREAD_KEY = ['notifications', 'unread-count']`

### Types (`types/notification.ts`)

- `NotificationType` — string union of all 11 notification types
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
  "Mark all as read" button shown only while something is unread. The shared `Pagination`
  (`@/components/controls/pagination`) supplies Load more **and** auto-load on scroll, enabled while
  `!atCap && total > notifications.length && limit < NOTIFICATIONS_MAX`; once
  `notifications.length >= NOTIFICATIONS_MAX` the line "Showing your latest 100 notifications"
  takes over. The results counter is deliberately **not** wired up: the API serves at most
  `NOTIFICATIONS_MAX` rows while `total` counts every notification, so at the cap it would read
  "Showing 100 of 150" and promise fifty that will never arrive. Empty state "All caught up" via the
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
- **Messaging** — the only feature dispatching notifications today (`new_message`, from the message
  send and image upload routes)
- **Watchlist** — `price_drop` notifications (future integration)

# Context Feature

## Overview

The context feature manages which entity (member or shop) the user is currently acting as in the Nessi dashboard. This is the architectural backbone for context switching — it determines which identity is active and what data the dashboard displays.

## Architecture

- **stores/context-store.ts** — Zustand store with localStorage persistence managing the active context
- **utils/handle-context-revocation.ts** — Revocation handler utility: switches context to member, cancels in-flight queries, invalidates the query cache, and dispatches a `CustomEvent` for the listener component to display a toast
- **components/context-revocation-listener.tsx** — React component mounted once in `src/libs/providers.tsx` (`Providers`), so it is live on every route; listens for the revocation `CustomEvent` and triggers a toast notification + navigation back to the member dashboard

## ActiveContext Type

Discriminated union representing the two possible active identities:

- `{ type: 'member' }` — user is acting as themselves
- `{ type: 'shop'; shopId: string; shopName?: string }` — user is acting as a shop (shopName is stored for display in revocation toasts without requiring a fetch)

## Store Shape

**State:**

- `activeContext: ActiveContext` — defaults to `{ type: 'member' }`

**Actions:**

| Action                            | Purpose                                                                       |
| --------------------------------- | ----------------------------------------------------------------------------- |
| `switchToMember()`                | Set active context to the member identity                                     |
| `switchToShop(shopId, shopName?)` | Set active context to a specific shop by ID, optionally storing the shop name |
| `reset()`                         | Clear to default member context (used on logout)                              |

## Persistence

Uses `zustand/middleware` `persist` with localStorage. Storage key: `'nessi-context'`. Defaults to member context when no persisted value exists.

## Access Pattern

The store is wrapped with `createSelectors` from `@/libs/create-selectors`. Access individual slices via auto-generated selectors:

```ts
useContextStore.use.activeContext();
```

## Consumers

- **AccountTrigger / AccountMenu** (`src/features/shell/components/account-trigger/`, `.../account-menu/`) — display the active identity (member or shop avatar and name) in the TopBar
- **ContextSwitcher / ContextSheet** (`src/features/shell/components/context-switcher/`, `.../context-sheet/`) — let the member switch between their own identity and any shop they belong to. `ContextSwitcher` renders inside the lg account popover (`AccountMenu`) and inside the global `ContextSheet`, opened from anywhere via `useShellStore.getState().openContextSheet()`
- **useShellIdentity** (`src/features/shell/hooks/use-shell-identity.ts`) — reads `activeContext` via selectors and resolves the shop row through `useShop(shopId)`; the single identity source for the TopBar
- **useContextSwitch** (`src/features/shell/hooks/use-context-switch.ts`) — the single writer used by every switch UI; wraps `switchToShop` / `switchToMember` with the "Now acting as {name}" toast and never navigates
- **SessionEffects** (`src/features/shell/components/session-effects/`) — subscribes to this store and invalidates `['messages']` and `['orders']` on every context change, whichever component wrote the store
- **Fetch wrapper** (`src/libs/fetch.ts`) — attaches `X-Nessi-Context` header on every request (`member` or `shop:{shopId}`) by reading from `useContextStore.getState()` outside React
- **Query client** (`src/libs/query-client.ts`) — global `onError` callback calls `handleContextRevocation()` when a `FetchError` with status 403 is detected, acting as a safety net for queries that bypass the fetch wrapper

## Context Revocation

When a user is acting as a shop and their access to that shop is revoked (e.g., removed from the shop), subsequent API requests return 403 with `code: 'SHOP_ACCESS_REVOKED'`. Only that code revokes (`isShopAccessRevoked` in `src/libs/fetch-error.ts`); a 403 with `SHOP_PERMISSION_DENIED` (a role lacking one permission) or any other 403 leaves the context alone (audit SS-B6).

### Event Flow

```
API response 403
  → fetch.ts (or query onError) detects FetchError 403 with code SHOP_ACCESS_REVOKED
  → handleContextRevocation() called
      → deduplication check: exits if a revocation was already handled within the last 2 seconds
      → switchToMember() — switches the Zustand store back to member context
      → queryClient.cancelQueries() — cancels any in-flight queries
      → queryClient.invalidateQueries() — marks cache as stale so fresh data is fetched for member context
      → window.dispatchEvent(new CustomEvent('nessi:context-revoked', { detail: { shopName } }))
  → ContextRevocationListener (mounted once in Providers) receives the event
      → displays a toast: "You no longer have access to [shopName]." (revocationMessage, no double period)
      → navigates to /dashboard (member root)
```

### Deduplication

`handleContextRevocation()` records a timestamp when it first fires. If called again within 2 seconds of the previous invocation it exits immediately. This prevents multiple simultaneous 403 responses (e.g., parallel queries all failing at once) from triggering repeated toasts and navigations.

### FetchError Class

`src/libs/fetch-error.ts` — Custom error class that extends `Error` with a `status: number` property. The fetch wrapper (`src/libs/fetch.ts`) throws a `FetchError` instead of a plain `Error` whenever an API response is not OK, allowing consumers to branch on HTTP status code.

### Tanstack Query Safety Net

`src/libs/query-client.ts` configures a global `onError` in the `QueryCache` constructor. If a query throws a `FetchError` with `status === 403`, it calls `handleContextRevocation()`. This catches cases where query functions make direct fetch calls that are not routed through the shared fetch wrapper.

### Files Involved

| File                                                              | Role                                                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `src/libs/fetch-error.ts`                                         | `FetchError` class with `status` property                                            |
| `src/libs/fetch.ts`                                               | Throws `FetchError` on non-OK responses; calls `handleContextRevocation()` on 403    |
| `src/libs/query-client.ts`                                        | Global `QueryCache` `onError` handler as safety net                                  |
| `src/features/context/utils/handle-context-revocation.ts`         | Core revocation handler: dedup, store reset, query cancel/invalidate, event dispatch |
| `src/features/context/components/context-revocation-listener.tsx` | Mounted once in `Providers`; shows toast and navigates on revocation event           |

## Key Patterns

- **Shell integration** — `useShellIdentity` reads `activeContext` via selectors and resolves the shop through `useShop(shopId)` in shop context (member identity while it loads); `isReady` gates the avatar so there is no guest → member flash
- **Dashboard-wide consumption** — the active context is read by `SideNav`, `ShopRouteGuard`, `useHubSummary` and feature components to determine which data source (member vs. shop) to query; hooks that can 403 in shop context are enabled from `useShopPermissions().isPending` + `hasAccess`
- **Logout cleanup** — `useLogout()` (`src/features/shell/hooks/use-logout.ts`) sets `signingOut` on the shell store, calls `useContextStore.getState().reset()`, then `logout()`; do not hand-roll this order elsewhere
- **Cross-refresh persistence** — localStorage ensures the active context survives page refreshes without requiring a re-selection
- **Hydration safety** — context-dependent rendering sits behind `useIsMounted()` (`src/features/shared/hooks/use-is-mounted.ts`) to prevent SSR/client hydration mismatches
- **Revocation listener placement** — `ContextRevocationListener` is mounted once in `Providers` (`src/libs/providers.tsx`), so it is present on every route for the whole session
- **Staleness after a switch** — handled once by the `SessionEffects` store subscription, which covers the `['messages']` and `['orders']` key families; any other context-dependent query must include a context key of its own (see `contextKey` in `src/features/listings/hooks/use-listings.ts`) or it shows cached data from the previous identity

# Reservations Feature

## Overview

Reservations provide checkout-time inventory locking for 1-of-1 listings. When a buyer initiates checkout, the listings in their cart are reserved for 10 minutes (TTL), preventing concurrent purchases by other buyers. If checkout is not completed within the TTL, the reservation expires automatically and the listing status reverts to `active`. Reservations are created atomically per listing — partial success is supported, meaning some listings may reserve while others fail (e.g., if another buyer reserved first).

## Architecture

- **types/reservation.ts** — Database-derived types: `Reservation`, `ReservationInsert`, `ReservationWithListing`, `ReservationResult`, `ReservationCheck`
- **services/reservation-server.ts** — Server-side Supabase queries using the admin client for listing status mutations. Called by API route handlers only.
- **services/reservation.ts** — Client-side fetch wrappers calling API routes via `@/libs/fetch` helpers.
- **hooks/use-reservations.ts** — Tanstack Query hooks for reservation state and mutations.

## Database Schema

### `reservations` table

| Column           | Type        | Constraints                                                    |
| ---------------- | ----------- | -------------------------------------------------------------- |
| `id`             | UUID        | PK, `gen_random_uuid()`                                        |
| `listing_id`     | UUID        | NOT NULL, FK `listings(id) ON DELETE CASCADE`, UNIQUE (1-to-1) |
| `reserved_by`    | UUID        | NOT NULL, FK `members(id) ON DELETE CASCADE`                   |
| `reserved_until` | TIMESTAMPTZ | NOT NULL — expiry timestamp (created_at + 10 minutes)          |
| `created_at`     | TIMESTAMPTZ | NOT NULL, DEFAULT `now()`                                      |

**Constraints:**

- `UNIQUE (listing_id)` — only one active reservation per listing at a time (enforced by `isOneToOne: true` FK relationship)

**RLS Policies:**

| Policy                            | Operation | Roles         | Rule                                              |
| --------------------------------- | --------- | ------------- | ------------------------------------------------- |
| Users can view own reservations   | SELECT    | authenticated | `USING (reserved_by = auth.uid())`                |
| Service role manages reservations | ALL       | service_role  | Unrestricted — used by admin client in API routes |

**FK Relationships:**

- `reservations.listing_id` → `listings.id` ON DELETE CASCADE (one-to-one)
- `reservations.reserved_by` → `members.id` ON DELETE CASCADE

**Carts survive a hold.** Since `20261201000300_checkout.sql`, `handle_listing_status_change()` empties carts only when a listing leaves sale for good (sold, archived, deleted, draft) — not on `active → reserved`, which used to delete the checking-out buyer's own cart rows.

**Listing status transitions:**

When a reservation is created, the associated listing status is updated from `active` → `reserved` (requires admin client to bypass RLS). When a reservation expires or is released, status reverts to `active`.

**A lapsed hold is no hold (migration `20261201000600`).** Expiry never depends on a job running:

- `try_reserve_listing(listing, buyer, minutes)` reserves atomically under a row lock: it deletes a lapsed hold (anyone's) and the buyer's own earlier hold, treats `reserved` with no live hold as on sale, and returns `failure` = `sold` / `not_active` / `already_reserved` otherwise. `reserveListingsServer` calls it per listing.
- `create_checkout_order()` sells to the paying buyer when their own hold lapsed, as long as nobody else holds it live and it is still on sale; the webhook's `canStillSell` applies the same rule.
- The cart treats a lapsed hold as available (`src/features/cart/utils/hold-state.ts`).
- **Sweeps:** `release_expired_reservations()` deletes lapsed rows and also repairs any listing left `reserved` with no hold row. It runs from pg_cron every minute (scheduled by the migration where the extension exists), from `GET /api/cron/reservations-release` (vercel.json, daily — the Hobby plan's limit), and at the start of every checkout. Browse/search/home still filter `status = 'active'`, so for those surfaces a lapsed hold is visible again once a sweep has run (within a minute with pg_cron).
- **A live hold blocks the seller.** `PATCH /api/listings/[id]/status` (mark sold, deactivate) and
  `DELETE /api/listings/[id]` answer 409 `{ error: CHECKOUT_HOLD_MESSAGE, code: 'checkout_hold' }`
  while `getLiveCheckoutHoldServer(listingId)` finds an unexpired hold (`utils/checkout-hold.ts`).
  A lapsed hold does not block: the route sweeps and goes on. The write itself is
  compare-and-set against `reserved`, so a hold taken between the check and the write also
  refuses. The dashboard shows the message (`listingActionErrorDescription`).
- **Removing a cart line ends its hold.** `DELETE /api/cart/[id]` calls
  `releaseReservationsForListingsServer(buyer, [listing])` after the row is gone, so the listing is
  back on sale at once instead of after the TTL. Best effort: a failed release is logged and the
  hold lapses by itself.
- **No direct writes.** Members have no INSERT/UPDATE/DELETE on `reservations` (policies `reservations_insert_own` / `reservations_delete_own` dropped). Holds are created only by starting a checkout.

### `release_expired_reservations()` RPC

```sql
-- Returns: void
-- Deletes all reservations where reserved_until < now()
-- and reverts associated listing statuses to 'active'
SELECT release_expired_reservations();
```

Registered in database types as:

```ts
release_expired_reservations: {
  Args: never;
  Returns: undefined;
}
```

**Invocation strategy (two-layer):**

1. **pg_cron** (primary) — Scheduled every minute by migration `20261201000600` (job `release-expired-reservations`) where the extension is available. Backed by `/api/cron/reservations-release` and the checkout-start sweep.
2. **Application-layer fallback** — `cleanup-before-read` pattern: reservation service calls `release_expired_reservations()` before any read operation (e.g., `getReservationStatus`). Ensures correctness even if pg_cron is delayed or disabled.

## Key Patterns

- **Admin client for status mutations** — Listing status changes (`active` → `reserved` and back) are performed using the Supabase admin client (`@/libs/supabase/admin`) because the server client cannot bypass RLS to update listings owned by other users. Reservation creation and status revert are always paired in the same server function.
- **Cleanup-before-read** — Before checking reservation status, `release_expired_reservations()` RPC is called to flush any expired rows. This prevents stale `reserved` states from blocking checkout.
- **Max-1-extension** — A reservation may be extended once (refreshing `reserved_until` to now + 10 minutes). Subsequent extension attempts return an error. Extension resets are tracked in application logic, not the database schema.
- **Partial reservation support** — `ReservationResult` separates successful reservations (`reserved[]`) from failures (`failed[]`). The checkout flow proceeds with the successfully reserved subset; the buyer is shown which items couldn't be reserved and why (`already_reserved`, `sold`, `not_active`).
- **Atomic per-listing** — Each listing is reserved independently. There is no transaction across multiple listings — partial success is expected and handled by the UI.

## Service Functions

### Server (`src/features/reservations/services/reservation-server.ts`)

Uses admin client (`@/libs/supabase/admin`) for listing status mutations. Uses server client (`@/libs/supabase/server`) for read operations. Called by API route handlers only.

| Function                               | Signature                                              | Description                                                                                                     |
| -------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `cleanupExpiredReservationsServer`     | `() => Promise<void>`                                  | Calls `release_expired_reservations()` RPC; best-effort, logs errors without throwing                           |
| `reserveListingsServer`                | `(userId, listingIds) => Promise<ReservationResult>`   | Reserves each listing through `try_reserve_listing()` (atomic, lapsed holds ignored); returns reserved + failed |
| `releaseReservationServer`             | `(userId, listingId) => Promise<void>`                 | Deletes a single reservation; reverts listing status to `active`                                                |
| `releaseAllReservationsServer`         | `(userId) => Promise<void>`                            | Releases all of a user's active reservations (e.g., on cart clear or checkout abandonment)                      |
| `getActiveReservationsServer`          | `(userId) => Promise<ReservationWithListing[]>`        | Cleanup-before-read; returns user's reservations joined with listing data                                       |
| `extendReservationServer`              | `(userId, listingId, minutes) => Promise<Reservation>` | Extends `reserved_until` by N minutes (max 10, once per reservation); errors if already extended                |
| `isListingReservedServer`              | `(listingId) => Promise<ReservationCheck>`             | Cleanup-before-read; returns reservation status with optional reservedBy/reservedUntil                          |
| `releaseReservationsForListingsServer` | `(userId, listingIds) => Promise<void>`                | Checkout: release the buyer's holds on these listings; a hold already gone is not an error                      |
| `extendReservationsForListingsServer`  | `(userId, listingIds) => Promise<string \| null>`      | Checkout: give each hold its one extension; returns the earliest remaining expiry                               |

### Client (`src/features/reservations/services/reservation.ts`)

Thin fetch wrappers using `@/libs/fetch` (`get`, `post`, `del`, `patch`). Called by Tanstack Query hooks.

| Function                 | HTTP                                      | Returns                    |
| ------------------------ | ----------------------------------------- | -------------------------- |
| `getActiveReservations`  | `GET /api/reservations`                   | `ReservationWithListing[]` |
| `releaseAllReservations` | `DELETE /api/reservations`                | `{ success: boolean }`     |
| `releaseReservation`     | `DELETE /api/reservations/{listingId}`    | `{ success: boolean }`     |
| `checkReservation`       | `GET /api/reservations/check/{listingId}` | `ReservationCheck`         |

## Hooks

| Hook                             | Query Key                               | Purpose                                                     | Optimistic                                       |
| -------------------------------- | --------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------ |
| `useActiveReservations()`        | `['reservations', userId]`              | Fetch user's active reservations with listing data          | —                                                |
| `useReleaseReservation()`        | mutation, invalidates reservations+cart | Release a specific reservation                              | Yes — filters item from cache, rollback on error |
| `useReleaseAllReservations()`    | mutation, invalidates reservations+cart | Release all user reservations                               | Yes — sets empty array, rollback on error        |
| `useCheckReservation(listingId)` | `['reservation-check', listingId]`      | Check if a listing is currently reserved (no auth required) | —                                                |

**Query key convention:** User-scoped queries use `['reservations', userId]`. Public checks use `['reservation-check', listingId]`. `staleTime` is 10s for reservations and 15s for checks (shorter than the 60s global default due to time-sensitivity).

**Invalidation strategy:** Mutations that modify reservations invalidate both `['reservations', userId]` and `['cart', userId]` in `onSettled` — cart UI needs to reflect reservation state changes.

## API Routes

| Method | Route                           | Auth Required | Status Codes    | Description                                                 |
| ------ | ------------------------------- | ------------- | --------------- | ----------------------------------------------------------- |
| GET    | `/api/reservations`             | Yes           | 200/401/500     | Get user's active reservations with listing data            |
| DELETE | `/api/reservations`             | Yes           | 200/401/500     | Release all of user's active reservations                   |
| DELETE | `/api/reservations/[listingId]` | Yes           | 200/401/404/500 | Release a specific reservation and revert listing to active |

`POST /api/reservations` and `PATCH /api/reservations/[listingId]` were removed on 2026-12-02: nothing in the app called them, and they let any signed-in member take any listing off sale with no checkout. Holds come from `POST /api/checkout` (and its payment step's one extension) only.
| GET | `/api/reservations/check/[listingId]` | No | 200/500 | Check if a listing is currently reserved (`{ reserved: boolean }`) |

**Route files:**

- `src/app/api/reservations/route.ts` — GET (list), DELETE (release all)
- `src/app/api/reservations/[listingId]/route.ts` — DELETE (release one)
- `src/app/api/reservations/check/[listingId]/route.ts` — GET (public status check)

## Related Features

- `src/features/cart/` — Cart items are the source of `listingIds` passed to `reserveListings` at checkout initiation. Cart validation runs before reservation to remove sold/deleted items.
- `src/features/listings/` — `listing_status` enum includes `'reserved'`; reservation service mutates listing status. Listing detail page shows "Reserved" badge when `status === 'reserved'`.
- `src/features/orders/` — A successful checkout (all listings reserved + payment confirmed) transitions listing status from `reserved` → `sold` and creates order rows. If payment fails, reservations are released.

## Directory Structure

```
src/features/reservations/
├── CLAUDE.md
├── types/
│   └── reservation.ts          # Reservation, ReservationInsert, ReservationWithListing, ReservationResult, ReservationCheck
├── services/
│   ├── reservation-server.ts   # Server-side Supabase queries (admin client for status mutations)
│   └── reservation.ts          # Client-side fetch wrappers
└── hooks/
    └── use-reservations.ts     # Tanstack Query hooks for status checks and mutations

src/app/api/reservations/
├── route.ts                    # POST (create), GET (list), DELETE (release all)
├── [listingId]/
│   └── route.ts                # DELETE (release one), PATCH (extend)
└── check/
    └── [listingId]/
        └── route.ts            # GET (public status check)
```

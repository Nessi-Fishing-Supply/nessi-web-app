# Blocks Feature

## Overview

Blocked members management and enforcement. Two responsibilities:

1. **Management** — lets authenticated users view and unblock members they have previously blocked (account settings UI)
2. **Enforcement** — prevents blocked users from viewing the blocker's profiles, shops, listings, and purchasing their items (server-side checks)

Blocking itself is triggered from messaging/profiles; this feature owns the management view (list + unblock) and all enforcement logic.

## Architecture

- **types/block.ts** — Database-derived types: `MemberBlock` (Row), `BlockedMemberItem` (denormalized with resolved name, avatar, and slug for display)
- **services/block-server.ts** — Server-side Supabase queries (uses `@/libs/supabase/server`): `isBlockedByServer` (enforcement check), `getBlockedMembersServer` (lists all blocks for the authenticated user, joins members to resolve name/avatar/slug), `unblockMemberServer` (removes a block row by `blocked_id`)
- **services/block.ts** — Client-side fetch wrappers: `getBlockedMembers` (GET `/api/blocks`), `unblockMember` (DELETE `/api/blocks?blocked_id={uuid}`)
- **hooks/use-blocked-members.ts** — `useBlockedMembers()`: query key `['blocks', userId]`, fetches the list of blocked members for the authenticated user. `useUnblockMember()`: mutation that removes a member from the block list with optimistic cache removal; rolls back on error

## Block Enforcement

### `isBlockedByServer(viewerId, ownerId)`

Shared server-side utility that checks whether `ownerId` (the content owner / blocker) has blocked `viewerId` (the viewer / blocked party).

**Signature:** `isBlockedByServer(viewerId: string | null, ownerId: string): Promise<boolean>`

**Short-circuit cases (returns `false`):**

- `viewerId` is `null` or `undefined` (unauthenticated visitor)
- `viewerId === ownerId` (self-view)

**Query:** `member_blocks WHERE blocker_id = ownerId AND blocked_id = viewerId` using `.maybeSingle()`. Returns `true` if a row exists.

**RLS requirement:** Uses the `member_blocks_select_blocked` policy (`blocked_id = auth.uid()`) so the server client (operating under the viewer's JWT) can query blocks where they are the blocked party.

### Enforcement Points

| Location       | File                                                   | Check                                                                                                                                                                   | Action       |
| -------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Member profile | `src/app/(frontend)/member/[slug]/page.tsx`            | `isBlockedByServer(currentUserId, member.id)`                                                                                                                           | `notFound()` |
| Shop page      | `src/app/(frontend)/shop/[slug]/page.tsx`              | `isBlockedByServer(currentUserId, shop.owner_id)`                                                                                                                       | `notFound()` |
| Listing detail | `src/app/(frontend)/listing/[id]/load-listing-page.ts` | `isBlockedByServer(currentUserId, listingAnswererServer(listing))`: the shop's owner for a shop listing, else the seller; offers closed via `blockedListingIdsForBuyer` | `notFound()` |

**Design decisions:**

- Blocked users see the same not-found page as non-existent entities — no information leakage
- `generateMetadata` also checks blocks so OG crawlers don't leak profile data
- Search results are NOT filtered — enforcement is at detail/action level only
- Page visibility uses `seller_id`; trade (cart, checkout, orders, offers, messages) uses the shop's owner via `trade-access-server.ts`
- Cart validation uses one shop-owner query and one block query for the whole cart (no N+1)

### Trade access: one rule for messaging, offers and purchase (2026-12-03)

`services/trade-access-server.ts` answers "may these two parties trade or talk". A **party** is a
member or a shop; a block is between members, so a party resolves to the people who answer for it:

- a member → themselves;
- a shop → its **owner** (the person behind it, who is paid), plus the **staff member acting for it
  right now** when there is one (answering a message or an offer).

A block either way between anyone on one side and anyone on the other refuses. So a buyer who
blocked, or was blocked by, a shop's owner cannot buy from, offer to or message that shop; a buyer
blocked by (or blocking) one staff member is not served by that staff member, but the owner and the
rest of the staff may still answer for the shop, and **purchase counts only the owner** (no staff
member acts in a purchase). Reads use the service role; only yes/no leaves the module.

| Function                       | Used by                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------- |
| `blockedListingIdsForBuyer`    | cart add / validate / guest merge, checkout start and pay, order creation, the buyer's order list |
| `mayTradeServer`               | `createOfferServer`, `loadRespondable` (acting staff), the order-thread POST                      |
| `threadAccessServer` / `…ById` | message send + photo upload, thread read (`can_send`, `order_only`), inbox                        |

**Purchase, both ways, every step** (proven by `__tests__/block-purchase.db.test.ts`, member and
shop listings, each direction):

| Step                                        | Effect                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------- |
| `addToCartServer`                           | `'Listing not available to you'` → 403 "You cannot purchase this listing" |
| `validateCartServer`                        | line `removed` with `reason: 'unavailable'` ("No longer available")       |
| `mergeGuestCartServer`                      | line dropped, counted with the other lines that did not carry over        |
| `startCheckout` (`loadCandidates`)          | `items_unavailable`, problem reason `unavailable`                         |
| `startPayment` (`findLapsedLines`)          | checkout closed, `items_unavailable` / `unavailable`, nothing charged     |
| `fulfillCheckoutPayment` (`isTradeBlocked`) | line refused and refunded exactly like an unsellable line                 |

No reason ever says "blocked" — the blocked side is never told.

**An order in flight survives a block** (coordinator decision; proven by
`__tests__/block-order-in-flight.db.test.ts`). While an order between the two is unfinished
(`paid`, `shipped`, `delivered`, `verification`, `disputed` — `UNFINISHED_ORDER_STATUSES`):

- the **direct conversation between the order's buyer and seller** (member or shop) stays open —
  text and photos only; `threadAccessServer` returns `order_only`, the thread read carries
  `order_only: true`, and the thread shows `ORDER_ONLY_THREAD_NOTICE` ("Messages here are limited to
  this order.") to both sides with no Make an offer. It stays in the blocked member's inbox;
- `POST /api/messaging/threads { orderId }` still opens it; no other new conversation, offer or
  follow is allowed;
- the buyer's order (`getOrdersByBuyerServer` sets `listing_reachable: false`) still shows the item
  and every action, but does not link to the listing, profile or shop page that is not-found for
  them;
- problem reports and buyer/seller order actions have no block check and work as normal.

Once the order is `released` or `refunded` the conversation locks like any other.

### Conversation, offers and follows (2026-12-03)

`isBlockedEitherWayServer(memberId, otherIds, client?)` — a block **either way** ends trade between
the two members, so the blocker cannot keep writing to someone who cannot answer:

| Where                                          | Effect                                                        |
| ---------------------------------------------- | ------------------------------------------------------------- |
| `POST /api/messaging/threads` (and `orderId`)  | 403, no new conversation                                      |
| `POST .../threads/[id]/messages`, `.../upload` | 403 in an existing conversation                               |
| `createOfferServer`                            | 403 (`mayTradeServer`: the seller, or the shop's owner)       |
| `loadRespondable` (accept / counter / decline) | 403 for an offer made before the block (owner + acting staff) |
| `createFollowServer` (member, or shop's owner) | 403 "You can’t follow this member."                           |

The confirmation states it in one sentence (`utils/block-copy.ts`, `blockEffectSentence`); the
Blocked members page uses `HOW_TO_BLOCK` + `BLOCK_EFFECT_GENERAL`. Proven against the local
database by `__tests__/block-enforcement.db.test.ts`.

### Entry points

- **A conversation's ⋮ menu** (`messaging/components/thread-actions-menu`), at every width: View
  profile / View shop, and Block / Unblock — member-to-member only (not with a shop, nor when
  reading as a shop: blocks are between members, and blocking "a shop" would block the person
  behind it). After blocking, the thread shows "You blocked …" and the compose bar is disabled.
- **A member's profile** (`member/[slug]`): `BlockMemberButton`, a quiet text button beside
  Follow and Message. Hidden for guests and on your own profile.
- **Shop pages offer no Block**: the model has no shop blocks (`member_blocks` is member to
  member); a shop's page is hidden from a member its owner blocked, via `owner_id`.

Both use `hooks/use-block-toggle.tsx` (`useBlockToggle`): blocking asks first, unblocking is
immediate with a toast, and `isBlocked` comes from `useBlockedMembers()`.

## Database Schema

### `member_blocks` table

| Column       | Type        | Notes                                         |
| ------------ | ----------- | --------------------------------------------- |
| `id`         | uuid        | Primary key, `gen_random_uuid()`              |
| `blocker_id` | uuid        | FK → members.id (ON DELETE CASCADE), NOT NULL |
| `blocked_id` | uuid        | FK → members.id (ON DELETE CASCADE), NOT NULL |
| `created_at` | timestamptz | NOT NULL, DEFAULT `now()`                     |

**Constraints:** `UNIQUE (blocker_id, blocked_id)` — prevents duplicate blocks. `CHECK (blocker_id != blocked_id)` — prevents self-blocks.

**RLS Policies:**

| Policy                         | Operation | Rule                                   |
| ------------------------------ | --------- | -------------------------------------- |
| `member_blocks_select_own`     | SELECT    | `USING (blocker_id = auth.uid())`      |
| `member_blocks_select_blocked` | SELECT    | `USING (blocked_id = auth.uid())`      |
| `member_blocks_insert_own`     | INSERT    | `WITH CHECK (blocker_id = auth.uid())` |
| `member_blocks_delete_own`     | DELETE    | `USING (blocker_id = auth.uid())`      |

The `member_blocks_select_blocked` policy (added in migration `20260330100000`) enables the enforcement utility to check blocks from the blocked user's perspective using the server client (user JWT), without the admin client.

## API Routes

| Method | Route                           | Auth Required | Status Codes        | Description                                                     |
| ------ | ------------------------------- | ------------- | ------------------- | --------------------------------------------------------------- |
| GET    | `/api/blocks`                   | Yes           | 200/401/500         | List all members blocked by the authenticated user              |
| DELETE | `/api/blocks?blocked_id={uuid}` | Yes           | 200/400/401/404/500 | Unblock a member (blocked_id via query param, 404 if not found) |

## Hooks

| Hook                  | Query Key            | Purpose                             | Optimistic                                  |
| --------------------- | -------------------- | ----------------------------------- | ------------------------------------------- |
| `useBlockedMembers()` | `['blocks', userId]` | List all blocked members            | —                                           |
| `useUnblockMember()`  | mutation             | Remove a member from the block list | Yes — removes from cache, rollback on error |

**Query key convention:** `['blocks', userId]` is user-scoped via `useAuth()`. All mutations invalidate this key in `onSettled`.

## Components

### BlockedMemberCard

Displays a single blocked member as a ruled row in the one card of `/dashboard/account/blocked-members` (the page uses the settings pages' column and title, says what a block does under the title, and from lg shows its own link back to Account settings). Self-contained: manages its own unblock mutation via `useUnblockMember` internally, with toast feedback on success/error.

**Props:**

| Prop   | Type                | Required | Description                                   |
| ------ | ------------------- | -------- | --------------------------------------------- |
| `item` | `BlockedMemberItem` | Yes      | The blocked member with resolved display data |

**Features:**

- Avatar (falls back to initials), linked name to member profile (via slug), relative block date, Unblock button
- Unblock button triggers `useUnblockMember` — optimistic cache removal, rollback on error
- Toast on success: "Unblocked — {name} has been unblocked."
- Toast on error: "Couldn’t unblock this member" with "Check your connection and try again."
- `aria-label="Unblock {name}"` on button
- One row at every width: photo and name (truncated) on the left, a small `light outline` Unblock at the far end (undoing a block is not destructive, so it is not red)

## Key Patterns

- **Server client** — All server services use `@/libs/supabase/server` (cookie-based auth, user JWT), not the admin client. Auth is enforced at the API layer.
- **DELETE via query params** — `DELETE /api/blocks` reads `blocked_id` from `searchParams` (not the request body). This mirrors the pattern in follows (`DELETE /api/follows`).
- **Optimistic cache removal** — `useUnblockMember` cancels in-flight `['blocks']` queries, snapshots previous data, removes the item from cache immediately, and restores on error. Mirrors the optimistic delete pattern in addresses and follows.
- **No admin client** — Blocks are scoped to the authenticated user via RLS. No elevated permissions are needed. The enforcement utility uses the `member_blocks_select_blocked` RLS policy to query from the blocked user's perspective.
- **Resolved display data** — `getBlockedMembersServer` joins the `members` table to resolve `name` (first_name + last_name), `avatar_url`, and `slug` server-side. This avoids N+1 lookups in the component layer.
- **Batch block check** — `validateCartServer` collects all unique seller IDs and performs a single `IN` query on `member_blocks` to avoid N+1 queries.

## Directory Structure

```
src/features/blocks/
├── AGENTS.md
├── index.ts                              # Barrel export (types, hooks, isBlockedByServer)
├── types/
│   └── block.ts                          # MemberBlock, BlockedMemberItem
├── services/
│   ├── block-server.ts                   # isBlockedByServer, getBlockedMembersServer, unblockMemberServer
│   └── block.ts                          # Client-side fetch wrappers
├── hooks/
│   └── use-blocked-members.ts            # Query + mutation: useBlockedMembers, useUnblockMember
└── components/
    └── blocked-member-card/
        ├── index.tsx                      # BlockedMemberCard component (use client)
        └── blocked-member-card.module.scss

src/app/api/blocks/
└── route.ts                              # GET (list blocked), DELETE (unblock)
```

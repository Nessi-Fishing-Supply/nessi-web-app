# Orders Feature

Escrow-based order management for buyers and sellers. Orders are created by the Stripe webhook handler when a `payment_intent.succeeded` event fires — never directly by the client. Funds are held in escrow until the buyer accepts delivery or the verification window expires, at which point a Stripe Transfer releases payment to the seller.

## Overview

An order is created atomically when Stripe confirms payment on a listing checkout session. The order record holds the full financial snapshot (amount, Nessi fee, shipping cost), buyer/seller identities, and shipping details. The lifecycle moves through status and escrow states in tandem: the `status` column tracks the fulfillment stage visible to users; `escrow_status` tracks the financial state visible to the platform.

Sellers mark orders as shipped (providing tracking). The buyer marks it arrived (or the system assumes so 30 days after shipping), which sets `delivered` and opens a 3-day check window. Accepting ("arrived as described") releases funds immediately and is allowed from `shipped` onward. If the window expires without action, a cron job auto-releases funds. The rules live in `utils/lifecycle.ts`.

## Database Schema

### `orders` table

| Column                     | Type        | Constraints                                                    |
| -------------------------- | ----------- | -------------------------------------------------------------- |
| `id`                       | UUID        | PK, `gen_random_uuid()`                                        |
| `listing_id`               | UUID        | NOT NULL, FK `listings(id)`                                    |
| `buyer_id`                 | UUID        | NULL, FK `members(id)` — NULL on account deletion              |
| `seller_id`                | UUID        | NULL, FK `members(id)` ON DELETE SET NULL — "Former Member"    |
| `buyer_email`              | TEXT        | NOT NULL — snapshot at purchase time                           |
| `amount_cents`             | INTEGER     | NOT NULL — total charged to buyer                              |
| `nessi_fee_cents`          | INTEGER     | NOT NULL — platform fee retained by Nessi                      |
| `shipping_cost_cents`      | INTEGER     | NOT NULL, DEFAULT `0`                                          |
| `shipping_address`         | JSONB       | Address snapshot at purchase time; NULL on a pickup order      |
| `fulfillment_method`       | TEXT        | `shipping` (default) or `pickup` — see Local pickup below      |
| `stripe_payment_intent_id` | TEXT        | NOT NULL — UNIQUE with `listing_id` (one payment, many orders) |
| `checkout_id`              | UUID        | NULL, FK `checkouts(id)` ON DELETE SET NULL                    |
| `quantity`                 | INTEGER     | NOT NULL, DEFAULT `1`, CHECK `>= 1` — units in this order      |
| `status`                   | TEXT        | NOT NULL, DEFAULT `'paid'` — see `OrderStatus`                 |
| `escrow_status`            | TEXT        | NOT NULL, DEFAULT `'held'` — see `EscrowStatus`                |
| `carrier`                  | TEXT        | NULL — set when seller marks shipped                           |
| `tracking_number`          | TEXT        | NULL — set when seller marks shipped                           |
| `shipped_at`               | TIMESTAMPTZ | NULL — timestamp when seller marks shipped                     |
| `delivered_at`             | TIMESTAMPTZ | NULL — timestamp when delivered (manual or auto-advanced)      |
| `buyer_accepted_at`        | TIMESTAMPTZ | NULL — timestamp when buyer explicitly accepts                 |
| `verification_deadline`    | TIMESTAMPTZ | NULL — 3 days after `delivered_at`, set by `deliveredUpdate()` |
| `released_at`              | TIMESTAMPTZ | NULL — timestamp when Stripe Transfer completes                |
| `release_claimed_at`       | TIMESTAMPTZ | NULL — escrow-release claim while a Transfer is in flight      |
| `sale_counted_at`          | TIMESTAMPTZ | NULL — set by trigger when the release is counted as a sale    |
| `created_at`               | TIMESTAMPTZ | NOT NULL, DEFAULT `now()`                                      |
| `updated_at`               | TIMESTAMPTZ | NOT NULL, DEFAULT `now()`                                      |

**Foreign keys:**

- `orders_buyer_id_fkey` — `buyer_id` → `members(id)` (nullable — buyer row may be deleted)
- `orders_seller_id_fkey` — `seller_id` → `members(id)`
- `orders_listing_id_fkey` — `listing_id` → `listings(id)`

**RLS Policies:**

- SELECT: the buyer (`buyer_id = auth.uid()`); for a member's sale (`shop_id IS NULL`) the seller
  (`seller_id = auth.uid()`); for a shop's sale only current staff whose role grants Orders
  (`orders_shop_staff_select`). Listing a shop item grants nothing.
- INSERT / UPDATE / DELETE: none for members — the grants are revoked (`20261203000800` §5). Every
  write is the service role in an API route, cron or webhook.
- The ordered listing: a buyer or seller can always SELECT the `listings` row (and its
  `listing_photos`) that their own order points to, whatever its status — archived or
  soft-deleted included (`20261201000700_order_parties_read_ordered_listing.sql`). Without it the
  `listing:listings(title, cover_photo_url)` embed came back null and an archived purchase showed
  as a bare "Item".

## Types

All types live in `src/features/orders/types/order.ts`.

### Base database types

```ts
type Order        // Database['public']['Tables']['orders']['Row']
type OrderInsert  // Database['public']['Tables']['orders']['Insert']
type OrderUpdate  // Database['public']['Tables']['orders']['Update']
```

### Status unions

```ts
type OrderStatus =
  | 'paid'
  | 'shipped'
  | 'delivered'
  | 'verification'
  | 'released'
  | 'disputed'
  | 'refunded';
type EscrowStatus = 'held' | 'released' | 'disputed' | 'refunded';
type Carrier = 'USPS' | 'UPS' | 'FedEx' | 'DHL' | 'Other';
```

### Enriched join type

```ts
type OrderWithListing = Order & {
  listing: { title: string; cover_photo_url: string | null };
  buyer: { first_name: string; last_name: string; avatar_url: string | null } | null;
  seller: {
    first_name: string;
    last_name: string;
    avatar_url: string | null;
    stripe_account_id: string | null;
  };
};
```

Used by all list and detail views. Buyer is nullable because the buyer's account may have been deleted after the order was placed. Seller always exists (seller cannot delete account while orders are active).

### Timeline types and constants

```ts
type TimelineStepDef = {
  key: OrderStatus;
  label: string;
  getDescription: (order: Order) => string | undefined;
};
```

`TIMELINE_STEPS: TimelineStepDef[]` — ordered array of the 5 main progress steps (`paid`, `shipped`, `delivered`, `verification`, `released`). Disputed and refunded states are not shown in the timeline stepper but are handled in status pills.

`STATUS_PILL_MAP: Record<OrderStatus, 'primary' | 'warning' | 'success' | 'error' | 'default'>` — maps each status to a pill color variant:

| Status         | Pill variant |
| -------------- | ------------ |
| `paid`         | `primary`    |
| `shipped`      | `warning`    |
| `delivered`    | `success`    |
| `verification` | `warning`    |
| `released`     | `success`    |
| `disputed`     | `error`      |
| `refunded`     | `default`    |

`STATUS_LABELS: Record<OrderStatus, string>` — human-readable display labels for each status.

## Services

### Server service — `services/order-server.ts`

Used in API route handlers and cron jobs. All functions use the server Supabase client (user JWT from cookies) except the auto-release/deliver functions which receive an admin client.

All queries use the shared `ORDER_WITH_LISTING_SELECT` fragment:

```sql
*, listing:listings(title, cover_photo_url),
buyer:members!orders_buyer_id_fkey(first_name, last_name, avatar_url),
seller:members!orders_seller_id_fkey(first_name, last_name, avatar_url, stripe_account_id)
```

| Function                                                                  | Description                                                                                                       |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `getOrdersByBuyerServer(): Promise<OrderWithListing[]>`                   | Returns all orders for the authenticated buyer, newest first                                                      |
| `getOrdersBySellerServer(status?: string): Promise<OrderWithListing[]>`   | Returns orders for the authenticated seller, optionally filtered by status                                        |
| `getOrderByIdServer(orderId: string): Promise<OrderWithListing \| null>`  | Returns a single order; returns null if the caller is neither buyer nor seller                                    |
| `transitionOrderServer(orderId, fromStatuses, updates)`                   | Compare-and-set update (status in `fromStatuses`, escrow `held`, unclaimed) used by ship and deliver; null → 409  |
| `getOrdersForAutoReleaseServer(adminClient): Promise<OrderWithListing[]>` | Returns held `delivered`/`verification` orders past `verification_deadline`, not accepted (`isReleasable`) — cron |
| `getOrdersForAutoDeliverServer(adminClient): Promise<OrderWithListing[]>` | Returns orders `isAutoDeliverable` (shipped 30+ days, or pickup still `paid` 30+ days) — used by cron             |
| `getOrdersWithStaleReleaseClaimServer(adminClient)`                       | Held orders whose release claim is older than an hour — resumed by the auto-release cron                          |

`getOrderByIdServer` enforces access control in the application layer: it fetches the order without a user filter, then checks `buyer_id === user.id || seller_id === user.id` and returns null on mismatch.

### Order creation — `services/create-orders-from-payment.ts`

`fulfillCheckoutPayment({ paymentIntent, store, gateway })` — the webhook's only path to orders (and
checkout start's, for a paid checkout whose webhook failed). It loads the checkout named by
`metadata.checkout_id`. **Permanent failures** — the checkout is gone, or `pi.amount` differs from
its total — refund the whole payment (key `refund:<pi>:full`) and close the checkout `refunded`;
**transient** ones throw, so the webhook answers 500 and Stripe retries. Then for each line: skip it
if an order for (payment intent, listing) exists; refund it (key `refund:<pi>:<listing>`) unless
`canStillSell` — the listing is `active` or `reserved`, not deleted, has the stock, and nobody
else holds it live (the buyer's own hold counts even if it lapsed; anyone's lapsed hold is none;
a listing the seller sold, archived or deleted while held is refunded); otherwise call
`store.createOrder`, which throws `ListingUnavailableError` when `create_checkout_order()` refuses
the sale under its row lock (the line is then refunded the same way). Finally marks the
checkout `completed` with any `refunded_lines`. `OrderFulfillmentStore` is injected; the Supabase
implementation is `services/order-fulfillment-store.ts`, whose `createOrder` calls the
`create_checkout_order()` SQL function: insert the order (`ON CONFLICT (stripe_payment_intent_id,
listing_id) DO NOTHING`), settle the listing (last units → `sold`, otherwise `quantity -= n` and
back to `active`), delete the buyer's hold and cart row — one transaction, nothing on a replay.

### Escrow release — `services/release-escrow.ts` (+ `release-escrow-store.ts`)

One payment funds several sellers' orders, so a second Transfer for an order is paid out of other
sellers' escrow. Every release — the buyer's accept and the auto-release cron — goes through
`releaseOrderEscrow`:

1. **Claim** — conditional UPDATE setting `release_claimed_at` where `escrow_status = 'held'`, no
   claim exists and the status is one the caller may release from (`buyerAcceptStatuses(method)` /
   `RELEASABLE_STATUSES`). Only the caller that got the row back continues; a loser gets
   `not_claimable` (accept answers 409). `escrow_status` stays `held` during the transfer.
2. **Transfer** — `executeStripeTransfer` with Stripe idempotency key `order-release:<order id>`
   and `metadata.order_id`.
3. **Complete** — the release update, conditional on still holding the claim; clears it.
   A failed transfer clears the claim (order back to plain `held`, accept answers 502) so release
   can be retried; the same key makes a retry return the same Transfer.
4. **Crash recovery** — a claim older than an hour (`RELEASE_CLAIM_STALE_MS`) is picked up by the
   cron (`getOrdersWithStaleReleaseClaimServer`), re-claimed compare-and-set, and retried with the
   same key. Stripe keeps idempotency keys at least 24 hours; the daily cron reaches a stale claim
   within that window except when a claim is orphaned just after a run (worst case ~25h) — a
   known gap; a more frequent cron (Vercel Pro) closes it.

`executeStripeTransfer({ orderId, stripePaymentIntentId, transferAmountCents, sellerStripeAccountId, idempotencyKey })` — never call it outside `releaseOrderEscrow`.

### Client service — `services/order.ts`

Thin wrappers around the `@/libs/fetch` helpers. Used exclusively from client components via Tanstack Query hooks.

| Function                                                                | Endpoint called                     |
| ----------------------------------------------------------------------- | ----------------------------------- |
| `getOrders(): Promise<OrderWithListing[]>`                              | `GET /api/orders`                   |
| `getOrder(id: string): Promise<OrderWithListing>`                       | `GET /api/orders/[id]`              |
| `getSellerOrders(status?: string): Promise<OrderWithListing[]>`         | `GET /api/orders/seller[?status=…]` |
| `shipOrder(id, { trackingNumber, carrier }): Promise<OrderWithListing>` | `POST /api/orders/[id]/ship`        |
| `acceptOrder(id: string): Promise<OrderWithListing>`                    | `POST /api/orders/[id]/accept`      |
| `confirmDelivery(id: string): Promise<OrderWithListing>`                | `POST /api/orders/[id]/deliver`     |
| `markPickedUp(id: string): Promise<OrderWithListing>`                   | `POST /api/orders/[id]/picked-up`   |

## Hooks

All hooks live in `src/features/orders/hooks/`. Import from the individual hook files — there is no barrel export.

### Query hooks

| Hook                               | Query key                      | Description                                        |
| ---------------------------------- | ------------------------------ | -------------------------------------------------- |
| `useOrders()`                      | `['orders']`                   | Buyer's full order history                         |
| `useOrder(orderId?: string)`       | `['orders', orderId]`          | Single order; disabled when `orderId` is undefined |
| `useSellerOrders(status?: string)` | `['orders', 'seller', status]` | Seller's orders, optionally filtered by status     |

### Mutation hooks

Both mutation hooks accept an options object `{ onSuccess?, onError? }` and invalidate the `['orders']` query tree on success.

| Hook                   | Mutation function                              | Description                                   |
| ---------------------- | ---------------------------------------------- | --------------------------------------------- |
| `useShipOrder()`       | `{ orderId, trackingNumber, carrier } => void` | Mark an order as shipped                      |
| `useAcceptOrder()`     | `(orderId: string) => void`                    | Buyer accepts delivery, triggers fund release |
| `useConfirmDelivery()` | `(orderId: string) => void`                    | Buyer marks it arrived; opens the 3-day check |
| `useMarkPickedUp()`    | `(orderId: string) => void`                    | Seller: buyer collected a pickup order        |

## Components

### `order-timeline/`

`src/features/orders/components/order-timeline/index.tsx`

A vertical progress stepper rendered as an accessible `<ol>`. Driven by generic `TimelineStep[]` data — it does not consume `TIMELINE_STEPS` or `Order` directly; callers map order data to `TimelineStep` objects before passing them in.

```ts
type TimelineStep = {
  label: string;
  description?: string;
  timestamp?: Date;
  icon?: ReactNode;
};

interface OrderTimelineProps {
  steps: TimelineStep[];
  currentStep: number; // index of the active step
  className?: string;
}
```

Each step is rendered in one of three states driven by comparing the step index to `currentStep`:

- `completed` (index < currentStep) — filled circle with `HiCheck` icon
- `active` (index === currentStep) — highlighted circle, current position
- `pending` (index > currentStep) — muted circle, not yet reached

Accessibility: `<ol aria-label="Order Progress">`, decorative connector lines and icons use `aria-hidden="true"`, timestamps rendered with `<time dateTime={…}>`.

To render the standard 5-step order progress, map `TIMELINE_STEPS` from `types/order.ts` to `TimelineStep[]`:

```ts
const steps: TimelineStep[] = TIMELINE_STEPS.map((step) => ({
  label: step.label,
  description: step.getDescription(order),
}));
const STATUS_ORDER: OrderStatus[] = ['paid', 'shipped', 'delivered', 'verification', 'released'];
const currentStep = STATUS_ORDER.indexOf(order.status as OrderStatus);
```

### `order-detail-panel/`

`src/features/orders/components/order-detail-panel/index.tsx`

A client component that renders full order details inside the SlidePanel (mobile) or inline column (desktop). Receives an `OrderWithListing` prop — no data fetching. Sections: header with status badge + close button, listing photo + seller name, price breakdown (`<dl>`), OrderTimeline stepper, tracking number with carrier URL link, shipping address (`<address>`), accept-delivery action with ConfirmationDialog.

```ts
interface OrderDetailPanelProps {
  order: OrderWithListing;
  onClose: () => void;
}
```

### `order-card-skeleton/`

`src/features/orders/components/order-card-skeleton/index.tsx`

Loading skeleton that mimics OrderCard dimensions. Renders `count` (default 4) placeholder cards built from the shared `Skeleton` primitive (`src/components/indicators/skeleton/`), which supplies the warm bone fill and the opacity breathe. Each card is `aria-hidden`, so the announcement comes from the caller: the orders page wraps it in a `role="status"` + `aria-live="polite"` region with an `.sr-only` "Loading your orders".

```ts
interface OrderCardSkeletonProps {
  count?: number;
}
```

## Pages

### `dashboard/orders/`

`src/app/(frontend)/dashboard/orders/page.tsx` — Server component wrapper with `<Suspense>` boundary.

`src/app/(frontend)/dashboard/orders/orders-page.tsx` — Client component with list+detail layout:

- Mobile: full-width order list; selecting an order opens SlidePanel (`src/components/layout/slide-panel/`) with OrderDetailPanel
- Desktop lg+: 60/40 CSS grid; left column is order list, right column is inline OrderDetailPanel
- URL state via `?orderId=` param (shareable deep links)
- Empty state: icon + "No orders yet" + Browse CTA
- Error state: message + retry button
- Loading state: OrderCardSkeleton with sr-only announcement

## API Routes

These routes are to be built in Phase 2. The service layer and hooks are wired to these endpoints already.

| Method | Path                              | Auth            | Description                                                                                     |
| ------ | --------------------------------- | --------------- | ----------------------------------------------------------------------------------------------- |
| GET    | `/api/orders`                     | buyer           | Returns authenticated buyer's full order history as `OrderWithListing[]`                        |
| GET    | `/api/orders/[id]`                | buyer or seller | Returns a single order; 403 if caller is neither buyer nor seller                               |
| GET    | `/api/orders/seller`              | seller          | Returns authenticated seller's orders; accepts `?status=` query param                           |
| POST   | `/api/orders/[id]/ship`           | seller only     | Marks order shipped; body: `{ trackingNumber: string; carrier: string }`                        |
| POST   | `/api/orders/[id]/accept`         | buyer only      | Buyer accepts (from `shipped`, `delivered` or `verification`); Stripe Transfer releases escrow  |
| POST   | `/api/orders/[id]/deliver`        | buyer only      | `shipped` → `delivered`, `verification_deadline` = now + 3 days                                 |
| POST   | `/api/orders/[id]/picked-up`      | seller only     | Paid pickup order → `delivered` (conditional on `paid`), 3-day window, buyer emailed            |
| POST   | `/api/orders/[id]/report-problem` | buyer only      | Report a problem: `open_order_dispute()` freezes the order and records it — see Problem reports |

Route handlers must use `getOrderByIdServer` to load the order and verify caller ownership before mutating. The `stripe_payment_intent_id` field must never be returned to the client — omit it from API responses.

## Order Lifecycle

Rules: `utils/lifecycle.ts` (`deliveredUpdate`, `canBuyerConfirmDelivery`, `buyerAcceptStatuses`, `canBuyerAccept`, `acceptUpdate`, `canSellerMarkPickedUp`, `isAutoDeliverable`, `isReleasable`; `VERIFICATION_WINDOW_DAYS = 3`, `AUTO_DELIVER_AFTER_DAYS = 30`).

```
[paid] ── seller ships ──► [shipped] ── buyer: "it arrived" ──────────► [delivered]  (3-day window)
                               │      └─ 30 days, no word (cron) ──────►     │
                               │                                             ├─ buyer accepts ─────┐
                               └──────────── buyer accepts ──────────────────┼─────────────────────┤
                                                                             └─ window ends (cron) ┤
                                                                                                   ▼
                                                                         fund release (Stripe) [released]
Dispute: charge.dispute.created, or the buyer's "Report a Problem" (shipped → end of the 3-day window)
         → [disputed] → manual review → [refunded] or [released]
```

`delivered` **is** the check window. `verification` remains in the status union and is still releasable, but nothing writes it. (Until 2026-12-02 the auto-release cron looked only for `verification`, so nothing was ever auto-released, and accepting required `delivered`, which only the 30-day cron set.)

Status transitions are one-way and enforced in API route handlers — no client can move an order backwards or skip steps. Ship, deliver and picked-up are compare-and-set (`transitionOrderServer`: status still the one checked, escrow `held`, no release claim), so a report or dispute landing between the check and the write keeps the order frozen (409). A pickup order is never shipped (400).

## Escrow Flow

1. **Capture** — Stripe `payment_intent.succeeded` fires; the webhook creates one `orders` row per listing in the checkout (several sellers can share one payment) with `status='paid'`, `escrow_status='held'`, each with its own amount, fee, shipping and the shared `stripe_payment_intent_id`.
2. **Hold** — Funds sit in the Nessi Stripe account. No money moves.
3. **Ship** — Seller calls `POST /api/orders/[id]/ship`. `status` → `'shipped'`; `shipped_at`, carrier and tracking set; "shipped" email to the buyer.
4. **Deliver** — The buyer calls `POST /api/orders/[id]/deliver` ("It arrived — I'm still checking it"), or the auto-deliver cron assumes delivery 30 days after shipping (and emails the buyer). Either way `deliveredUpdate()` sets `delivered`, `delivered_at` and `verification_deadline` = +3 days. The cron only touches rows still `shipped`.
5. **Accept** — `POST /api/orders/[id]/accept` from `shipped`, `delivered` or `verification`: `releaseOrderEscrow` (claim → Transfer of `amount_cents - nessi_fee_cents` with key `order-release:<id>` → `acceptUpdate()`: `released`, `escrow_status = 'released'`, `buyer_accepted_at`, `released_at`, and `delivered_at` if it was never set).
6. **Auto-release** — Daily cron releases held, unclaimed `delivered`/`verification` orders whose `verification_deadline` has passed and that the buyer has not accepted, through the same claim; it also resumes stale claims. Disputed orders are never touched.
7. **Dispute** — `charge.dispute.created` freezes (`disputed`/`disputed`) only orders still held and not mid-release. A dispute on an order already released is logged, not written — see Dispute Webhook.

### Shop sales (`20261203000800` §6)

The shop is the seller of record for a shop listing. `orders.shop_id` (from the listing at sale
time) names it; `orders.seller_id` records the member who listed it and grants them nothing.

- **Payout:** `toReleasable` (`release-escrow-store.ts`) takes the destination from the claimed
  row — `shops.stripe_account_id` for a shop's sale, `members.stripe_account_id` otherwise.
  `releaseOrderEscrow` never uses a caller's read of the account.
- **Access:** `canActAsOrderSeller` (`src/libs/shop-permissions.ts`): a shop's order only by
  current staff with Orders; RLS agrees. A Contributor who leaves loses the order and its address.
- **Sales and earnings:** shop context (Orders permission) lists and totals the shop's orders;
  member context excludes every shop order (`getOrdersBySellerServer`, `getSellerEarningsServer`,
  `GET /api/stripe/earnings` reads `X-Nessi-Context`).
- **Who is told:** `orderSellerRecipients(order)` (`services/order-recipients-server.ts`) — the
  shop's Orders staff (Owner always), else the member. Used for `item_sold`, problem reports,
  delivered, released (`notifyOrderReleased({ sellerIds })`) and the card-dispute emails.
- **Account deletion:** a lister's deletion leaves shop listings on sale with the shop
  (`handle_member_deletion()` takes down only their own and their owned shops' listings; their
  shop-listing photos are kept). A shop sale never blocks the lister's deletion.
- **Sales count:** `count_released_sale()` credits `orders.shop_id`.

**Seller without a connected Stripe account** (`members.stripe_account_id` null, or
`shops.stripe_account_id` for a shop's sale): the release claims, finds no destination and
unclaims, so accept answers 500 "Seller Stripe account not configured" and leaves the order as it was; auto-release logs and skips it, retrying daily. Funds stay held on the platform until the seller connects.

**Under local test payments** (`NESSI_TEST_PAYMENTS=1`, see `src/features/checkout/CLAUDE.md`) the transfer is recorded as a `test_tr_` row in `public.test_payments` instead of sent, and a seller without a connected account does not block release (destination `test_acct_not_connected`).

`amount_cents` is the total charged for the order, shipping included — show the item price as `amount_cents - shipping_cost_cents`, never add shipping on top.

The `stripe_payment_intent_id` is the key used for Stripe Transfers — it links the held funds to the payout. This field is never returned in client API responses.

## A block during an order (2026-12-03)

A block either way between buyer and seller (for a shop sale, the shop's owner) ends trade, but
never strands an order already in flight. While the order is `paid`, `shipped`, `delivered`,
`verification` or `disputed`:

- both can still read and send text and photos in **that order's conversation** (the direct thread
  between the buyer and the seller of record) and nowhere else — no new offers, threads or follows.
  The thread reads "Messages here are limited to this order." on both sides;
- the order panel and its item summary stay fully usable (they render from the order row and its
  listing row, which a block does not hide); for the buyer, `listing_reachable: false` drops the
  links to the listing, profile and shop pages that are not-found for them;
- problem reports and every buyer/seller action work as normal.

Once the order is `released` or `refunded`, the conversation locks like any other. A block made
while the buyer is paying refuses the line at order creation (`isTradeBlocked`), refunded like an
unavailable line. Full rule and tests: `src/features/blocks/CLAUDE.md`.

## Problem reports (buyer disputes)

The buyer's "Report a Problem" on the order panel (`report-problem-modal/`) is the in-app form of
the 3-day promise on `/buying`, `/help` and the buyer-protection block.

- **When:** `canBuyerReportProblem(order)` — escrow `held`, status in `problemReportStatuses(method)`
  (once the buyer could have the item: `shipped`/`delivered`/`verification` for shipping, only
  `delivered`/`verification` for pickup — never while a pickup is still being arranged), and the
  check window open (`shipped` has none yet). Never after release. The buyer can still confirm a
  pickup they collected from `paid` (`canBuyerConfirmDelivery`), which opens the window.
- **What:** a reason from `PROBLEM_REASONS` (not as described, damaged, wrong item, never arrived,
  something else) and a 10–2000 character description. **No photos**: the only image upload is
  scoped to message threads (`threads/{thread_id}/{msg_id}`), so the form asks the buyer to keep
  them and the team asks by email.
- **How:** `POST /api/orders/[id]/report-problem` calls `open_order_dispute()` as the buyer
  (`20261203000100`). In one transaction it runs the escrow claim's mirror image — UPDATE to
  `disputed`/`disputed` WHERE caller is the buyer, `escrow_status = 'held'`,
  `release_claimed_at IS NULL`, and the reason's own rule derived from the row (stage, wait, window;
  the caller passes only id, reason and description, `20261203000800`) — and inserts the
  `order_disputes` row. A release that claimed first wins (the report answers 409); a release
  after it finds nothing `held` to claim.
- **`order_disputes`:** `order_id`, `opened_by` (SET NULL), `reason`, `description`, `status`
  (`open` / `resolved`), `resolution`, `resolved_at`. RLS: the buyer, the seller of a member's
  sale, or the Orders staff of a shop's sale can read;
  no INSERT/UPDATE/DELETE policy, so a row exists only alongside a frozen order. One open dispute
  per order (partial unique index). Embedded as `disputes` in `ORDER_WITH_LISTING_SELECT`.
- **Who hears:** the seller gets an `order_problem_reported` notification (link `/dashboard/sales?orderId=<id>`)
  and the `order-disputed` email; the buyer gets the same email; the report itself is emailed to
  `support@nessifishingsupply.com` (`problem-reported.ts`).
- **What both see:** `OrderReviewNotice` ("Under Review", the reason and description, what
  happens next) on the buyer's panel and under the row on Sales' "Under Review" tab.
- **Resolution is manual.** There is no admin UI. The team refunds in Stripe or releases by hand,
  then sets the order (`refunded`, or `released` with `escrow_status = 'released'`) and the
  dispute (`status = 'resolved'`, `resolution`, `resolved_at`) in SQL. The copy promises only
  "We review it and email you."

### "Seller hasn't shipped" (2026-12-02)

A paid order whose seller never ships used to be a dead end (item reasons open only from
shipment; auto-deliver counts from shipment). `not_shipped` is a reason in `PROBLEM_REASONS`,
open once `canBuyerReportNotShipped`: still `paid`, escrow held, and
`NOT_SHIPPED_REPORT_AFTER_DAYS` (5 for a shipped order, 7 for pickup) after payment
(`notShippedReportOpensAt`). The form offers `availableProblemReasons(order)` only; the route
checks the reason against it. `open_order_dispute(order, reason, description)` enforces every rule
itself from the order row (`20261203000800_review_security_fixes.sql` §1): a buyer calling the RPC
directly cannot pick the statuses it freezes. The order page states the date from day one
("If it hasn't shipped by Dec 13, you can report it here.").

## The buyer's view (`utils/buyer-order-status.ts`)

Every word the buyer reads about an order's state comes from `describeBuyerOrder` (status,
method, deadlines → pill label + tone, headline, one next-step sentence, primary/secondary
actions, which report the link opens, the line beside it). The orders list row (`OrderCard`) and
the page (`OrderDetailPanel`) both use it. `buyerOrderTimeline` gives sentence-case steps with one
date each ("Paid, Shipped, Arrived, Complete"; pickup "Paid, Collected, Complete"; a report ends
on "Under Review", a refund on "Refunded"), all done on a finished order. `orderSellerDisplay`
names the shop (linked to `/shop/<slug>`) when the listing has one, else the member. The embed
carries `listing.location_city/state` (the published pickup area, never a street) and
`listing.shop(shop_name, slug)`, `seller.slug`. `STATUS_LABELS`/`TIMELINE_STEPS`/
`getTimelineSteps` remain for the seller's Sales page only.

## The seller's view (`utils/seller-order-status.ts`, 2026-12-02)

The seller side mirrors the buyer's. `describeSellerOrder(order, { payoutsReady })` gives the pill
label + tone ("To Ship", "Arrange Pickup", "Shipped", "Arrived", "Complete", "Under Review",
"Refunded"), headline, next step and actions (`ship`, `mark_picked_up`, `message_buyer`).
`describeSellerMoney` is the one money line: "Held by Nessi until you ship…", "Held until the buyer
confirms, or Dec 5" (shipped: `shipped_at` + 30 + 3 days), "Releasing" (claim in flight, or check
window over), "Paid out on Nov 28" **only when payouts are ready**, otherwise "Waiting: set up
payouts", "Under review", "Refunded". `summarizeSellerEarnings` totals what the seller receives
(`amount_cents − nessi_fee_cents`) per bucket with the orders behind it. `SALES_TABS`,
`salesTabFor`, `firstSalesTabWithOrders` drive Sales' tabs (it opens on the first tab with orders,
or the tab holding `?orderId=`).

- **Sales** (`dashboard/sales/sales-page.tsx`, prefetched by its server `page.tsx`) is list + `SellerOrderPanel` like the buyer's orders page:
  `?orderId=` opens the sale (SlidePanel below `lg`, a column at `lg`). The panel shows the item,
  buyer, full ship-to address (recipient and phone when the snapshot has them) with "Copy Address",
  or the pickup arrangement, the money breakdown (item, shipping, Nessi fee, you receive) with the
  money line, progress and the actions. "Message buyer" / "Arrange Pickup" open (or reuse) a
  `direct` thread between the person handling the sale and the buyer.
- **Ship dialog** repeats the address and checks the tracking number loosely
  (`utils/tracking-number.ts`: letters/digits, per-carrier length, a named carrier's number carries
  digits) with a per-carrier hint; `POST /api/orders/[id]/ship` applies the same check (400).
- **Seller notifications** link to the sale: `notificationLinks.sellerOrder(id)`
  (`/dashboard/sales?orderId=…`).
- **Payouts** reads `GET /api/stripe/earnings` (`services/seller-earnings-server.ts`): held,
  releasing, under review and released totals and their orders, computed from orders, so it works
  with no Stripe keys. `mode`: `live` (Stripe configured and seller connected; the page adds the
  real balance and transfer history), `test` (`NESSI_TEST_PAYMENTS`; lists the recorded `test_tr_`
  transfers), `not_connected` (a designed "Payouts aren't connected yet" notice). `/api/stripe/balance`
  and `/api/stripe/payouts` answer from the same ledger instead of calling Stripe when it is not
  configured or test payments are on.

## Sales count (`total_transactions`)

`members.total_transactions` and `shops.total_transactions` ("210 sales") are written only by the
`on_order_released_count_sale` trigger (BEFORE INSERT OR UPDATE OF status on `orders`): on the
transition to `released` it adds one to the shop when the listing has a `shop_id`, otherwise to the
seller member, and stamps `orders.sale_counted_at`, so an order counts once even if it re-enters
`released`. Every release path is covered without touching the release code. The member and shop
guard triggers revert any other write to the column (`nessi.sales_count` lets the counter
through). Refunds after release do not decrement it.

## Email Notifications

Three transactional emails are triggered by order events. All templates follow the shared layout in `src/features/email/`.

| Trigger                  | Template file (to be created) | Recipients | Key data                                    |
| ------------------------ | ----------------------------- | ---------- | ------------------------------------------- |
| Order marked shipped     | `order-shipped.tsx`           | Buyer      | Tracking number, carrier, listing title     |
| Order marked delivered   | `order-delivered.tsx`         | Buyer      | Verification deadline, listing title        |
| Funds released to seller | `order-released.tsx`          | Seller     | Amount released, listing title              |
| Dispute filed            | `order-disputed.ts`           | Both       | Listing title, order link, role-varied copy |

Emails are fire-and-forget — API route handlers send them after updating the order row, but do not await them or fail the request if the email call throws.

## Payout Types

Types for seller payout dashboard data live in `src/features/orders/types/payout.ts`.

| Type                    | Description                                                                       |
| ----------------------- | --------------------------------------------------------------------------------- |
| `SellerBalance`         | `{ available: number; pending: number }` — Stripe balance in cents                |
| `TransferItem`          | Single transfer: id, amount (gross), nessiFeeCents, netAmount, createdAt, orderId |
| `PayoutHistoryResponse` | `{ transfers: TransferItem[]; hasMore: boolean; nextCursor: string \| null }`     |

## Payout Services

Client service in `src/features/orders/services/payout.ts` — thin wrappers around `@/libs/fetch`.

| Function                    | Endpoint called           |
| --------------------------- | ------------------------- |
| `getSellerBalance()`        | `GET /api/stripe/balance` |
| `getPayoutHistory(params?)` | `GET /api/stripe/payouts` |

## Payout Hooks

| Hook                         | Query Key               | Description                                  |
| ---------------------------- | ----------------------- | -------------------------------------------- |
| `useSellerBalance(enabled?)` | `['stripe', 'balance']` | Seller's Stripe Connect balance, 5-min stale |
| `usePayoutHistory(enabled?)` | `['stripe', 'payouts']` | Paginated transfer history, 5-min stale      |

## Payout Components

| Component          | Location                        | Description                                            |
| ------------------ | ------------------------------- | ------------------------------------------------------ |
| `PendingBalance`   | `components/pending-balance/`   | Card showing sum of held escrow orders                 |
| `AvailableBalance` | `components/available-balance/` | Card showing Stripe available + processing balances    |
| `PayoutHistory`    | `components/payout-history/`    | Table with date, order link, amount, fee, net received |

## Dispute Webhook

The `charge.dispute.created` Stripe webhook handler (`src/features/webhooks/handlers/stripe/charge-dispute-created.ts`) handles disputes:

1. Extracts `payment_intent` from the dispute object
2. Finds **every** order paid by that `stripe_payment_intent_id` (a dispute is on the whole charge)
3. Updates each order whose escrow is still `held` and unclaimed to `status = 'disputed'`, `escrow_status = 'disputed'` (conditional update). Orders already released, refunded, disputed or mid-release keep their state; the dispute is logged with order, dispute and payment ids. **Product decision pending:** what to do when a dispute lands on money already paid to a seller (reverse the Transfer? debit the seller's balance? support queue?) — today it is only a log line.
4. Sends notification emails to both buyer and seller (fire-and-forget)
5. Buyer email uses `order.buyer_email`; seller email fetched via `admin.auth.admin.getUserById`

## Cron Jobs

Two cron jobs run on a scheduled basis (registered in `vercel.json`):

| Job          | Schedule | Endpoint                       | What it does                                                                                                           |
| ------------ | -------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Auto-deliver | Daily    | `GET /api/cron/orders-deliver` | `isAutoDeliverable`: `shipped` 30+ days, or a pickup order still `paid` 30+ days → `delivered` (conditional on status) |
| Auto-release | Daily    | `GET /api/cron/orders-release` | Releases held, unclaimed `delivered`/`verification` orders past `verification_deadline`; resumes stale claims          |

Both cron endpoints are protected by `CRON_SECRET` header validation (same pattern as `/api/cron/watchlist/price-drop`). Both use the admin client via `getOrdersForAutoDeliverServer` / `getOrdersForAutoReleaseServer`.

## Key Patterns

**Webhook-created orders** — No client-facing route creates an order. The Stripe `payment_intent.succeeded` webhook handler in `src/features/webhooks/` is the sole insertion point. This ensures the order row is only written after Stripe confirms funds were captured.

**`stripe_payment_intent_id` is server-only** — This field links the escrow to the Stripe Transfer. It must never be returned in API responses. Strip it before serializing `OrderWithListing` to the client. The `OrderWithListing` type includes it (derived from the DB row) but API routes should omit it from JSON responses.

**RLS is the last line of defense** — API routes verify ownership in application code (`getOrderByIdServer` checks `buyer_id` / `seller_id`) before calling update functions. RLS policies provide backup enforcement at the database layer.

**Fire-and-forget emails** — Email dispatch happens after the order update succeeds. Route handlers do not `await` email calls and do not return errors to the client if email fails. This keeps the order mutation fast and decoupled from email deliverability.

**No one deletes an account with an order in flight** — `DELETE /api/auth/delete-account` refuses while the member is buyer or seller on an order in `paid`, `shipped`, `delivered`, `verification` or `disputed` (see `src/features/auth/CLAUDE.md`). A finished order survives either party's deletion with that side null; `orderSellerDisplay` and the Sales row name the missing party "Former Member". The TS types still say `seller_id: string` (see the launch checklist).

**Buyer `null` on deletion** — `buyer_id` is nullable (`ON DELETE SET NULL`). Order history is preserved for the seller even after the buyer deletes their account. `buyer_email` is a snapshot at purchase time and is always present.

## Local pickup (audit M4)

A `fulfillment_method = 'pickup'` order never ships and has no address. The buyer's order panel
replaces tracking and the address with "arrange pickup with the seller by message" (a Message
the seller button) and shows no Shipped step in the timeline ("Picked Up" instead of Delivered).
`canBuyerConfirmDelivery(status, method)` / `canBuyerAccept(status, method)` allow a pickup order
from `paid`, so the buyer confirms receipt with the same "it arrived" / accept actions. The
seller's sales page shows "Arrange Pickup" (to messages) and **"Mark as Picked Up"** (confirm
dialog → `POST /api/orders/[id]/picked-up`, `canSellerMarkPickedUp`) instead of Ship. Marking it
applies `deliveredUpdate()`: the buyer gets the 3-day window and the "delivered" email, then
auto-release pays the seller. If neither party acts, the auto-deliver cron treats a pickup order
still `paid` 30 days after payment as collected (`isAutoDeliverable`), so it is never held
forever.

## Order page actions (2026-12-03)

- **One primary per stage.** `utils/order-actions.ts` (`orderActionButtons`) turns a view's
  `primary` / `secondary` into buttons: exactly one filled DS Primary when the member has a move,
  every other action the DS Ghost (`EMPHASIS_VARIANT`). Both the buyer's `OrderDetailPanel` and the
  `SellerOrderPanel` use it; `__tests__/order-actions.test.ts` checks every status × method, both
  sides.
- **A deleted counterpart is never messaged.** `BuyerOrderInput.sellerGone` (no seller and no
  shop) and a null `buyerName` drop `message_*` actions and "by message" from the next step.
- **Pickup block on the seller's page** reads `sellerPickupNote`: an instruction while the handover
  is to come, "Collected in person on …" after it.
- **Message seller / buyer** posts `{ orderId }` to `/api/messaging/threads`; the server
  (`messaging/utils/order-thread.ts`) picks the shop's conversation for a shop sale (through its
  owner, shop context) and the member's for a member sale, never the member who listed a shop item.

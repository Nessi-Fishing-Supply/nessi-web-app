# Webhooks Feature

## Overview

Webhook ingestion and event routing — receives incoming webhook events from external services (Stripe), verifies signatures, deduplicates events, routes to domain-specific handlers, and tracks event lifecycle in the database.

## Database Schema

### `webhook_events` table

| Column        | Type        | Default           | Notes                                       |
| ------------- | ----------- | ----------------- | ------------------------------------------- |
| id            | UUID        | gen_random_uuid() | PK                                          |
| event_id      | TEXT        |                   | NOT NULL, unique ID from the source service |
| event_type    | TEXT        |                   | NOT NULL, e.g. `checkout.session.completed` |
| source        | TEXT        |                   | NOT NULL, e.g. `stripe`                     |
| status        | TEXT        | `received`        | One of: `received`, `processed`, `failed`   |
| payload       | JSONB       |                   | Full event payload from the source          |
| error_message | TEXT        |                   | Nullable, populated on handler failure      |
| processed_at  | TIMESTAMPTZ |                   | Nullable, set when status → `processed`     |
| created_at    | TIMESTAMPTZ | NOW()             |                                             |

**RLS:** Admin client only — webhook events are system-level, not user-scoped.

## Architecture

### Event Lifecycle

```
Stripe POST → signature verification → deduplication check → insert (status: received)
  → handler dispatch → markProcessed (status: processed)
                      → markFailed (status: failed, error_message set)
```

### Key Patterns

- **A failed handler answers 500, so Stripe retries.** (Until 2026-12-02 it answered 200 and the
  event was lost: a buyer could be charged with no orders, forever.) Handlers must therefore be
  idempotent, and must settle _permanent_ failures themselves rather than throw — e.g.
  `fulfillCheckoutPayment` refunds an amount mismatch in full and closes the checkout `refunded`.
  Anything a handler throws is treated as transient.
- **Claiming** — `claimWebhookEvent` inserts the row as `received`; if the event is already
  recorded it takes it back only when it `failed` (a Stripe retry) or has sat in `received` for
  over 10 minutes (a crashed delivery). Otherwise (processed, or in progress) the route answers 200
  without running the handler. `isEventAlreadyProcessed` short-circuits processed/received first.
- **Admin client only** — all database operations use `createAdminClient()` since webhook events are system-level and not tied to a user session.

### Handler Registry

The handler registry at `src/features/webhooks/handlers/stripe/registry.ts` maps Stripe event type strings to async handler functions. To add a new handler:

1. Create a handler file in `src/features/webhooks/handlers/stripe/` (e.g., `checkout-session.ts`)
2. Export an async function matching the `StripeEventHandler` signature: `(event: Stripe.Event) => Promise<void>`
3. Import and register it in `registry.ts` by adding it to the `registry` map:

   ```ts
   import { handleCheckoutSessionCompleted } from './checkout-session';

   const registry: HandlerRegistry = {
     'checkout.session.completed': handleCheckoutSessionCompleted,
   };
   ```

## Directory Structure

```
src/features/webhooks/
├── CLAUDE.md
├── index.ts                           # Barrel export (types)
├── types/
│   └── handler.ts                     # StripeEventHandler, HandlerRegistry
├── services/
│   └── event-logger.ts                # insertWebhookEvent, claimWebhookEvent, markEventProcessed, markEventFailed, isEventAlreadyProcessed
└── handlers/
    └── stripe/
        └── registry.ts                # handleStripeEvent + event type → handler map
```

## API Route

`POST /api/webhooks/stripe` — receives Stripe webhook events. No auth required (signature-verified by Stripe signing secret).

## Environment Variables

| Variable                | Scope       | Description                                       |
| ----------------------- | ----------- | ------------------------------------------------- |
| `STRIPE_WEBHOOK_SECRET` | Server only | Stripe webhook signing secret (`whsec_*`)         |
| `STRIPE_SECRET_KEY`     | Server only | Used by `getStripe()` to initialize Stripe client |

## Related Features

- **Stripe** (`src/libs/stripe/`) — Stripe client singleton
- **Checkout** (`src/features/checkout/`) — creates the PaymentIntents. `payment_intent.succeeded` hands checkout payments (metadata `checkout_id`) to `fulfillCheckoutPayment` in `src/features/orders/services/create-orders-from-payment.ts`; the old single-listing metadata shape still works through the same idempotent SQL function. Transient errors are thrown (event `failed`, 500, Stripe retries); permanent ones are refunded inside the handler.
- **Disputes** — `charge.dispute.created` freezes only orders whose money is still held and not mid-release (conditional update). A dispute on an order already released, refunded or being released is logged (`console.error` with order, dispute and payment ids) and its escrow state left alone: there is no disputes table yet, and reversing a seller Transfer is a manual step.
- The route answers `503 { code: 'payments_not_configured' }` when `STRIPE_SECRET_KEY` or `STRIPE_WEBHOOK_SECRET` is missing, instead of throwing.

Local testing: `stripe listen --forward-to localhost:3001/api/webhooks/stripe` prints a `whsec_…` to put in `STRIPE_WEBHOOK_SECRET`.

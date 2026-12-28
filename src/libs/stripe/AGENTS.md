# Stripe Module

Thin wrapper around the Stripe Node.js SDK. Lives in `src/libs/stripe/` — shared infrastructure, not a feature domain.

## Module Boundary

`src/libs/stripe/` must **not** import from `src/features/`. It is server-only and consumed by API routes in `src/app/api/`. Never import this module from client components or any file without a server context.

## API

### `getStripe(): Stripe`

Lazy-initialized Stripe instance. The client is created on first call and reused for all subsequent calls (module-level singleton). Safe to call at request time — does not run at Next.js build time.

No abstraction is provided over the Stripe SDK. Callers use the returned `Stripe` instance directly via the official SDK API. Throws when `STRIPE_SECRET_KEY` is unset — check `isStripeConfigured()` first where a missing key is an expected state.

### `payments.ts` — the payments seam

`PaymentGateway` (`createPaymentIntent`, `retrievePaymentIntent`, `cancelPaymentIntent`, `refund`) is how checkout and the order webhook reach Stripe, so tests pass a fake. `getPaymentGateway()` returns the real one or `null` when keys are absent (the "payments are not configured" state). PaymentIntents are card-only, charged to the platform and held; sellers are paid later by Transfer.

### Test payments — `test-mode.ts`, `test-payments.ts`, `test-payments-store.ts`

`NESSI_TEST_PAYMENTS=1` (server only) makes `getPaymentGateway()` return a local provider that
keeps PaymentIntents, refunds and transfers in `public.test_payments` with `test_` ids, and makes
seller transfers (`stripeSellerTransfer`) record instead of send. `isTestPaymentsEnabled()` refuses
it on `VERCEL_ENV=production` or beside any Stripe key that is not a test key (`sk_live_`, `rk_live_`, anything but `sk_test_`/`rk_test_`), logging once. Full behavior:
`src/features/checkout/AGENTS.md`.

## Environment Variables

| Variable                             | Scope       | Description                                                                                                                             |
| ------------------------------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `STRIPE_SECRET_KEY`                  | Server only | Stripe secret key (`sk_test_*` in dev, `sk_live_*` in prod)                                                                             |
| `STRIPE_WEBHOOK_SECRET`              | Server only | Stripe webhook signing secret (`whsec_*`) — used in webhook handler (`src/app/api/webhooks/stripe/route.ts`) to verify event signatures |
| `NESSI_TEST_PAYMENTS`                | Server only | `1` = local test payments, no Stripe calls (refused on Vercel production / live key). Never `NEXT_PUBLIC_`                              |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Browser     | `pk_test_*` / `pk_live_*` — loads the Payment Element at `/checkout` (`src/features/checkout/components/pay-step/`)                     |

`STRIPE_SECRET_KEY` is required at runtime. `STRIPE_WEBHOOK_SECRET` is required in the webhook handler (`src/app/api/webhooks/stripe/route.ts`).

## Usage

```ts
import { getStripe } from '@/libs/stripe/client';

const stripe = getStripe();
const account = await stripe.accounts.create({ type: 'express' });
```

## Notes

- This is a thin wrapper. There is no abstraction layer over the Stripe SDK — call `stripe.*` methods directly.
- The lazy singleton pattern avoids instantiating the client during Next.js build-time static analysis, which would throw if `STRIPE_SECRET_KEY` is absent in the build environment.

# Checkout Feature

Everything between the cart and the Stripe `payment_intent.succeeded` webhook: a signed-in member
picks a shipping address, reviews the order grouped by seller, pays by card through the Stripe
Payment Element, and lands on a confirmation that waits for the webhook-created orders.

Route: `/checkout` (`?step=address|review|pay`) and `/checkout/complete?checkout=<id>`. Both are
guarded in `src/proxy.ts` (guest → `/?login=true&returnTo=/checkout`) and registered in
`SHELL_ROUTES` as a minimal flow (logo only, no pill; the flow owns a bottom action bar).

## The rules

- **Signed in, member context only.** No guest checkout. A shop context is sent home (as on
  `/cart`), and the API refuses an `X-Nessi-Context: shop:*` request.
- **The server is the only authority on money.** The browser sends an address id (or none, for an
  all-pickup cart); each line's ship-or-collect choice is read from its cart row. Lines and totals
  are computed in `services/totals.ts` from the listing rows read at the moment checkout starts,
  stored on the `checkouts` row, and the PaymentIntent is created for exactly that stored total.
- **Totals** (`computeLineShippingCents`, `buildCheckoutLine`) agree with the cart's estimate
  (`src/features/cart/utils/cart-totals.ts`): items are `price × quantity`; shipping is charged
  **once per line**; seller-paid is free; `buyer` and `split` charge the listed rate; a pickup
  line is $0. Nessi's fee
  is `calculateFee(line subtotal)` (6%, $0.99 floor under $15) and comes out of the seller's
  payout — it is never added to the buyer's total.
- **Rejections** (`services/validate-items.ts`) are reported all at once, per item, with copy in
  `utils/problem-copy.ts`: `sold`, `unavailable` (deleted/archived/draft/gone), `own_listing`,
  `reserved` (another shopper's hold), `insufficient_quantity` (with `available`),
  `no_delivery` (the listing offers neither shipping nor pickup), `shipping_unquoted` (a line
  being _shipped_ where the buyer pays but the seller set no rate — charging $0 would make the
  seller pay; collecting the same listing is fine).
- **Another shopper's hold leaves a line out; it does not reject.** A line whose listing someone
  else holds (validation's `reserved`, or a reservation race lost as `already_reserved`) is left
  out of the checkout and stays in the cart; the rest is checked out, and the start response
  names them in `heldBack`. Only when every line is held does start reject (`items_unavailable`
  with the `reserved` problems). Every other rejection is unchanged. The cart and the checkout
  page count only the lines that will be bought and say how many stay behind.
- **Holds.** Starting checkout reserves every line through `src/features/reservations`
  (10 minutes). Starting payment gives each hold its one 10-minute extension. A hold that lapses
  expires the checkout (on the next read or payment attempt) unless its payment is already in
  flight. "Back to Cart" abandons: the PaymentIntent is canceled and the holds released. Starting a
  new checkout cancels the previous open one, unless its payment is in flight (409). A previous
  checkout whose payment **succeeded** but whose orders never arrived (the webhook failed) is
  fulfilled inline by `deps.fulfillPayment` — the webhook's own idempotent work — so it ends
  `completed` or `refunded` instead of blocking every new checkout; only a transient failure there
  still answers 409. Starting a checkout first sweeps lapsed holds (`holds.sweepExpired`), and
  `try_reserve_listing()` treats a lapsed hold as none, so an abandoned tab never keeps a listing
  off sale.
- **Before the card form**, `startPayment` re-reads every held listing: a hold stops other buyers,
  not the seller. A line that sold, vanished or lost stock cancels the checkout with
  `items_unavailable` and the problems named.
- **Fulfillment method (local pickup, audit M4).** Each line is `shipping` or `pickup`, resolved
  by `resolveFulfillment` (`src/features/listings/utils/fulfillment.ts`) from the listing's offer
  and the buyer's choice on the cart row (`cart_items.fulfillment_method`, set in the cart where a
  listing offers both). `CheckoutLine` carries `fulfillmentMethod` and, for pickup, a
  `pickupLocation` ("City, ST"). The checkout row's `fulfillment_method` is `shipping`, `pickup`
  or `mixed`. An address is required only when a line ships (`address_required`, checked before
  anything is held); an all-pickup checkout stores `shipping_address = NULL`, and the page skips
  the Address step (auto-starts and opens on Review; the Stepper marks Address skipped). The
  webhook writes `orders.fulfillment_method` and no address on a pickup order.

- **Address step totals** are `cartEstimate(buyableCart)` (the cart's own arithmetic), so step 1
  shows the shipping and total the cart showed; the server's numbers take over from Review.
  `HoldNotice` explains the timer once (`holdExplanation(step)`): reaching Pay gives each hold its
  one 10-minute extension, so ~9:57 becoming ~19:49 is by design and the copy says so first.
- **Confirmation** (`getCheckoutStatus`) fills each order from its checkout line: photo, seller
  (shop name when a shop sold it), amount, quantity, method and pickup area, plus
  `shippingAddress` and `chargedCents` (total less refunded lines). Next-step copy is
  `utils/confirmation-copy.ts`.

## Data

`checkouts` (migration `20261201000300_checkout.sql`): buyer, email, `shipping_address` snapshot
(`{ name, line1, line2, city, state, zip, country: 'US' }` — the same shape stored on orders),
`lines` (JSON `CheckoutLine[]`), subtotal/shipping/total cents, `status`
(`open | completed | expired | canceled | refunded`), `payment_intent_id`, `expires_at`,
`refunded_lines`. `refunded` (migration `20261201000600`) is terminal: the payment succeeded but
could not become orders (amount mismatch) and was refunded in full; the complete page says so and
sends the shopper back to the cart.
RLS: buyer can SELECT own; all writes use the service role, always scoped to the session's user id.

The PaymentIntent carries only `checkout_id`, `buyer_id`, `listing_count` in metadata (Stripe caps
metadata at 50 keys × 500 chars; a cart holds 25 listings). `transfer_group` is
`checkout_<id>`. The webhook (`src/features/orders/services/create-orders-from-payment.ts`) loads
the lines from the `checkouts` row and creates one order per listing.

## Architecture

```
services/
  totals.ts            pure: shipping, line pricing, totals, seller grouping
  validate-items.ts    pure: which cart rows can be bought, priced
  checkout-server.ts   orchestration over injected CheckoutDeps (repo, holds, gateway)
  checkout-deps.ts     the real deps: Supabase admin repo, reservations, getPaymentGateway()
  checkout-route.ts    withCheckoutUser(): auth, shop-context refusal, CheckoutError → JSON
  errors.ts            CheckoutError { code, status, problems? }
  checkout.ts          client fetch wrappers; keeps code + problems (CheckoutRequestError)
hooks/use-checkout.ts  useCurrentCheckout, useStartCheckout, useAbandonCheckout,
                       useStartPayment, useCheckoutStatus (polls every 2s, 30 tries)
components/            checkout-flow (the page), address-step, review-step, pay-step,
                       order-summary, hold-notice, problem-banner, checkout-complete
```

Stripe is reached only through `PaymentGateway` (`src/libs/stripe/payments.ts`).
`getPaymentGateway()` returns `null` without `STRIPE_SECRET_KEY`; checkout then answers the pay
step with a structured `503 payments_not_configured`, and the page shows a warning banner instead
of the card form. The browser needs `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` as well.

## Local test payments (`NESSI_TEST_PAYMENTS=1`)

So the whole journey (list → buy → ship → arrive → release → review) can be walked and tested on
a machine with no Stripe account. Start the production build with the switch on the command line:

```
NESSI_TEST_PAYMENTS=1 pnpm start -p 3001
```

- **The switch** is `isTestPaymentsEnabled()` (`src/libs/stripe/test-mode.ts`), server-side only.
  It is **refused**, with one loud `console.error`, when `VERCEL_ENV=production` or
  `STRIPE_SECRET_KEY` is set and is not a test key (`sk_test_` / `rk_test_`; so `sk_live_`, `rk_live_` and anything unrecognized refuse it). It does not look at `NODE_ENV` (`next start` sets
  `production` locally). Never mirror it into a `NEXT_PUBLIC_` variable, and never save it in a
  tracked env file; `.env.local.example` documents it commented out.
- **The provider** is `createTestPaymentGateway` (`src/libs/stripe/test-payments.ts`), which
  `getPaymentGateway()` returns while the switch is honored. It implements the same seam, keeping
  PaymentIntents, refunds and transfers in `public.test_payments` (service role only; migration
  `20261203000000`). Ids are `test_pi_…`, `test_re_…`, `test_tr_…`, so an order paid this way
  carries `stripe_payment_intent_id = 'test_pi_…'`.
- **The page.** `POST /api/checkout/[id]/payment` answers `mode: 'test'` (otherwise `'card'`); the
  browser learns the mode only from there. The pay step then shows "Test payment. No card is
  charged." with three outcomes — succeeds, declined, bank asks to confirm — and the pay button
  sends `POST /api/checkout/[id]/test-payment { outcome }`. `authenticate` answers
  `requires_action`; the button becomes "Confirm Payment" and sends `complete_authentication`.
- **Success** runs `confirmTestPayment` → `deps.fulfillPayment`, the webhook's own
  `fulfillCheckoutPayment` (orders, stock, cart cleanup, refunds for lines that can no longer be
  sold — recorded, not sent), then the page goes to `/checkout/complete` as after a card payment.
- **Release.** `stripeSellerTransfer` records a `test_tr_` row instead of calling Stripe, and a
  seller with no connected Stripe account no longer blocks release (the transfer names
  `test_acct_not_connected`). Applies to the buyer's accept, pickup, and the auto-release cron.
- **Off means absent.** With the switch off the test-payment route answers 404 before reading
  anything, the gateway is Stripe (or `null`), and `mode` is `card`.
- **Seeded states** for every order stage, offers and price drops: `supabase/seeds/journey-states.sql`.
- **Proof:** `src/features/checkout/__tests__/journey.db.test.ts` walks the whole journey through
  the real route handlers against the local database (skips without one).

## API

Every error is `{ error, code, problems? }` (`CheckoutErrorBody`), never a stack.

| Method | Route                             | Does                                                                                                             |
| ------ | --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/checkout`                   | The open checkout (a reload resumes it); a lapsed one returns `expired` once                                     |
| POST   | `/api/checkout`                   | `{ addressId }` → validate, reserve, price, store. 409 `items_unavailable` with problems                         |
| DELETE | `/api/checkout/[id]`              | Abandon: cancel the PaymentIntent, release holds                                                                 |
| POST   | `/api/checkout/[id]/payment`      | Re-check lines, create/reuse the PaymentIntent, extend holds → `{ state, clientSecret, amountCents, expiresAt }` |
| GET    | `/api/checkout/[id]/status`       | Checkout status, PaymentIntent status, created orders, refunded lines                                            |
| POST   | `/api/checkout/[id]/test-payment` | `NESSI_TEST_PAYMENTS=1` only (404 otherwise): `{ outcome }` → `{ state: paid \| declined \| requires_action }`   |

## Payment and return

`PayButton` calls `stripe.confirmPayment({ redirect: 'if_required', return_url:
/checkout/complete?checkout=<id> })`. A decline stays on the pay step with an inline error banner
(the PaymentIntent is reused for the retry). A 3D Secure redirect returns to the complete page
with `redirect_status`; `failed` shows "Your payment didn't go through" with Try again. The
complete page polls `/status` until the checkout is `completed`, then lists the orders (links to
`/dashboard/orders?orderId=`) and invalidates the cart, cart count and orders queries. The
purchased lines are already gone from the cart — `create_checkout_order()` deletes them.

## Tests

`services/__tests__/` (totals, validation, orchestration with a fake gateway, repo and holds) and
`utils/__tests__/`. The webhook side is tested in
`src/features/orders/services/__tests__/create-orders-from-payment.test.ts`.

## Not done here

- A shipping-rate calculator (buyer-paid listings without a rate are refused when shipped).
- A per-seller "collect everything from this seller" shortcut; the choice is per line.
- Payment methods other than card. Saved cards.
- What `split` shipping means (charged as the full listed rate, matching the cart).

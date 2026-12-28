# End-to-end journeys

Playwright walks the six core journeys in a real browser against a locally served **production
build** (`next start`), at a phone viewport (390×844, touch) and a desktop one (1440×900). A
regression in any journey fails `pnpm e2e`.

| Spec                           | Journey                                                                                                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `guest-to-buyer.spec.ts`       | Browse → search → listing → add to cart as a guest → sign up at checkout → new address → test payment declined, then succeeds → confirmation → the order, waiting to ship                        |
| `seller.spec.ts`               | New member starts selling → wizard (photos, attributes, shipping) → public and searchable → bought → notified, ship-to address, shipped → arrived, accepted → money released → review on profile |
| `pickup.spec.ts`               | Pickup-only listing → checkout skips the address → seller marks picked up → buyer accepts                                                                                                        |
| `offers-and-messaging.spec.ts` | Message with a phone number (removed, sender told) → offer → counter → accept → check out at the agreed price → listing sold                                                                     |
| `shop.spec.ts`                 | Create a shop → list as it → invite a Contributor by the copied link → they accept and are held to the role → a shop sale is in the shop's Sales, not the member's                               |
| `account-lifecycle.spec.ts`    | Password reset by code, bio edit, address add/edit/delete; blocking; a problem report shows "Under review" to both sides; deletion refused while an order is open, then succeeds                 |

Tests marked `test.fixme` document a product defect (the comment above each says what the user
sees). Remove the `fixme` once the defect is fixed; the test is written to pass then.

## Prerequisites

- The local Supabase stack running (`supabase start`; API on 127.0.0.1:54421, the mail catcher on
  127.0.0.1:54424). Sign-up and password reset read the emailed 8-digit code from the mail catcher.
- `.env.local` pointing at that stack, as for development.
- Chromium for Playwright: `pnpm exec playwright install chromium` (once).

## Build, serve, run

```sh
pnpm build
NESSI_TEST_PAYMENTS=1 NEXT_PUBLIC_APP_URL=http://localhost:3001 pnpm exec next start -p 3001

# in another terminal
pnpm e2e            # both viewports
pnpm e2e:phone      # 390×844, touch
pnpm e2e:desktop    # 1440×900
```

`NESSI_TEST_PAYMENTS=1` gives checkout a labeled test payment (succeeds / declined / bank asks to
confirm), so no Stripe account is needed. Never point the suite at `next dev`, and never at a
deployed environment: it creates real accounts and listings.

Another server: `E2E_BASE_URL=http://localhost:3002 pnpm e2e`. Another mail catcher:
`E2E_MAILPIT_URL=…`.

Failures keep a trace and screenshots in `e2e/.results/` and an HTML report in `e2e/.report/`
(`pnpm exec playwright show-report e2e/.report`); both are git-ignored.

## Walkthrough capture (`e2e/demo`)

`pnpm demo:capture` runs `e2e/demo/walkthrough.spec.ts`: the journeys a team demo walks, as the
seeded personas (Dana buys, Priya ships), with a screenshot at every step in
`audit-captures/walkthrough/<phone|desktop>/<journey>/`. It is a rehearsal as much as a picture
source: a step that no longer works fails here first.

Unlike the journeys above it spends the seeded state (it buys, ships and reviews seeded items), so
the command resets the local database with `pnpm demo:reset` before each viewport and once more at
the end. The projects exist only under `E2E_DEMO=1`, so `pnpm e2e` never runs them. Serve the build
with `pnpm demo:build && pnpm demo:serve`; the design-system section skips itself on a build made
without `NEXT_PUBLIC_COMPONENT_LIBRARY=1`.

## What the suite creates

Every run creates its own members, listings, shops and orders, so the suite runs any number of
times without resetting the database and never touches the seeded personas.

- **Accounts:** `e2e-<role>-<stamp>@nessi.test`, first name `E2E`, last name `<Role><stamp>`
  (e.g. `E2E Sellermx6tq…`), password `E2eJourney1`.
- **Listings:** the title ends in ` e2e<stamp>`.
- **Shops:** named `E2E Tackle <stamp>`.

New listings do show on the home page and in search for anyone using the same database until they
are cleaned up.

## Cleanup

The suite cleans up after itself: `global-teardown.ts` runs `support/cleanup.sql` when a run ends
(set `E2E_KEEP_DATA=1` to keep the data while debugging). An interrupted run skips the teardown, so
the same SQL is below to run by hand.

Run against the **local** database only: save the snippet as `e2e-cleanup.sql` and run
`docker exec -i supabase_db_nessi-web-app psql -U postgres -v ON_ERROR_STOP=1 < e2e-cleanup.sql`.
It is one transaction, so it removes all of it or nothing. It deletes every
account, listing, shop, order and payment the suite created, including those left behind by an
account the suite deleted.

```sql
begin;

create temp table e2e_members on commit drop as
  select id from auth.users where email like 'e2e-%@nessi.test';

create temp table e2e_shops on commit drop as
  select id from public.shops
  where owner_id in (select id from e2e_members) or shop_name like 'E2E Tackle %';

create temp table e2e_listings on commit drop as
  select id from public.listings
  where seller_id in (select id from e2e_members)
     or member_id in (select id from e2e_members)
     or shop_id in (select id from e2e_shops)
     or title ~ ' e2e[0-9a-z]+$';

create temp table e2e_orders on commit drop as
  select id, checkout_id, stripe_payment_intent_id from public.orders
  where listing_id in (select id from e2e_listings)
     or buyer_id in (select id from e2e_members)
     or seller_id in (select id from e2e_members);

create temp table e2e_checkouts on commit drop as
  select id, payment_intent_id from public.checkouts
  where buyer_id in (select id from e2e_members)
     or id in (select checkout_id from e2e_orders);

delete from public.test_payments
  where payment_intent_id in (select payment_intent_id from e2e_checkouts)
     or id in (select payment_intent_id from e2e_checkouts)
     or payment_intent_id in (select stripe_payment_intent_id from e2e_orders)
     or id in (select stripe_payment_intent_id from e2e_orders);
delete from public.notifications
  where data->>'order_id' in (select id::text from e2e_orders)
     or data->>'listing_id' in (select id::text from e2e_listings)
     or user_id in (select id from e2e_members);
delete from public.orders where id in (select id from e2e_orders);      -- reviews, disputes cascade
delete from public.checkouts where id in (select id from e2e_checkouts);
delete from public.message_threads
  where listing_id in (select id from e2e_listings)
     or created_by in (select id from e2e_members);                       -- messages, offers cascade
delete from public.listings where id in (select id from e2e_listings); -- photos, carts, holds cascade
delete from public.slugs
  where entity_id in (select id from e2e_members) or entity_id in (select id from e2e_shops);
delete from public.shops where id in (select id from e2e_shops);        -- members, invites, roles cascade
delete from auth.users where id in (select id from e2e_members);        -- members and the rest cascade

-- Photos and avatars, keyed by the member or shop id. Local storage refuses direct deletes
-- unless this transaction allows them.
set local storage.allow_delete_query = 'true';
delete from storage.objects
  where (bucket_id = 'listing-images' and split_part(name, '/', 1)::text in (select id::text from e2e_members))
     or (bucket_id = 'profile-assets' and split_part(name, '/', 2) in (
          select id::text from e2e_members union all select id::text from e2e_shops));

commit;
```

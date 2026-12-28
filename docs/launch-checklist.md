# Launch Checklist

Items to address before Nessi goes to production. Organized by priority.

---

## Open after the 2026-12-03 pass

The audit-and-fix work of 2026-11-30 to 2026-12-03 is indexed in `docs/audits/README.md`. These are the
things it leaves open, in the order they matter. Each links to the longer item further down where one
exists. Nothing here has been done.

- [ ] **Re-paste the hosted Supabase email templates.** The links in the templates changed twice
      (the 8-digit code, then `&email={{ .Email }}` with the `/auth/confirm` step), and hosted template
      settings cannot be set from the repo. Follow the existing instructions under "Auth email templates
      on the hosted project" (High Priority) and "Hosted email templates need the account email in the
      link" (Opened by the shops fix pass). Until then members can be asked for an address the link
      could have carried, or stranded where the template has no code.
- [ ] **Terms and Privacy are drafts and need counsel.** Both pages carry a "Draft for review" notice
      and are not in effect. See "Legal pages". Do not remove the notice before sign-off.
- [ ] **No real Stripe payment has ever been run**, and **payout onboarding (Stripe Connect) does not
      exist for members or shops.** Checkout and escrow release were exercised only through the
      labeled test payment (`NESSI_TEST_PAYMENTS=1`). See "Run a real test payment" and "Stripe Connect
      onboarding dead end".
- [ ] **Shops are the seller of record for their listings but cannot connect a payout account.**
      `shops.stripe_account_id` has nothing that sets it. See "Shop payouts need shop Stripe onboarding".
- [ ] **Accepting an offer does not hold the item.** A product decision, left as is: the app says so
      plainly. Until the buyer checks out at the agreed price, the listing stays on sale.
- [ ] **Order-page primary buttons are green by design-system reading.** The owner may prefer orange;
      decide before launch.
- [ ] **The typing-indicator realtime channels are public.** They carry presence only (who is typing in
      which thread), no message content.
- [ ] **No real screen-reader session has been run.** The accessibility audit's fixes were checked with
      axe-core and a verifier, not with VoiceOver, NVDA or TalkBack.
- [ ] **Real-device performance has not been measured.** Every number in
      `docs/audits/2026-12-03-performance-and-image-audit.md` is a lab number (throttled Chromium on a
      local production build). The audit's ten recommendations are in progress, none committed.
- [ ] **The hover system and the style refactor have not been seen in a browser.** `c7bdccc1`,
      `480a2849` and `31b1d228` changed nearly every stylesheet; the plan's computed-style and pixel
      diffs (style architecture audit, D6) were not run. Three hover findings (H-3, H-17, H-20) are
      only partly done.
- [ ] **The root `AGENTS.md` token count is stale** (it says 198; `src/styles/tokens.scss` now holds
      494, in one file), and `docs/design/v1/components/placement.md` still says "eight hand-rolled
      dividers". Documentation only.
- [ ] **The branch is 241 commits ahead of `main` and has not been pushed.**
      `feature/nessi-v1.5` has no upstream, so none of this work exists outside
      this machine, and nothing has run in CI.

---

## Critical (must-have for launch)

- [x] **Environment variables** — ~~Vercel env vars split per environment.~~ Done 2026-03-19. `NEXT_PUBLIC_APP_URL`: production=`https://nessifishingsupply.com`, preview=`https://nessifishingsupply.com`, development=`http://localhost:3000`. Supabase vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`) added to all environments.
- [x] **Production URLs in Supabase** — ~~Update Site URL and redirect allowlist.~~ Done 2026-03-19. Site URL set to `https://nessifishingsupply.com`. Redirect allowlist: `https://nessifishingsupply.com/api/auth/callback`, `http://localhost:3000/api/auth/callback`.
- [x] **Resend custom domain + Supabase SMTP** — ~~Verify custom sending domain and configure SMTP.~~ Done 2026-03-19. Resend domain verified for `nessifishingsupply.com`. Supabase Custom SMTP configured with Resend (`smtp.resend.com:465`).
- [x] **Nested overlays dismiss their parent** — ~~`useOverlay` has no overlay stack.~~ Resolved in code: `useOverlay` keeps a module-level overlay stack and only the topmost overlay reacts (`b8920b29`, adjusted by `41201bb5` so a press on a toast is never an outside press); covered by unit tests, not re-checked on `/dashboard/orders` below 1024px in a browser. Original finding: `useOverlay` has no overlay stack. Every open overlay keeps its own document-level `mousedown` listener, and a click inside a nested dialog is "outside" the parent's container, so the parent closes (`src/features/shared/hooks/use-overlay.ts:128-140`). On `/dashboard/orders` below 1024px the order detail renders inside a dismiss-on-scrim `SlidePanel` (`src/components/layout/slide-panel/index.tsx:21-24`) and "Confirm & release funds" lives in a `ConfirmationDialog` portaled into the same `#modal-root` (`src/features/orders/components/order-detail-panel/index.tsx:203-210`) — so pressing confirm tears the panel out from under the dialog and the escrow release never fires. The dialog's own `dismissOnScrim={false}` does not help; it is the parent's listener that fires. Needs a stack so only the topmost overlay responds. Found by code review on `feature/ui-overhaul-sp1-navigation-shell`.
- [x] **Listing card photo well at 3-up** — ~~fixed photo height at 3-up.~~ Done: the `listings` grid is two-up on phones (`b8920b29`; the customer audit's B7, seen fixed in the running app) and the card photo is a square frame. Original finding: `Grid`'s `listings` preset is `repeat(3, minmax(0, 1fr))` from 0px with no lower guard (`src/components/layout/grid/grid.module.scss:33-39`) while the card's photo well is a fixed `height: 224px` (`src/features/listings/components/listing-card/listing-card.module.scss:23`). Against the 12px page padding and 8px gutter that search and category actually ship, the well renders about 88px wide by 224px tall at the DS's own 375px design target, and about 69px wide on a 320px phone. Either the well takes an aspect ratio instead of a fixed height, or the preset drops to 2-up below 375px. Found by code review on `feature/ui-overhaul-sp1-navigation-shell`.

## High Priority (should-have for launch)

- [ ] **`seller_id` is nullable in the database but not in `src/types/database.ts`** (2026-12-03) —
      `20261203000400` made `orders.seller_id` and `listings.seller_id` nullable (`ON DELETE SET NULL`)
      so a seller with past sales can delete their account; their orders survive as "Former member".
      The hand-edited types keep both `string`, because ~25 call sites in orders, cart, listings and
      webhooks pass them on as non-null. Null only occurs on records of a deleted seller, which are
      finished (deletion is refused while an order is in flight) and whose listings are soft-deleted.
      The next `pnpm db:types` will make them `string | null` and `pnpm typecheck` will list each site
      to guard.
- [ ] **Auth email templates on the hosted project** (audit SB-B4, 2026-12-03) — The app asks for an
      8-digit code at sign-up, password reset and email change. Supabase's default templates send only a
      link, so on a project with the defaults those journeys strand the member. The repo now ships the
      templates (`supabase/templates/confirmation.html`, `recovery.html`, `email_change.html`), wired in
      `supabase/config.toml`, but **hosted template settings cannot be seen or set from the repo**. Before
      launch, in Dashboard → Authentication:
  - **Email Templates**: paste each file into "Confirm signup", "Reset password" and "Change email
    address", with the subjects from `config.toml` ("Your Nessi code", "Reset your Nessi password",
    "Confirm your new email for Nessi"). Each must contain `{{ .Token }}`.
  - **Providers → Email**: "Confirm email" ON; "Email OTP Length" = 8 (`OTP_LENGTH`); OTP expiry 3600.
  - **URL Configuration**: Redirect URLs must include `<NEXT_PUBLIC_APP_URL>/api/auth/callback` for
    every deployed origin (the email's fallback link is `{{ .RedirectTo }}`, which the app sets from
    `NEXT_PUBLIC_APP_URL`; a URL not on the list falls back to Site URL and the link lands on Home).
  - **SMTP**: a real sender (Resend SMTP) — the built-in one is rate-limited to a few emails an hour.
  - Then run the journey on the hosted project: create an account, enter the code, sign in; reset a
    password by code and by link. Locally, `pnpm tsx --env-file=.env.local scripts/prove-auth-email.ts`
    does this against Mailpit.
- [ ] **Branded email templates** — The auth templates above are hand-written HTML in step with `src/features/email/templates/layout.ts`; replace with React Email + Resend if the transactional emails move there.
- [ ] **Transactional email layer** — Mostly shipped. The Resend layer lives in `src/features/email/` (client, sender, shared HTML layout) with 9 templates: order-shipped, order-delivered, order-released, order-disputed, new-message, offer-notification, price-drop, invite-to-shop, ownership-transfer. Not React Email — the templates are plain TS functions that return an `EmailTemplate`, and there is no `react-email` dependency in `package.json`. Remaining: an order-confirmation email to the buyer at purchase time, which no template covers.
- [ ] **Error monitoring** — Sentry (free tier: 5K errors/month) for error aggregation, deduplication, alerting. Install with `npx @sentry/wizard@latest -i nextjs`. Purely additive.
- [ ] **Rate limiting** ([#48](https://github.com/Nessi-Fishing-Supply/Nessi-Web-App/issues/48)) — Application-level rate limiting via Upstash Redis on critical API routes. Checkpoint audit findings:
  - `POST /api/auth/register` — unauthenticated, spam account risk (5 req/min per IP)
  - `POST /api/listings/[id]/view` — reachable unauthenticated, but already gated: the handler returns early without incrementing for anonymous callers (`src/app/api/listings/[id]/view/route.ts:10-17`), so the residual risk is per-account inflation, not per-IP. Rate limit per user rather than per IP.
  - `POST /api/listings/upload` — storage/CPU abuse risk (20 req/min per user)
  - No `vercel.json` WAF rules configured yet — consider Vercel Firewall rules as defense-in-depth
- [ ] **Heartbeat fetch has no timeout** — `useOnlineStatus` fires `fetch('/api/members/heartbeat')` on mount and every 60s with no `AbortSignal.timeout()` and a bare `.catch()` that swallows everything (`src/features/messaging/hooks/use-online-status.ts:15-24`); `AbortSignal.timeout` appears nowhere in `src/`. A hung request is never abandoned — a 52-second hang reached the logs during Phase 0 — and the interval keeps queueing new ones behind it. Give it a timeout signal; the auth services already have the pattern in `withTimeout`.
- [ ] **`slugs` has no foreign keys** (checkpoint audit 2026-03-22, finding #9) — `slugs` is polymorphic (`entity_type` + `entity_id`, `supabase/migrations/20260320000003_create_shops_shop_members_slugs_tables.sql:46-51`) with no FK to `members` or `shops` and no `ON DELETE CASCADE`. Re-checked 2026-09-05 and the orphan is no longer reachable through anything we ship: the `on_member_before_delete` trigger releases the member's slug and their owned shops' slugs (`supabase/migrations/20260320000005_fix_shop_members_rls_and_cascade.sql:54-74`), `DELETE /api/auth/delete-account` used to repeat it (it no longer does: since 2026-12-03 the route touches nothing before the delete, and the trigger is the one place), and `DELETE /api/shops/[id]` now releases the shop slug (`src/app/api/shops/[id]/route.ts:102-107`) — which also closes checkpoint finding #20. What remains is that integrity lives in one trigger and three call sites rather than in the schema, so the next deletion path that forgets reserves a name forever. Add the FKs while the table is still small.
- [ ] **API route tests** (checkpoint audit 2026-03-22, finding #28) — March recorded "18+ API routes have no tests". Re-counted 2026-09-05 the gap is much larger: 95 `route.ts` files exporting 116 handlers, against 3 test files covering 5 handlers — `POST /api/auth/register`, `POST /api/auth/check-email`, and GET/PUT/DELETE on `/api/listings/[id]`. Nothing covers orders, payments, messaging, reservations or the cron endpoints, which are the routes that move money.

## High Priority — Auth Polish

- [x] **WCAG 2.1 AA audit** — ~~Run accessibility audit on all auth forms.~~ Done 2026-03-19. Toast, Modal, Input, Button, Checkbox, all auth forms updated.
- [x] **`autocomplete` attributes** — ~~Verify all auth form inputs have correct autocomplete hints.~~ Done 2026-03-19.
- [x] **Post-login routing** — ~~Redirect to the page the user was trying to access instead of always going to `/dashboard`.~~ Done, as `?returnTo=` rather than `?redirect=`. `proxy.ts:63` appends the path a guest was blocked from, `AuthQueryListener` sanitizes it (`src/features/shell/utils/sanitize-return-to.ts` enforces same-origin) and the auth modals resume it as a stored `Continuation` on success (`src/features/shell/components/auth-modals/index.tsx:79-84`); login no longer forces `/dashboard`. The one surviving `router.push('/dashboard')` (line 103) is the shop-invite acceptance path, which owns its destination by design.
- [x] **Loading/timeout behavior** — ~~Add 8-second timeout on auth API calls.~~ Done. All auth service functions use `withTimeout` helper with `AUTH_TIMEOUT_MS = 8000`. Form data preserved on timeout via React Hook Form.

## Post-Launch Infrastructure

- [ ] **Supabase branching** — Create dev/preview branches for database isolation. Branches auto-provision per git branch, giving each Vercel preview deploy its own database. ~$10/month per active branch. Requires Pro plan ($25/month). Valuable once there's a team or real user data to protect from dev testing.
- [ ] **Offer expiry cron frequency** — Upgrade `offers-expiry` cron from daily (`0 0 * * *`) to hourly or every 15 minutes on Vercel Pro plan. Daily frequency means expired offers can sit in stale state up to 24h. See `vercel.json` and `src/app/api/cron/offers-expiry/route.ts`.

## Nice to Have (post-launch is fine)

- [ ] **Social SSO (Google, Apple, Facebook)** — OAuth login via Supabase social providers. Requires Apple Developer account, Google Cloud Console, and Facebook App setup. Post-auth routing: first login → onboarding, returning → previous page.
- [x] **Email change flow** — ~~Allow users to update their email address from account settings with re-verification.~~ Done. Two-step email + OTP flow: `changeEmail` / `verifyEmailChange` / `resendEmailChangeCode` in `src/features/auth/services/auth.ts:138,149,178`, `changeEmailSchema` validation, duplicate pre-check via `POST /api/auth/check-email`, mounted in account settings at `src/features/members/components/account/personal-info/index.tsx:197`.
- [x] **Account deletion** — ~~Self-service account deletion with confirmation flow.~~ Done. Full cascade: soft-delete listings → release slug → deleteUser() → storage cleanup. Shop ownership gate (409). Hardened in checkpoint audit PR #119 (fixed seller_id FK, reordered storage cleanup, added listing soft-delete).
- [ ] **Session management** — Show active sessions, allow users to revoke sessions on other devices.

## UI Overhaul SP1 — deferred by design (2026-09-02)

Recorded when the navigation shell + account hub landed (`docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md`). None blocks launch; each is a conscious deferral.

- [x] **Dashboard summary endpoint + shop-context Sales** — Done 2026-12-03 (perf follow-up): `get_dashboard_summary` (migration `20261203001400`), `GET /api/dashboard/summary`, key `['dashboard', 'summary', contextKey]`; see `src/features/dashboard/AGENTS.md`. Was: there was no `src/app/api/dashboard/` at all; the hub composes itself from 16 separate query hooks (`src/features/dashboard/hooks/use-hub-summary.ts:93-121`). Add `GET /api/dashboard/summary` (context-aware via the `X-Nessi-Context` header the listings routes already read, validated with `requireShopPermission` from `src/libs/shop-permissions.ts:57`, key `['dashboard', 'summary', contextKey]`) to collapse those requests and unlock shop sales / escrow / payout tiles and a shop-context Sales quick action. Until then the shop hub shows "Shop sales reporting is coming — your personal sales are under your member profile" (`src/features/dashboard/components/account-hub/index.tsx:49`), and the hub has no shop sales totals. Sales itself is scoped by context since 2026-12-03 (audit SS-S17): `orders.shop_id` records the selling shop, `/api/orders/seller` lists the shop's orders in shop context (Orders permission required) and only non-shop sales in member context.
- [ ] **Stripe Connect onboarding dead end** — The hub's Payouts action only appears when `member.is_stripe_connected` (`src/features/dashboard/components/account-hub/index.tsx:184`; the balance query is gated the same way at `src/features/dashboard/hooks/use-hub-summary.ts:117`). There is no "Set up payouts" entry because no Connect onboarding route exists under `src/app/api/`. Add the route, then a "Set up payouts" quick action for sellers without a connected account.
- [ ] **Cart icon placement** — Kept in the TopBar `actions` slot (`src/components/navigation/top-bar/index.tsx:25-26`) with its numeric count on every width (`src/features/cart/components/cart-icon/index.tsx:25-28`) — a documented DS deviation, since the "no count badge" rule is scoped to the tab bar. SP3 (listing detail + cart) decides its final home.
- [x] **Persistent toast live-region** — ~~The provider renders the region only while a toast exists.~~ Done in `54614ff1`: the region is always mounted and empty until a toast arrives (`src/components/indicators/toast/context.tsx`). Original finding: The provider renders a plain `<div className={styles.overlay}>` only while a toast exists (`src/components/indicators/toast/context.tsx:61-63`), and each `Toast` carries its own `role="status"` / `role="alert"` and `aria-live` (`src/components/indicators/toast/index.tsx:72`). Because the region mounts with its content, an announcement can be missed on first render. Add a permanently mounted live-region the toasts write into.
- [x] **Lightbox above toast** — ~~Lightboxes use a raw `z-index` outside the `--z-*` tiers, so a toast fired while one is open renders behind it.~~ Resolved before this section was written: the lightboxes were consolidated into `src/components/layout/photo-viewer`, which sits on `--z-1050` (`photo-viewer.module.scss:9`) — above the modal surface tier and deliberately below the `--z-1100` toast tier, so a confirmation toast stays readable over an open viewer. No raw `z-index: 9999` remains in `src/`. Rationale is recorded in the z-index tier comment of `src/styles/tokens.scss`.
- [ ] **Notification pagination past 100** — `/dashboard/notifications` grows its `limit` by `NOTIFICATIONS_PAGE_SIZE` per "Load more" and clamps at `NOTIFICATIONS_MAX` (100), re-requesting from offset 0 each time, then states "Showing your latest 100 notifications" (`src/app/(frontend)/dashboard/notifications/notifications-page.tsx:22,33-37,97`); older items are unreachable. Replace with true offset pagination when the summary-endpoint work touches notifications.
- [ ] **Tablet dashboard sidebar** — `SideNav` is `display: none` until `lg` (1024px) (`src/components/navigation/side-nav/side-nav.module.scss:13-18`), so the 768–1023px band gets the pill + detail TopBar and no sidebar. Reintroduce a labeled tablet sidebar in a later sub-project without touching the shell.

## Legal pages — blocker (added 2026-09-08)

- [ ] **Terms of Service — drafted 2026-12-02, needs counsel review before launch.** Until then
      `/terms` held no terms at all, on the rule that plausible-sounding clauses a buyer would believe
      are worse than a placeholder. The owner then asked for a first-pass draft as a starting point.
      `src/app/(frontend)/terms/page.tsx` now carries it, under a "Draft for review" notice that says
      it is not in effect, not reviewed by a lawyer and not a contract. Every factual clause describes
      what the code does today (sources in the page's header comment); where the product does not do
      what a term would normally promise, the clause says so instead of inventing it. Blanks counsel
      must fill render as highlighted `[… — for counsel]` marks. Required before launch: Nessi takes
      payments through Stripe, holds funds, and hosts user-generated listings, and Stripe's
      connected-account requirements expect published terms. **Do not remove the draft notice until
      counsel has signed off.**
- [ ] **Privacy Policy — drafted 2026-12-02, needs counsel review before launch.**
      `src/app/(frontend)/privacy/page.tsx`, same rule and same notice. Names every processor the code
      uses (Supabase, Stripe, Resend, Vercel incl. Analytics and Speed Insights), and describes
      retention as `DELETE /api/auth/delete-account` and the foreign keys actually behave.
- [ ] **Counsel to review the Privacy cookie section (added 2026-12-04).** It now lists the two
      functional cookies `nessi-tz` (browser time zone name) and `nessi-ctx` (member or shop
      context, never the shop id): first-party, `SameSite=Lax`, `Secure` on https, path `/`, one-year
      max-age, no personal data. Confirm whether any state law needs a consent notice for them.
- [ ] **For counsel — decisions and blanks in the two drafts, most important first:**
  1. **Legal entity, address, governing law and venue.** No company name, entity type, state or
     address exists anywhere in the repo; all are marked blanks. Also: courts or arbitration, and
     any class-action waiver.
  2. **Chargeback after release.** A card dispute on money already paid to a seller is only logged
     (`charge-dispute-created.ts`). Who bears it (reverse the Transfer, debit the seller, Nessi
     absorbs) must be decided before the terms can say.
  3. **Dispute outcomes.** Problem reports are settled by hand with no written standard: partial
     refunds, return shipping and who pays for it, evidence, and timelines are undefined.
  4. **Cancellations.** No in-app cancel for buyer or seller after payment; the draft routes it to
     support. Decide whether that is acceptable or a feature is needed. No ship-by deadline exists.
  5. **Sales tax.** Nessi collects and remits none; most US states treat a marketplace like this as
     a marketplace facilitator.
  6. **Minimum age and identity.** Sign-up checks neither. (Terms acceptance has been stored since
     `0834934b`; the text below is as first written.) The registration checkbox ("I accept the
     terms and conditions") links to nothing and the acceptance is not stored with a date or
     version, so there is no record of which terms anyone agreed to.
  7. **Shop payouts.** A shop sale pays the shop's connected account (since 2026-12-03), not the
     member who created the listing; the Terms text still says otherwise. Owner responsibility for
     shop members' conduct is marked "confirm".
  8. **Prohibited items.** The list (firearms, live bait/animals, protected-wildlife fly-tying
     materials, licenses, counterfeits, hazmat) is a suggestion; nothing enforces it beyond text
     screening and member reports.
  9. **Content license scope** (promotional use beyond Nessi) and a **DMCA agent/procedure**.
  10. **Liability cap, fee-change notice period, terms-change notice period, suspension
      notice/appeal.**
  11. **Privacy:** applicable state laws (CCPA/CPRA and others) and required disclosures; non-US
      visitors; fixed retention periods; business-transfer clause; that pre-redaction message text
      is retained (`messages.original_content`, `moderation_flags`); that message photos sit in a
      **public** bucket; that the "marketing" email switch defaults on and no email carries an
      unsubscribe link.
  12. **Support mailbox.** Both pages, `/help` and the order screen use
      `support@nessifishingsupply.com`; confirm the mailbox exists and is monitored.
- [ ] **Product gaps the drafts had to describe rather than promise** (fix or keep the wording).
      **Update 2026-12-03:** account deletion now checks everything before changing anything and works
      for members who have sold (`0834934b`; `orders.seller_id` and `listings.seller_id` are nullable),
      and terms acceptance is recorded (`0834934b`), so the first gap below, and the "not stored"
      half of counsel item 6, are fixed; re-read the Terms and Privacy text against that. Still open:
      the rest of this item. As first written: account deletion cannot complete for anyone who has sold (`orders_seller_id_fkey` RESTRICT, and
      personal listings with orders block the `products_member_id_fkey` cascade), and the route
      soft-deletes every listing **before** that failure, so a failed deletion leaves the account
      alive with all its listings taken down; `cleanupMessageImages` runs after the participant
      rows have cascaded away, so message photos are never removed; only the "messages" email
      switch is honored, the other three are saved and ignored; there is no Stripe Connect
      onboarding, so seller funds stay held (see "Stripe Connect onboarding dead end").
- [x] **About** — ~~no `/about` route exists.~~ Done: `src/app/(frontend)/about/page.tsx`, real copy,
      no placeholder. `/help`, `/contact` and `/faq` still do not exist and are not linked from
      anywhere — there is no published support address to point them at.

SP2 shipped the site footer (`src/components/navigation/site-footer/`) and these routes so its links
resolve rather than 404. Found on 2026-09-08 when the owner asked whether a footer was planned — no
phase owned one, and the route coverage table could not have surfaced it, because it enumerates
routes that exist.

## Opened by SP2's close-out (2026-09-09)

- [ ] **Browse by target species** — `SpeciesBrowseRow` was retired because the filter it fed
      cannot filter: `primary_species` is a column on `members` (an angler's own interests), not on
      `listings`, and `src/app/api/listings/search/route.ts` states plainly at its top that
      "species and listing_type are accepted but no-op (columns don't exist yet)". For a fishing
      marketplace this is a genuinely differentiating browse axis — bass, trout, walleye, musky,
      saltwater — and it is a feature, not a fix: a `species` column on `listings`, an input in
      both listing wizards, a facet in the filter panel, and the search route wired through. Owns
      no phase. The retired component is in git if the design is wanted back.
- [ ] **Per-listing "hide after sale"** — sold listings became publicly readable on 2026-09-09
      (`supabase/migrations/20260909000000_sold_listings_publicly_readable.sql`), which is what the
      application layer had always assumed. A seller has no way to opt a sold listing out of that.
      Nothing new is exposed except the fact and date of the sale, and the amount paid stays private
      on `orders` — but if sellers ask for the control, `is_visible` is the column already sitting
      there for it, and it would need adding to the policy's public branch. SP5 (seller pages) is
      the natural home.
- [ ] **`GET /api/flags/check` 401s for signed-out visitors** — fired three times on a listing page
      by a guest who cannot report anything. Not a security problem; a wasted round trip and console
      noise on the busiest page in the app. Gate the call on a session.

## Opened by the customer UI/UX audit (2026-11-30)

Launch blockers from `docs/audits/2026-11-30-customer-ui-ux-audit.md`. All 40 findings in that audit
were implemented on 2026-12-01 and 2026-12-02; the audit's "Status after the fix pass" section says
which were seen fixed in the running app. B7 there is the "Listing card photo well at 3-up" item
under Critical above.

- [ ] **Checkout cannot take a real payment yet** (B1) — the flow is built (`/checkout`: address,
      review with a 10-minute hold, pay, `/checkout/complete`; see `src/features/checkout/AGENTS.md`)
      and runs end to end with the labeled test payment (`be864de4`, `d8f8ea6a`), but no card payment
      has ever been run. Same item as "Run a real test payment" below, which has the steps.
- [x] **One-photo listings show a blank photo below desktop** (B2) — fixed; the photo measures
      358×358 at 390.
- [x] **Search does not match category or partial words** (B3) — fixed; "reel" and "ree" return
      every reel first.
- [x] **No page lists all gear** (B4) — fixed; `/search` with no query lists everything.
- [x] **Unmatched URLs get the bare Next.js 404** (B5) — fixed with `global-not-found`; real 404
      status.
- [x] **Cart's "Sign in to check out" button collapses on phone** (B6) — fixed.

## Opened by the audit fix pass (2026-12-02)

Found while implementing and reviewing the audit's recommendations. None of these is done.

### Must do before taking real money

- [ ] **Run a real test payment.** Set `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` and
      `STRIPE_WEBHOOK_SECRET` (test mode), run
      `stripe listen --forward-to localhost:3001/api/webhooks/stripe`, then: pay with
      4242 4242 4242 4242 and expect one order per listing; 4000 0000 0000 0002 (declined) and
      expect the error with a working retry; 4000 0027 6000 3184 (3D Secure) and expect the return
      to the confirmation page; `stripe events resend <id>` and expect no duplicate orders; let a
      hold lapse, sell the item elsewhere, pay, and expect that line refunded. Then accept an order
      twice at once and confirm a single transfer (idempotency key `order-release:<order id>`).
- [ ] **Escrow release has only unit tests.** The release claim (`orders.release_claimed_at`), the
      auto-release and auto-deliver crons, `POST /api/orders/[id]/deliver` and
      `POST /api/orders/[id]/picked-up` have never run against Stripe or a connected seller. Before
      this pass no order could ever auto-release (nothing set the `verification` status); that is
      fixed in code and untested end to end.
- [ ] **A sale to a seller without Stripe connected holds the money indefinitely.** The purchase
      succeeds, the buyer's accept fails with "Seller Stripe account not configured", and
      auto-release skips the order every day. Depends on the "Stripe Connect onboarding dead end"
      item above. Decide whether to block the purchase, or the listing, until the seller connects.
- [ ] **Cron frequency.** `vercel.json` runs the hold sweep and escrow release daily (Hobby plan). A
      release that fails just after a run waits about 25 hours, past Stripe's 24-hour idempotency
      window. Holds are also swept every minute by pg_cron (installed by migration
      `20261201000600`); confirm pg_cron is enabled on the hosted project.
- [x] **No in-app way to dispute an order.** Done: "Report a problem" on the buyer's order
      (shipped to the end of the 3-day window) freezes the order through `open_order_dispute()`,
      stores an `order_disputes` row, notifies the seller and emails the report to support.
- [ ] **Problem reports are resolved by hand.** No admin UI: the team refunds or releases in
      Stripe and updates the order and `order_disputes` row in SQL (steps in
      `src/features/orders/AGENTS.md`, "Problem reports"). Each report is emailed to
      `support@nessifishingsupply.com`; confirm that mailbox exists and someone reads it daily,
      since the seller's payment waits on it.
- [ ] **Problem reports take no photos.** The only image upload is scoped to message threads;
      the form asks the buyer to keep photos and the team asks by email.
- [ ] **A card dispute on an already-released order is only logged.** Decide what happens to the
      seller's payout (`charge-dispute-created.ts`).
- [x] **Sellers can mark sold, delete or deactivate a listing during a buyer's checkout.** Done:
      all three answer 409 "A buyer is checking out with this right now…" while a hold is live
      (compare-and-set, so a hold taken mid-request also refuses); a lapsed hold does not block.

### Text filter gaps (added 2026-12-28)

- [ ] **The offensive-language filter runs in the API routes only.** Row level security lets a
      signed-in member update their own `listings`, `members` and `shops` rows through the Supabase
      API directly, which skips the filter. Closing it means revoking those column grants or
      checking in a database trigger.
- [ ] **Nothing screens photos.** A listing with clean words and an offensive picture publishes;
      only a member report catches it.

### Product decisions left open

- [ ] **"Split" shipping is charged as the full listed rate** in cart and checkout. Define it.
- [ ] **Buyer-paid shipping with no price is refused at checkout** ("message the seller for a
      quote"). The sell wizard now requires a price, so only older rows are affected.
- [ ] **A hold on a multi-unit listing locks the whole listing** for 10 minutes, not the units held.
- [ ] **Search no longer supports quoted phrases or `-word`.** Every word is a prefix match and all
      must match. Search result pages with a query are now `noindex`.
- [ ] **The buyer-protection copy says "we review it"**, not "refund", because nothing in the code
      refunds a not-as-described order automatically. (Now backed by "Report a problem", which
      holds the payment; the refund itself is still manual.)
- [ ] **Reviews cannot be edited or deleted**, by their author or by moderation (`is_hidden` exists
      with no UI).
- [ ] **Title Case stops at stored text (2026-12-28).** Labels are in Title Case (root `AGENTS.md`,
      "Capitalization"), but rows written before the change keep the earlier case: notification
      titles, and drafts saved as "Untitled draft" (new ones are "Untitled Draft"; the code reads
      both). Decide: migrate the rows, or leave them.

### Smaller

- [x] **`total_transactions` ("210 sales") is not derived from orders.** Done: a trigger counts
      each order once on release, for the shop or the member; recomputed from rows (seeded shops
      now show 10, 7, 5 and 4 sales). Refunds after release do not decrement it.
- [ ] **Listing `attributes` can be written directly through the Supabase API**, bypassing the
      per-category validation in `src/features/listings/config/attributes.ts`. Rendered escaped.
- [x] **Bad listing, shop and category URLs return HTTP 200** with the branded not-found page.
      Fixed: no root `(frontend)/loading.tsx`; the four dynamic routes 404 from their segment
      layouts, above their own `loading.tsx`. Verify with curl after a rebuild.
- [ ] **Browse search history across quick searches** — fixed in code and unit-tested against a
      router that supersedes like Next's; not yet tried on a phone.
- [ ] **Order emails linked to `/dashboard/orders/<id>`, a route that does not exist.** Fixed in
      `order-shipped`, `order-delivered` and `order-disputed` (`?orderId=`; sellers to Sales). The
      `item_sold` / `order_*` notification types in `src/features/notifications/AGENTS.md` still
      name that route as their target.
- [ ] **The "Price drops" row on Home has never been seen rendering**; the seed has no price-drop
      rows. Selection logic is unit-tested only.
- [x] **"Mark as picked up" has never been seen in the app** — ~~no seeded order is a pickup order.~~ Done: `be864de4` seeds an order at every stage, and `e2e/specs/pickup.spec.ts` (`d8f8ea6a`) drives the pickup journey in a browser.
- [x] **Local storage has no buckets** — ~~publishing a listing from the sell wizard failed locally
      at photo upload.~~ Done in `be864de4` (migration `20261203000000_storage_buckets_and_test_payments.sql`
      creates the three buckets); the seller journey in `e2e/` publishes with photos (`d8f8ea6a`).
- [ ] **nessi-docs `FEATURE_TO_DOMAIN` needs `checkout` and `reviews`**, or both features are
      silently left out of the docs site.
- [ ] **Five `react-hooks/set-state-in-effect` exemptions** were added when Next moved to 16.4.6
      (three in `checkout-flow`, one each in `site-search` and the messages thread page). Each
      carries its reason; revisit when those components are next reworked.
- [ ] **The avatar that once went missing from the desktop top bar** (audit P10) was never
      reproduced. A failed session lookup now resolves to signed-out instead of hanging, which may
      or may not have been the cause.

## Opened by the shops fix pass (2026-12-03)

- [ ] **Shop payouts need shop Stripe onboarding.** Since migration
      `20261203000800_review_security_fixes.sql` §6 the shop is the seller of record for a shop
      listing: release pays `shops.stripe_account_id` (`toReleasable` in
      `src/features/orders/services/release-escrow-store.ts`), never the lister's account; shop
      earnings and Sales include these orders and a member's never do; only current staff with
      the Orders permission (or the buyer) can open the order; `item_sold`, problem-report,
      delivered, released and card-dispute messages go to the shop's Orders staff
      (`orderSellerRecipients`); a lister who leaves or deletes their account leaves the listing
      with the shop (`orders.seller_id` / `listings.seller_id` still record who listed it, null
      once they are deleted). What is left: nothing can set `shops.stripe_account_id` yet (no
      Stripe Connect onboarding for members or shops, see above), so with real payments a shop
      sale's release waits, exactly as for an unconnected member, until onboarding exists. Under
      `NESSI_TEST_PAYMENTS=1` it records a `test_tr_` transfer as before. Also rewrite the Terms'
      "Shop payouts" clause (Legal pages, item 7), which still says the lister is paid.
- [ ] **Hosted email templates need the account email in the link.** `/api/auth/callback` no
      longer signs anyone in on GET: it opens `/auth/confirm`, which names the account and asks to
      continue, and the POST checks the verified account matches. The links in
      `supabase/templates/*.html` now carry `&email={{ .Email }}`; paste the same templates into
      the hosted project's Auth email settings. A link without the address no longer dead-ends
      (2026-12-03): `/auth/confirm` asks for the address it was sent to and the callback checks it
      against the token with `auth_link_email_matches()` before spending it; an expired or used
      link offers "Send me a new link" and the code. Still paste the templates, so members are not
      asked for an address the link could have carried.
  - **Local: make the auth container pick up `supabase/templates/*`.** The auth container does
    not read the files: it fetches them from Kong (`GOTRUE_MAILER_TEMPLATES_CONFIRMATION=
http://supabase_kong_nessi-web-app:8088/email/confirmation.html`, and the same for recovery
    and email change), and Kong is handed the files' contents when the stack starts. So an edit to
    a template or to `[auth.email.template.*]` needs the stack restarted. On 2026-12-03 Kong was
    still serving the old confirmation template (its link ends `type=signup`, no `&email=`).
    Data is kept by a plain stop/start; `supabase db reset` is not needed and would wipe the
    hand-applied seeds: 1. `supabase stop` (without `--no-backup`, which would drop the local database volume). 2. `supabase start`. 3. Check what Kong serves:
    `docker exec supabase_auth_nessi-web-app sh -c 'wget -qO- http://supabase_kong_nessi-web-app:8088/email/confirmation.html | grep -o "type=signup[^\"]*"'`
    must print `type=signup&amp;email={{ .Email }}`. Then sign up a throwaway address and open
    the mail in Mailpit (`supabase status` prints its URL): the link ends in `&email=<address>`.
  - **Hosted:** Dashboard → Authentication → Email Templates. For "Confirm signup", "Reset
    password" and "Change email address", paste the body of `confirmation.html`, `recovery.html`
    and `email_change.html` and set the subjects from `[auth.email.template.*]` in
    `supabase/config.toml`; save each. Then Authentication → URL Configuration: the production
    `NEXT_PUBLIC_APP_URL` + `/api/auth/callback` must be in the redirect allow list. Check by
    requesting a password reset for a test account and confirming the link carries `&email=`.
    (`supabase config push` can push the same `[auth]` settings from the CLI if the project is
    linked; review its diff first, since it pushes every `[auth]` value in the file.)
- [ ] **Order detail actions for shop staff** — ship and picked-up accept staff with Orders: full
      (`canActAsOrderSeller` in `src/libs/shop-permissions.ts`); any other seller-side order
      action added later must use the same helper rather than `seller_id === user.id`.
- [ ] **Custom roles and shop subscriptions are hidden, not built.** The "Add Custom Role" upsell
      and the disabled "Subscription & billing" section promised a Premium plan that cannot be
      bought; both were removed (audit SS-S19). Bring them back only with a real plan behind them.

## Opened by photo framing (2026-12-28)

- [ ] **Apply every migration `main` does not have (32 of them) to the hosted database before this
      build is deployed.** Check first which the hosted project already has. The newest four are `…000000_search_typo_tolerance`, `…000100_listings_by_state_order`,
      `…000200_listing_photo_focal_point` and `…000300_dashboard_counts_held_listings`. Of these the photo
      one breaks pages if it is missing: the app now selects `cover_focal_x` / `cover_focal_y` from
      `listings` and writes `focal_x` / `focal_y` on `listing_photos`; without the columns the cart,
      checkout, orders, messages and storefront queries fail and photo uploads are refused. The
      migration is idempotent and only adds columns (default 50, the center), four range checks
      and one trigger.
- [ ] **An in-progress checkout or cart snapshot can hold a thumbnail URL that a re-framing has
      since replaced.** Re-framing writes a new thumbnail object and deletes the old one;
      `Photo` falls back to the full image when a thumbnail 404s, so the picture still shows, at
      the cost of one failed request. Fine for launch; revisit if it shows in the logs.
- [ ] **A message's saved listing snapshot (`listing_node`) carries no focal point.** Nothing
      writes that node type today; if something starts to, store the cover's focal point with it.
- [ ] **HEIC photos cannot be previewed for cropping in Chrome.** The crop tab says so instead of
      showing a blank box; the upload itself still converts them. Safari previews them natively.

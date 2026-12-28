# Nessi Total UI Redesign — Program Roadmap

**Status:** Active · **Created:** 2026-09-02 · **Owner:** Alex Holloway

> **The bar, in the project owner's words:** _"Total app UI redesign to be aligned with the design system.
> The design system may not cover every single aspect of the site, and for those, Claude should design
> components to be in alignment with what IS in the design system I provided. This job is not done until
> the entire site looks redesigned, refined, and aligned with the design system."_

This document exists so that **no surface and no component is unowned**. Every route in the app and every
component in the design-system catalog is assigned to exactly one phase below. If you add a route or a
component, add it here too.

**2026-12-28: twelve catalogued components were removed, not adopted.** They are listed, with the
phase that owned each one's adoption and the reason, under
[Components removed 2026-12-28](#components-removed-2026-12-28). Mentions of them further down are
marked where they stand, not deleted.

It is a roadmap, not a spec. Each phase gets its own spec (`docs/superpowers/specs/`) and plan
(`docs/superpowers/plans/`) when it starts.

---

## The rule that decides whether something is done

**Tokenized is not redesigned.**

This codebase already has excellent token discipline — roughly 7,061 `var(--…)` uses against 67 raw hex
values in module SCSS — and every page compiles. That is the floor, not the goal. A fully tokenized page
can be the old layout wearing new colors.

The proof is the listing card: fully tokenized, sitting on the busiest surface in the app, and its titles
and prices still render as browser-default blue underlined links, because nothing sets `color` or
`text-decoration` on the anchor and there is no global anchor reset.

So judge a surface on whether it matches the DS **design** — layout, density, composition, hierarchy,
spacing rhythm, elevation — never on whether it uses tokens.

**Where the DS is silent, design it anyway.** The DS does not specify every surface. For anything it does
not cover, design in alignment with what it _does_ define: its tokens, density, radii, elevation, motion
and voice (`docs/design/v1/voice-and-tone.md`). Not being named by the DS is never a reason to leave a
surface alone. It is also never a licence to invent a value outside the token set — if a value has no
token, add the token first.

---

## Phase 0 — Shared component layer **— COMPLETE 2026-09-05**

> **What Phase 0 delivered.** **42** of the 68 catalogued components had their design pass in this
> phase (8 more had theirs in SP1, 9 are still on the March scaffold, and 9 are waiting on a page-body
> phase); every one of the 68 catalogued paths now resolves on disk; and **108 deliberate departures,
> spanning 50 named components and surfaces**, are written up with their ground, their reason and a
> file:line in
> **[`docs/design/v1/components/exceptions.md`](../../design/v1/components/exceptions.md)**, which is
> what makes exit criterion (a) verifiable rather than merely asserted. Seven implementations were
> deleted into shared ones — `photo-lightbox` and `image-lightbox` into one `PhotoViewer`, two
> private wizard steppers into one `Stepper`, `infinite-scroll` into `Pagination`, the decorative
> `favorite` heart into the real `WatchButton`, and the listings-local `empty-state` into a shared
> one — plus the `/sell` fee calculator folded into the shared calculator, `ListingGrid` reduced to
> `<Grid preset="listings">`, and three accordions collapsed into one. Eleven hand-rolled shimmers
> and three unrelated skeleton components became one `Skeleton`, and
> **`grep -i shimmer src/` now returns no implementation at all**. `--color-accent-500` no longer
> renders as text anywhere in the repo at all — **zero** `color:` declarations survive. The two
> showcase references are `background:` fills
> (`src/app/(frontend)/dev/components/components.module.scss:628`, `:684`), which the "accent-500
> fills, accent-800 writes" ruling permits. Every 404 and error boundary in the app imports
> `ErrorState`. The full component-by-component state is
> [`docs/design/v1/components/placement.md`](../../design/v1/components/placement.md), re-derived
> from the repo on 2026-09-05 rather than inherited from March.
>
> **Where the evidence lives.** The Phase 0 SDD working directory (`.superpowers/sdd/…`) is
> **gitignored** (`.gitignore:36`), so nothing tracked may cite it as evidence. The durable records
> were moved into `docs/`: the settled rulings and every departure are in `exceptions.md`, the token
> migration mapping is in `docs/design/v1/token-migration-2026-09-04.md`, and the measured component
> state is in `placement.md`. If you find a tracked file pointing at `.superpowers/`, that is a bug —
> fix the citation, do not add another.
>
> **What Phase 0 did not finish**, carried forward by route ownership rather than left implicit:
>
> - **Adoption.** 19 shared components have no production consumer. They are DS-aligned and render
>   nowhere; SP2-SP7 wire them up. `placement.md` names all 19.
> - **Consumer migration on Modal.** Of the 24 production `<Modal>` usages, exactly **2** pass
>   `title` (`flag-bottom-sheet/index.tsx:117`, `confirmation-dialog/index.tsx:57`). The other **22**
>   supply their own heading: 12 an `<h2>`, 8 an `<h3>`, and 2 render no heading at all and lean on
>   `ariaLabel` alone (`hero-banner-upload/index.tsx:128`, `avatar-upload/index.tsx:125`) — those two
>   are the interesting cases, because they are not a `title` swap, they need copy written. A third,
>   `account/personal-info/index.tsx:192`, has a heading but not its own: `ChangeEmailForm` renders
>   the `<h2>` (`change-email-form/index.tsx:86`, `:102`) and nothing links it. The primitive is done;
>   the call sites are not.
> - **~~Raw values outside `src/components/`.~~ Reversed 2026-09-05 — none survive, and there is no
>   include list left to widen.** This bullet used to hand SP4, SP5 and SP7 a backlog of 46 raw
>   `font-weight` declarations across 25 stylesheets and 14 raw motion declarations, and told each
>   page-body phase to widen the rule's `include` list as it cleaned its own routes. That is no longer
>   the plan: `nessi/no-raw-design-values` was widened to the whole of `src/` in one pass
>   (`.stylelintrc.json`, `"include": ["src/"]`), at a cost the rule's own note records as 58 fixes.
>   The tree is clean — `pnpm lint:styles` exits 0 with no output, and **zero** raw `font-weight`
>   declarations remain in any `*.module.scss` under `src/`. Every literal duration still in a module is either a keyframe period
>   on the rule's `ignoreAnimations` allowlist (`spin`, `swim`, `bounce`, `progress-fill`) or the one
>   written `stylelint-disable` at `member-completeness.module.scss:78`, which states its reason. A
>   raw weight a later phase introduces fails the build immediately. **But read the next bullet before
>   you trust the gate.**
> - **Two holes in that gate, so know what it does not catch.** Both are structural, both were found
>   by reading `stylelint/no-raw-design-values.mjs` rather than by running it, and neither produces an
>   error you would notice.
>   - **It is blind to every non-module stylesheet.** The rule returns on
>     `if (!relative.endsWith('.module.scss')) return;` **before** it ever consults `include`, so
>     `"include": ["src/"]` buys nothing outside CSS Modules. `src/styles/utilities/typography.scss`
>     carries 9 raw `font-weight` declarations (`:8`, `:14`, `:20`, `:26`, `:32`, `:38`, `:43`, `:51`,
>     `:56`) and lints clean today. Global and utility stylesheets are unguarded; check them by hand.
>   - **A glob in `include` switches the rule off silently.** The list is matched with a raw
>     `relative.startsWith(prefix)`, not a glob matcher. Write `"src/**/*.module.scss"` and no path
>     will ever start with it, so every file is skipped, nothing is reported, and the build stays
>     green. Only literal path prefixes work — leave it as `["src/"]`.
> - **15 open items** in `exceptions.md` — it was 16 until O-9 (`Button`'s `style` → `variant`
>   rename) closed on 2026-09-05 — primitives that want one more prop (`Modal`'s
>   `ariaDescribedBy`, `InlineBanner`'s `href` action, `BottomSheet`'s `returnFocusTo`,
>   `ProgressBar`'s `size`), plus two that need an owner ruling: the `info` token ramp being
>   byte-identical to `primary`, and the Stepper's upcoming-pip ring contrast.

**Why it is first-class and why it came early.** Every page-body phase builds on these primitives. If
Button is missing its DS variants when SP2 rebuilds Home, then Home ships with the old button and has to
be revisited when Button is finally fixed. Rebuilding page bodies on un-redesigned primitives means
touching every page twice. This phase was not in the original decomposition — it is the work every phase
needs and no phase owned, which is exactly the work that never ships.

**Sequencing:** starts as soon as SP1 completes, before SP2. SP1 finishes first only because it is already
in flight and its shell work is independent of these primitives.

Ground truth as of 2026-09-02, resolved from `docs/design/v1/components/placement.md` against the repo
(the catalog's own Status column is from March and is stale in both directions — 22 components it marks
"New" now exist, and several it marks "Exists" need real work):

### 0z. ~~Revive the dead design tokens~~ **DONE 2026-09-04** (`c2faa4b`)

It was **60 tokens across 52 files**, not 53 across 47 — the count had grown since it was
catalogued. All are migrated, and `nessi/no-undefined-custom-properties` now fails the build on a
`var()` the codebase never defines, and separately on one that only renders because of its fallback.
The mapping and its evidence are in
`docs/design/v1/token-migration-2026-09-04.md`. Two mappings that
looked obvious were wrong and were caught by measuring: the gray and neutral ramps are offset below
step 600, and `--color-gray-600` is body text whose naive mapping would have shipped a WCAG 1.4.3
failure. The original finding follows.

#### The original finding

**This is a live rendering bug, not a redesign gap, and it is already on `origin/main`.**

The March 2026 DS sync renamed the token scheme but never migrated the files that consumed the old names.
53 custom properties are referenced via `var()` and defined nowhere. Every declaration using one is
invalid at computed-value time, so the browser drops it.

| Old name still in use                                                                                                                               | Count | The DS scheme that replaced it                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----: | -------------------------------------------------------------------------------------------------------------- |
| `--space-{xs,sm,md,base,lg,xl,3xl,4xl}`                                                                                                             |     8 | `--spacing-100…800` (numeric)                                                                                  |
| `--font-size-{2xs,xs,sm,base,lg,xl,2xl}`                                                                                                            |     7 | `--font-size-100…1500` (numeric)                                                                               |
| `--color-gray-{50…800}`                                                                                                                             |     7 | `--color-neutral-*`                                                                                            |
| `--radius-{sm,md,lg,full,pill}`                                                                                                                     |     5 | `--radius-100…800`, `--radius-circle`                                                                          |
| ramp steps that were never added                                                                                                                    |    ~9 | `--color-{error,success,warning}-600`, `--color-neutral-50/150`, `--color-primary-50`, `--spacing-150/250/350` |
| `*-rgb` helpers, `--transition-fast`, `--shadow-lg`, `--font-family-{primary,mono}`, `--color-{dark,primary,primary-dark,text-secondary,brand-600}` |   ~14 | no equivalent — decide per case                                                                                |

**Worst affected, with the visible symptom:**

- `listing-skeleton` (10 dead) — **renders as nothing.** The bars are empty `<div>`s whose only height is
  `height: var(--font-size-base)`; undefined → `auto` → 0px. The shimmer is a `linear-gradient()` built on
  `var(--color-gray-100)`, so the whole `background` is invalid and paints nothing. Users see blank space
  while listings load, on `/search` and `/category/[slug]`.
- `sort-select` (12 dead) — no border, square corners, the chevron data-URI sits top-left over the text,
  and **`.select:focus-visible` sets `outline: 2px solid var(--color-primary)` which is invalid**. Because
  that selector outranks the global `:focus-visible` rule, the control ends up with _no_ focus indicator —
  a WCAG 2.4.7 failure on a real form control.
- `empty-state` (10 dead) and `category-browse` (6 dead) — `/category/[slug]` ships with **zero page
  padding at every width**, because both its padding declarations are invalid.
- **A typo, in 3 files:** `var(--color-primary-400est)` — a find/replace of `--color-forest` that left the
  `est` behind. In `step-intent`, `step-seller-type` and `seller-onboarding-modal`.

**Why nothing caught it:** Sass compiles `var(--anything)` happily — it is a CSS custom property, not a
Sass variable, so there is nothing to resolve at build time. Stylelint has no rule for undefined custom
properties (`.stylelintrc.json` does not add one). The build passes, typecheck passes, and no test asserts
computed styles. Lint, typecheck, format, the 933 tests the suite carried on 2026-09-02 and
`next build` are all green with this in the tree. (The suite is 1,535 tests across 170 files today —
the number is dated on purpose, because the point is what the gates missed back then, not what they
run now.)

**The work:** agree the old→new mapping, add the handful of genuinely missing ramp steps to
`src/styles/variables/`, migrate all 47 files, fix the typo — **and add a stylelint rule that fails the
build on an undefined custom property**, so this cannot silently recur. The rule is the deliverable that
matters most; without it the next rename does exactly this again.

---

### 0a. ~~Primitives that exist but are not DS-aligned (16)~~ **DONE 2026-09-05** — all 16

Every row in the table below had its DS pass. Where a row's gap was closed by taking the DS's shape
and rejecting one of its values, the reason is a row in
[`exceptions.md`](../../design/v1/components/exceptions.md), not an unclosed gap.

**Count corrected 2026-09-04, and it was low in the usual direction.** The heading said **14** while
the table listed **13**. The live-DS structural diff then proved three more are misaligned — Toast most seriously, since it is currently styled as a
_banner_ (a tinted rectangle with a border) where the DS makes it the deliberate opposite, a
solid-filled pill. Input and Toggle are added on the same evidence.

The catalog's Notes column names the gap for each:

| Component                                  | Path                                                   | Gap                                              |
| ------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------ |
| **Button**                                 | `src/components/controls/button`                       | ghost, orange, danger variants; sizes; icon-only |
| **Modal**                                  | `src/components/layout/modal`                          | needs DS alignment                               |
| **Pill** (condition badge, listing status) | `src/components/indicators/pill`                       | condition colour variants; status variant set    |
| Text Link                                  | `src/components/controls/app-link`                     | DS defines more link variants                    |
| Divider                                    | `src/components/layout/divider`                        | labelled variant                                 |
| Date Time Display                          | `src/components/indicators/date-time-display`          | relative / absolute / countdown                  |
| Location Chip (removed 2026-12-28)         | `src/components/indicators/location-chip`              | inline, pill, local-pickup                       |
| Price Display                              | `src/features/listings/components/price-display`       | standard, below-average, price-drop              |
| Inline Banner                              | `src/components/indicators/inline-banner`              | warning, error, info, success                    |
| Error State                                | `src/components/indicators/error-state`                | inline form, page banner, 404                    |
| Social Proof Strip                         | `src/features/editorial/components/social-proof-strip` | stat strip + activity feed                       |
| Price Drop Alert (removed 2026-12-28)      | `src/features/editorial/components/price-drop-alert`   | banner + saved-tab row                           |
| Navigation System                          | `src/components/navigation/`                           | **owned by SP1 — DONE**                          |
| **Toast**                                  | `src/components/indicators/toast`                      | styled as a banner; DS makes it a solid pill     |
| Input                                      | `src/components/controls/input`                        | near-black 1px border where the DS is 1.5px sand |
| Toggle                                     | `src/components/controls/toggle`                       | the only gradient in the system; DS has none     |

### 0b. ~~Catalogued components with no shared implementation (8)~~ **DONE 2026-09-05** — all 8

Rating Display · Seller Card · Condition Track · Accordion · Stepper · Pagination ·
Listing Performance Row · **Skeleton Loader**

Six landed in `f43cee65`; `Stepper` and `Pagination` followed in the component batch.

**2026-12-28:** Seller Card and Condition Track were built here and never adopted by a page; both
were removed (see [Components removed 2026-12-28](#components-removed-2026-12-28)).

**Two of the eight were catalogued wrong, and the errors were in opposite directions:**

- **Pagination did not exist at all.** `placement.md` marked it "Exists" and pointed at
  `src/features/listings/components/infinite-scroll/` — a load-more sentinel, not the DS's Pagination
  molecule, which is four parts: a results counter, a progress bar, a Load more button and auto-load
  on scroll. All four now ship at `src/components/controls/pagination/`; `infinite-scroll/` is deleted.
- **Stepper did not exist either.** It was marked "Exists" pointing at **two private implementations**
  — `create-wizard/wizard-progress.tsx` and `members/components/onboarding/progress-indicator/`.
  Both are deleted into `src/components/layout/stepper/`.

**Skeleton Loader was the worst of these, and it was worse than catalogued.** This spec said "at least
five page components"; the measured figure was **eleven** hand-rolled shimmers plus **three** separate
skeleton components that shared no implementation with each other. All fourteen sites now use
`src/components/indicators/skeleton/`. Verified 2026-09-05: `grep -i shimmer src/` returns five hits,
all of them prose or comments — `dev/components/page.tsx:1747`, `features/dashboard/CLAUDE.md:28-30`
(three) and `components/indicators/skeleton/skeleton.module.scss:11` — and no `*.module.scss` carries
a local skeleton `@keyframes`. No implementation, which is the claim that matters.

Two of those numbers were checked against the repo and both were low, which is the meta-finding of
this whole phase: **the catalog undercounts, consistently in the same direction**, because it was
built from a March snapshot and nothing re-derives it. Treat a catalogued number as "at least N" and
re-measure before planning against it. The token migration would have missed seven files if it had
trusted its own count of 53.

### 0c. ~~Consolidation~~ **DONE 2026-09-05**

Two lightboxes existed — `src/features/listings/components/photo-lightbox` (150 lines, not the 223
this spec claimed) and `src/features/messaging/components/image-lightbox` (176, not 285). The DS
defines one Photo Viewer. Both are deleted into `src/components/layout/photo-viewer/`. The judgement
that made this safe to do early held exactly: one consumer each, so a contained change rather than a
risky one.

**For SP3 (listing detail):** the viewer takes no `title` prop. The consumer builds each photo's `alt`
and the dialog `label` itself.

### 0d. ~~The global anchor reset~~ **DONE 2026-09-04** (`1f58751`)

`a { color: inherit; text-decoration: none; }` now lives in `globals.scss`. All 62 anchors were audited
first: exactly one relied on the browser default, and it moved to `AppLink`. Three measured defects came
out of it — `AppLink`'s `secondary` used `--color-accent-500` as text (2.33:1 on the page), `AppLink` was
`display: flex` rather than inline, and `Button` never reset `text-decoration`.

**One finding settles a recurring argument.** Measured across this palette, no color clears both 4.5:1 on
the sand page background and 3:1 against near-black body text. The two constraints pull in opposite
directions, so for a link inside a run of text the underline is not a preference — it is the only way to
satisfy WCAG 1.4.1. `AppLink` carries it.

### 0e. ~~Repair three form controls that never render their own styles~~ **VERIFIED FIXED 2026-09-05**

`text-area`, `select` and `radio-button` each shipped a `.module.scss` their `index.tsx` never
imported, and each wrote plain string class names against a CSS Module whose names are hashed at build
time. The stylesheet was never bundled, and the strings could not have matched it if it were, so all
three rendered with raw browser defaults. `TextArea` is the listing description field in the sell flow;
`Select` is the saved-address form.

**All three now import their module** — `text-area/index.tsx:4`, `select/index.tsx:5`,
`radio-button/index.tsx:4` — and all three took the full DS form-control pass alongside Input and
Checkbox. This was a repair, not a restyle, and it was the structural blocker behind the 39 raw form
controls still scattered through the app: a call site could not migrate to a primitive that rendered
nothing. That migration is now unblocked and belongs to SP2-SP7.

**The barrel is no longer the blocker.** This section used to say two of the three were missing from
`src/components/controls/index.ts`, so a call site could not `import { Select } from
'@/components/controls'`. All three are exported now — `Select` at `:6`, `Textarea` at `:8`,
`RadioButton` at `:10`. Only the call-site migration remains.

### Exit criteria — status at close, 2026-09-05

| #   | Criterion                                                                                        | Status                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| a   | Every catalogued component either matches the DS or has a written, referenced reason it does not | **Met.** [`docs/design/v1/components/exceptions.md`](../../design/v1/components/exceptions.md) is that register — 108 departures spanning 50 named components and surfaces, each with its ground, its reason and a file:line. It did not exist before 2026-09-05, which meant this criterion was unverifiable by anyone, including the next agent.                                   |
| b   | `/dev/components` renders all of them                                                            | **Owned by SP1 step 8 / item I2**, running in parallel with this write-up. Not claimed here.                                                                                                                                                                                                                                                                                         |
| c   | No page hand-rolls a skeleton                                                                    | **Met and re-measured.** All fourteen sites use the shared `Skeleton`; `grep -i shimmer src/` returns no implementation, and no `*.module.scss` carries a local skeleton `@keyframes`. The re-derivable check is that grep, not the word "shimmer" alone — three survivors got through the first sweep by animating opacity under names containing neither "shimmer" nor a gradient. |

---

## Route coverage — all 30 routes, each owned by exactly one phase

| Phase                                                          | Routes                                                                                                                                                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SP1** Navigation shell + account hub _(complete 2026-09-08)_ | Shell chrome on **every** route; `/dashboard` (account hub); `/dashboard/notifications` (new); `/search` landing (thin — SP2 owns the body)                                                 |
| **Phase 0** Component layer _(complete 2026-09-05)_            | none directly — underpins all of them                                                                                                                                                       |
| **SP2** Home + Browse _(complete 2026-09-09)_                  | `/` · `/search` (results body) · `/category/[slug]` · the **site footer** (shell chrome, previously unowned) · `/terms`, `/privacy` (placeholders — launch blockers) · `/about` (real copy) |
| **SP3** Listing detail + cart _(pass complete 2026-09-09)_     | `/listing/[id]` · `/cart`                                                                                                                                                                   |
| **SP4** Sell flow _(pass complete 2026-09-09)_                 | `/sell` · `/dashboard/listings/new` · `/dashboard/listings/[id]/edit`                                                                                                                       |
| **SP5** Seller + orders _(pass complete 2026-09-09)_           | `/dashboard/listings` · `/dashboard/sales` · `/dashboard/orders` · `/dashboard/payouts` · `/shop/[slug]` · `/dashboard/shop/create` · `/dashboard/shop/settings` · `/dashboard/shop/roles`  |
| **SP6** Inbox + Saved _(pass complete 2026-09-09)_             | `/dashboard/messages` · `/dashboard/messages/[thread_id]` · `/dashboard/watchlist` · `/dashboard/following`                                                                                 |
| **SP7** Profiles + entry _(pass complete 2026-09-09)_          | `/member/[slug]` · `/dashboard/account` · `/dashboard/account/blocked-members` · `/onboarding` · `/auth/reset-password` · `/invite/[token]` · `/shop/transfer/[token]`                      |
| **SP1 step 8**                                                 | `/dev/components` (the showcase)                                                                                                                                                            |

**When you add a route, add it to this table in the same PR.** A route absent from this table is a route
nobody is redesigning.

---

## Owner feedback from the running build — binding requirements for later phases

Recorded verbatim from using the app, 2026-09-02. These are requirements, not suggestions.

### SP2 — search must work in place on `/search`

> _"When I click the search bar why is an entire new modal opening? That's not right. I should just be
> able to type in the field. And why do the search results show up on a different page? They should just
> populate on the search page."_

Both objections are correct, and both describe behaviour SP1 inherited rather than invented — the
full-screen `SearchOverlay` predates this program, and SP1's `BrowseLanding` is a declared stopgap
("SP2 replaces the body; the route contract stays", SP1 design §260).

What SP2 must deliver:

1. **On `/search`, the search field is a real input, not a button that opens an overlay.** A pill that
   opens a second search surface makes sense in the TopBar on other routes, where there is no field on
   the page. On the search page itself it is a redundant hop — the user is already where search lives.
2. **Results populate in place.** Today `/search` renders `BrowseLanding` and `/search?q=` renders a
   completely different `SearchResults` component, so it reads as a page change even though the route is
   the same. Results should appear below the field, with the recents and category tiles giving way to
   them, and the URL still carrying `?q=` so a search stays linkable and shareable.
3. Keep the overlay for the TopBar entry point on other routes; keep the keyboard-safe activation
   (`onClick`, not `onMouseDown`) that SP1's step 3 fixed.

---

## Phase 0 hand-off — line items later phases now own

Phase 0 left these deliberately, either because the file belonged to a route phase or because the
change needs an eye on a live render. Each is concrete enough to schedule. The list below now also
absorbs Phase 0's own `outOfScope` register, which lived only in the gitignored SDD directory and was
therefore owned by nobody — every item was re-checked against the tree on 2026-09-05 before it was
written here.

### SP2 — Home + Browse

**Design spec: [`2026-09-08-redesign-sp2-home-browse-design.md`](./2026-09-08-redesign-sp2-home-browse-design.md)**
— read it before this list. SP2 grew well past the paragraph below at design time: it now also owns the
editorial data layer (a schema migration), the live in-place search rewrite, a compact listing-card
layout, and the site footer.

**The footer was unowned by any phase until 2026-09-08.** It is absent from the app, absent from this
roadmap, and the design system is silent on it — the `ref-footer-cta.png` capture that looks like a
specification is the DS's own marketing page. Its destinations do not exist either: there is no
`/terms`, `/privacy`, `/about`, `/help` or `/contact` route. For a marketplace taking payments through
Stripe, **missing Terms and a Privacy Policy is a launch blocker**, tracked in
`docs/launch-checklist.md`. The route table above enumerates routes that exist, so it could never have
surfaced a route that ought to exist and does not — a limitation worth remembering when using it.

1. **Pass `context="card"` to `PriceDisplay`** on the listing card rather than restyling a price
   inline. The DS's card price rule is implemented and waiting; it has no consumer until this lands.
2. **Switch the home page's listing strip from `<Grid columns={4}>` to `preset="listings"`** (or
   `ListingGrid`). Home currently renders **one** card per row below 768px while browse renders three.
   `src/app/(frontend)/page.tsx`.
3. **Look at a real browse page at 390px before signing off.** Browse, search, category and watchlist
   now render 3 cards per row on a phone where they rendered 2, with an 8px gutter instead of 12px.
   That is the DS's own specification, so it is compliance rather than regression — but a card is now
   ~118px wide and `ListingCard`'s internals were laid out for ~180px. A compact treatment at that
   width is the card owner's call.
4. **Lay out the rebuilt card**, and decide where `LocationChip` reappears now that the seller line has
   taken the one 11px line the DS card has room for. Phase 0 delivered the data, the type, `SellerLine`
   and the swap; the composition (price above title, the 1:1 square photo) is SP2's.
   **Closed 2026-12-28:** `LocationChip` never reappeared on the card and was removed unused.
5. **Join the seller onto the search route.** `src/app/api/listings/search/route.ts` does not, so the
   search grid renders cards with no seller line. Three lines: import `LISTING_CARD_SELECT` and
   `attachSellers` from `@/features/listings/services/listing-seller`, swap the **three**
   `'*, listing_photos(*)'` selects — `route.ts:106`, `:141` and `:175` — and return
   `attachSellers(data)`. Re-check the `textSearch` fallback branch, which builds its own query.
6. **Delete `FeaturedListingCard`'s dead `conditionVariant` prop** or swap the hand-rolled pill for the
   real `ConditionBadge`.

### SP3 — Listing detail + cart

1. `PhotoViewer` takes **no `title` prop** — the consumer builds each photo's `alt` and the dialog
   `label`.
2. **`PhotoGallery` does not accept `listingId` — SP3 has to add the prop first.** An earlier draft
   of this item said the prop path was ready; it is not. `PhotoGalleryProps` is
   `{ photos: ListingPhoto[]; title: string; onPhotoTap: (index: number) => void }`
   (`photo-gallery/index.tsx:14-18`), so `listingId={listing.id}` will not compile today. Once the
   prop exists, moving the heart inside the gallery and deleting the `.watchButtonOverlay` wrapper
   (`listing-detail.tsx:146-148`) **must be one change, not two** — passing the prop while leaving the
   overlay in place reintroduces a double heart.
3. Adopt `SpecTable` and `SellerCard`, neither of which has a production consumer. Both have a single
   call site, so both are contained swaps. `listing-detail.tsx:321-352` hand-rolls the spec table
   (`.specsTable`/`.specRow`/`.specLabel`/`.specValue` — a 13px sentence-case key in a fixed column)
   where the shared `SpecTable` already implements the DS almost exactly. `SellerStrip`
   (`listing-detail.tsx:300`) hand-rolls all three primitives it should compose: a raw `next/image`
   plus an initials span instead of `Avatar`, a bespoke `.shopBadge` instead of `Pill`, a bespoke
   `.newBadge`, and its own `getShopInitials` at `seller-strip/index.tsx:20`.
   **2026-12-28:** the `SellerCard` half of this item is closed the other way. The listing page
   kept `SellerStrip`, nothing ever rendered `SellerCard`, and it was removed unused.
4. **Adopt `LocationChip` on listing detail.** Location renders as a plain spec-table row
   (`listing-detail.tsx:344-350`) with no map pin. `HiLocationMarker` appears in exactly one file in
   the app — `location-chip/index.tsx:35` — so no surface draws a pin today.
   **Closed 2026-12-28:** not adopted; `LocationChip` was removed unused.
5. **`cart-page`'s `.staleBanner` is `InlineBanner`'s `warning` variant retyped**
   (`cart-page.module.scss:165-175`, rendered at `cart-page.tsx:246`): `--color-warning-100` ground,
   `--color-warning-200` border, and no icon. Adopt the shared banner.

### SP4 — Sell flow

The `/sell` fee calculator **is done** at the component layer: the page now renders the shared DS
component and its own copy was deleted.

This section used to hand SP4 two more defects in `sell-page.module.scss` — a raw `font-weight: 700`
and a `--color-neutral-600` subheading under 4.5:1 on the sand page. **Both were fixed before Phase 0
closed.** The file uses `font-weight: var(--font-weight-700)` at `:28` and `:68`, and its subheading is
`color: var(--color-neutral-700)` at `:40`; `--color-neutral-600` does not appear in the file at all.
SP4 has no outstanding line item from Phase 0 here — the `/sell` hero and CTA blocks are still SP4's to
_redesign_, which is a different question from whether they are tokenized.

### SP5 — Seller + orders

1. **`order-detail-panel`'s `.verificationNotice` is another retyped banner**
   (`order-detail-panel.module.scss:192`, rendered at `index.tsx:171`). Adopt `InlineBanner`.
2. **`/dashboard/sales` hand-rolls a third order row** (`.orderRow` at `sales-page.module.scss:134`,
   a 48px thumb) that is neither `OrderCard` nor `ListingRow`. `OrderCard` has exactly one consumer
   today, `orders-page.tsx:66`.
3. **Both seller dashboards ship tab rows with no arrow-key navigation.** `/dashboard/sales`
   (`sales-page.module.scss:46`, `:77`) and `/dashboard/listings`
   (`listings-dashboard.module.scss:53`, `:84`) hand-roll `.tab`/`.tabActive` buttons. The shared
   `Tabs` already implements the full WAI-ARIA roving-focus pattern and has only two consumers, both
   in messaging.

### SP6 — Inbox + Saved

1. **Join the seller onto the watchlist query.** `watchlist-server.ts:79` selects
   `'watched_at, listings(*, listing_photos(*))'`, so the watchlist grid renders cards with no seller
   line. This one needs care rather than a copy-paste: the seller embeds nest **inside** the
   `listings(...)` embed, and `attachSeller` applies to `row.listings`, not to the row.
2. `thread-page.tsx` renders a persistent archived-conversation `InlineBanner` with no `announce`
   prop, so a static banner announces politely on every mount. It should pass `announce="none"`.
3. **`messaging/collapsible-header` is a fifth accordion.** Phase 0 collapsed three into
   `CollapsibleCard` and left this one because it belongs to a route phase. Adopt the `flat` variant
   (`collapsible-card/index.tsx:7`).

### SP7 — Profiles + entry

1. `member/[slug]/page.tsx:176` and `shop/[slug]/page.tsx:152` each render `ListingCard` inside their
   own page-local `styles.listingGrid` rather than `ListingGrid`, so profile and shop pages now
   visibly disagree with browse. Both are a one-line swap.
2. **Four more hand-rolled tinted banners adopt `InlineBanner`**: `login-form.module.scss:1` (the full
   icon-plus-text anatomy — `.banner`, `.bannerError`, `.bannerIcon`, `.bannerIconError`),
   `invite-accept.module.scss:89` and `transfer-accept.module.scss:68` (both `.apiError`), and
   `account.module.scss:347`'s `.dangerPanelOpen .dangerPanelInner` (an `--color-error-100` ground
   with an `--color-error-200` border — `InlineBanner`'s `error` variant retyped).
3. **`account.module.scss:333-347`'s `.dangerPanel` is a fourth accordion** — a
   `grid-template-rows: 0fr → 1fr` disclosure wrapped around the banner in item 2. Adopt
   `CollapsibleCard`'s `flat` variant. Its transition is already on `--duration-300`, so this is a
   composition change, not a token one. The Phase 0 register filed it under SP1, but the route table
   gives `/dashboard/account` to SP7, and the route table wins.

### Adoption debts every page-body phase carries (SP2-SP7)

These are not one phase's work — each route converts its own share as it is rebuilt. A count written
as "roughly" comes from Phase 0's register and wants re-measuring before you plan against it, per this
document's own rule about catalogued numbers; the exact ones were re-derived from the tree on
2026-09-05.

1. **Roughly 50 hand-rolled labeled `<button>` elements across ~30 files** adopt `Button` and
   `AppLink` — `.backLink`, `.cancelLink`, `.saveLink`, `.skipLink`, `.resendLink`, `.forgotLink`,
   `.clearAll`, `.resetButton`, `.showResultsButton`, `.retryBtn`, `.shipBtn`, `.markAllRead`,
   `.btnUpgrade`, `.btnAccept`, `.btnCounter`, `.btnDecline`, `.deleteLink`, `.newMessagePill` and
   about two dozen more private classes. Phase 0 shipped the icon-only variant and the five text-link
   kinds that make the conversion possible; the two unstyled ones on the error boundaries were fixed
   in Phase 0. Re-measure before planning against 50.
2. **The 39 raw form controls outside `src/components/controls`** (19 text-family inputs, 7 selects,
   4 textareas, 5 checkboxes, 4 radios) adopt the shared controls — see §0e, which explains what the
   real blocker was and why it is gone.
3. **18 stylesheets still define their own `.empty*` set** — 41 class definitions across cart,
   blocked-members, following, listings-dashboard, thread-page, messages-page, notifications, orders,
   sales, watchlist, member-profile, shop-page, rating-display, address-list, account-hub,
   hub-activity, payout-history and ownership-transfer-section. A larger duplication than the skeleton
   case and one nobody had counted. The shared component is at `src/components/layout/empty-state/`
   and has four consumers.
4. **Row geometry is unresolved across three phases (SP3/SP5/SP6).** Five independent
   thumbnail+title+price row implementations ship three thumbnail sizes and two radii — `ListingRow`
   (60/80px, `--radius-100`), `OrderCard` (60/80px, written independently), `/dashboard/sales`
   (48px, hand-rolled), `cart-item-card` (80px, `--radius-200`), messaging's `listing-node` (60px).
   Whether they collapse onto one shared row **shell** is a design decision, not a refactor, and it
   spans all three phases. Phase 0 fixed `ListingRow` itself and the two local `formatPrice` copies
   and stopped there. **Decide it once, in SP3, before SP5 and SP6 build on it.**

### Still unowned — assign these before the phase that should carry them starts

This document exists so no surface is unowned, so these two are recorded rather than quietly dropped.

- **`/dev/components`'s own page design** — its hero, section chrome, color-swatch grids, typography
  specimens and principles cards. SP1 step 8 replaces §02 and rewrites the CLAUDE.mds, but it does not
  restyle the page, so the reference page for the design system is the one surface not held to it.
  **Recommend SP1 step 8 absorb it.**
- **`src/features/email/templates/*.ts` hard-code an off-brand `#2563eb` CTA blue** in HTML email —
  9 template files. Outside this program's token rules (inline styles in email, not app surfaces) and
  outside every phase, but it is a live brand inconsistency the never-white sweep surfaced. **Needs an
  owner in the email domain.**

---

## Components removed 2026-12-28

An audit of the test branch `test/home-wide-1800` found twelve built components that no page of
the app rendered. Each was imported only by `/dev/components` (in a section named "Built, not on a
page yet"), by its own tests and, for three, by a barrel re-export that nothing read. The owner
was asked whether to give each a page or delete it, and answered: "delete unused components".

Eleven had never been on a page. The twelfth, RecentlySoldTicker, was on Home (under the hero,
from 2026-09-09) until the wide Home recomposition on that branch dropped the recently-sold
section, which left it with no page either. Bringing that section back means restoring the ticker
and its query, `getRecentSales`.

This document assigns every catalogued component to a phase, so the assignment is closed here
rather than dropped. "Adoption owner" is the phase the catalog
([`placement.md`](../../design/v1/components/placement.md)) named for putting the component on a
page; a dash means the catalog named none.

| Component          | Was at                                                    | Adoption owner | Removed    | Reason                                                                                            |
| ------------------ | --------------------------------------------------------- | -------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| Tooltip            | `src/components/controls/tooltip/`                        | —              | 2026-12-28 | No page rendered it. The condition badge's popover is its own code.                               |
| VerificationBadge  | `src/features/members/components/verification-badge/`     | SP7            | 2026-12-28 | No page rendered it. Member data carries no badge types to show.                                  |
| MemberBadge        | `src/components/indicators/member-badge/`                 | SP7            | 2026-12-28 | No page rendered it. Member data carries no earned badges.                                        |
| LocationChip       | `src/components/indicators/location-chip/`                | SP2 / SP3      | 2026-12-28 | No page rendered it. The card gave its line to the seller; the listing page writes its own place. |
| ConditionTrack     | `src/components/indicators/condition-track/`              | —              | 2026-12-28 | No page rendered it. Listings show condition with `ConditionBadge`.                               |
| SellerCard         | `src/components/layout/seller-card/`                      | SP3 / SP7      | 2026-12-28 | No page rendered it. The listing page kept `SellerStrip`.                                         |
| TrustStatRow       | `src/features/members/components/trust-stat-row/`         | SP7            | 2026-12-28 | No page rendered it. The member profile shows its rating with `RatingDisplay`.                    |
| OfferUI            | `src/features/members/components/offer-ui/`               | SP6            | 2026-12-28 | No page rendered it. Offers run through `OfferBubble` and `OfferSheet` in messaging.              |
| ShippingRateCard   | `src/features/listings/components/shipping-rate-card/`    | SP4            | 2026-12-28 | No page rendered it. Checkout has no choice of carrier rates.                                     |
| CategoryTile       | `src/features/listings/components/category-tile/`         | SP2            | 2026-12-28 | No page rendered it. Home and Browse use the editorial category tiles.                            |
| PriceDropAlert     | `src/features/editorial/components/price-drop-alert/`     | —              | 2026-12-28 | No page rendered it. Home's price-drop row uses `price-drop-card`.                                |
| RecentlySoldTicker | `src/features/editorial/components/recently-sold-ticker/` | —              | 2026-12-28 | Home's recently-sold section was its one page; the wide recomposition dropped that section.       |

Removed with them because nothing else read them: six tokens (`--width-tooltip`,
`--tooltip-padding-block`, `--tooltip-padding-inline`, `--width-ticker-card`, `--film-tile`,
`--text-accent-display`), three barrel exports, the recently-sold query `getRecentSales` with its
`RecentSale` type, and the "Unused" section of `/dev/components`, which now has thirteen sections.
Definition-of-done item 5 (`/dev/components` is an accurate showcase of what actually ships) is
closer for it: every specimen left on that page is something a page renders.

If one of these is wanted later, restore its folder from the commit before the removal and give it
a page in the same change; a component with no page cannot be verified by looking at the app.

---

## Cross-cutting concerns — owned, not assumed

These do not belong to a single phase and are therefore easy to lose. Each phase carries them:

- **Accessibility (WCAG 2.1 AA)** — every phase, per the root `CLAUDE.md` rules. Not a final sweep.
- **Mobile-first** — base styles are mobile styles; never a `max-width` media query. Nessi's users are on
  phones.
- **Empty, loading and error states** — a surface is not redesigned if only its happy path is. Each phase
  redesigns all three for the routes it owns (Phase 0 gives it the Skeleton Loader and Error State to do
  it with).
- **Voice and tone** — `docs/design/v1/voice-and-tone.md`. Copy is design material; redesigning a page
  includes its words.
- **Dark mode / theming** — not in the DS today. Out of scope; the semantic token layer keeps it cheap
  later.

---

## Sequence

```
SP1 ──────────▶ Phase 0 ─────▶ SP2 ─────────▶ SP3 ──▶ SP4 ──▶ SP5 ──▶ SP6 ──▶ SP7
shell + hub     components     home           listing  sell    seller  inbox   profiles
DONE 09-08      DONE 09-05     browse         cart             orders  saved   entry
                               DONE 09-09
```

**SP3 and SP4 have had their first pass; SP5-SP7 have had a cross-cutting one.** What landed on
2026-09-09 after SP2 closed:

- **SP3** — `/listing/[id]` lost a "Buy Now" that was `disabled` on every listing in the app and
  drawn as the primary above a working Add to Cart; its title was set smaller than its price and is
  now serif at the price's size. `/cart`'s guest view showed two anonymous prices and now renders
  the same rows a signed-in shopper sees. Both pages moved onto `Container`.
- **SP4** — `/sell` gained a photographic hero and "How a sale runs", the escrow flow that is the
  product's one real differentiator and was nowhere on the page that exists to sell it. Its fee
  copy is `calculateFee()`'s real numbers. The two listing wizards were audited and found sound —
  0 contrast failures, 0 short tap targets, real care already in their stylesheets.
- **SP5-SP7, cross-cutting** — one `page-title` mixin replaced seven different `<h1>` treatments;
  25 Title Case headings and 17 browser-tab titles became sentence case; the empty states on
  watchlist, orders, following, messages and payouts were rewritten in the voice guide's own
  register; `/shop/[slug]` and `/member/[slug]` joined the shared 1200px column.

**SP5-SP7 page bodies had their pass on 2026-09-09.** What that found, beyond consistency:

- **`/dashboard/orders` had its two halves swapped.** The page is a `3fr 2fr` grid and its `<h1>`
  was simply the first cell, so every item after it shifted one place — the order list rendered in
  the right-hand column at the top and the detail panel in the left column below it. It also
  rendered "Select an order to view details" beside an empty state saying there are no orders.
- **`/dashboard/payouts` instructed sellers to do something impossible.** There is no Stripe
  Connect onboarding route (`src/app/api/stripe/` has `balance` and `payouts` only), so "Connect a
  bank account" was an instruction with nothing behind it. The page says what is true instead.
- **`/dashboard/messages` had five tabs in a 280px panel**, two of them unreachable with no
  scrollbar or fade to say so.
- **The profiles disagreed with each other and with the design system.** The member page centered
  its header over left-aligned sections; both pages put a `--color-neutral-200` gray slab on the
  sand ground; `primary_species` rendered raw, so a stored `largemouth-bass` reached the reader as
  "LARGEMOUTH-BASS".
- **The app had no background.** `globals.scss` painted none, so every page shorter than the
  viewport ended in browser white — more than half the screen on most dashboard routes at 375.

**The measures are mixins now, not per-page decisions.** `page-title` and `section-title` in
`src/styles/mixins/typography.scss`; `dashboard-page` and `dashboard-form-page` in
`src/styles/mixins/layout.scss`. Before them the same `<h1>` rendered at seven sizes and the
dashboard column at four widths, two of which were not tokens.

**What is genuinely left is feature work, not redesign**: the Stripe Connect onboarding route, the
dashboard summary endpoint, browse-by-species, and the Terms and Privacy copy. All four are in
`docs/launch-checklist.md`.

**Three things SP3 inherits, none of them optional:**

- **`FeaturedListingCard` still has no consumer.** Home built its own full-bleed photographic hero
  rather than adopting it, so the card's Phase 0 pass — the stretched-link restructure, the dead
  `conditionVariant` prop — has never rendered anywhere but `/dev/components`. SP3 either adopts it
  on the listing detail page's related-items rail or deletes it. Carrying a redesigned component
  with no surface is how the catalog drifted in the first place.
- **The `ResultsGrid` / compact-card pair is now the shared browse surface**, used by `/search` and
  `/category/[slug]`. Anything SP3 puts on a related-items rail should go through it, not around it.
- **`/listing/[id]` and `/cart` still run full width.** SP2 put `/search` and `/category` in
  `Container`; these two are the last public surfaces that hand-roll their own gutters.

Phase 0 sits between SP1 and SP2 deliberately: SP1 does not depend on it (the shell builds its own
chrome), and everything after SP1 does.

---

## Definition of done for the whole program

1. Every route in the table above matches the DS design, not merely its tokens.
2. Every catalog component is DS-aligned or has a written exception. — **the exceptions live in
   [`docs/design/v1/components/exceptions.md`](../../design/v1/components/exceptions.md), and a
   component is only "done" when it is either absent from that file or present with a file:line.**
3. No page hand-rolls a primitive the component layer provides.
4. Empty, loading and error states are redesigned alongside happy paths.
5. `/dev/components` is an accurate showcase of what actually ships.
6. `pnpm lint && lint:styles && typecheck && format:check && test:run && build` green throughout.

### Two gates now enforce parts of this, because documentation alone did not

Both live in `.stylelintrc.json` and both fail the build:

- **`nessi/no-undefined-custom-properties`** (added `c2faa4b`) — a `var()` the codebase never defines,
  and separately one that only renders because of its fallback. This is what stops the next token
  rename silently dropping 60 declarations the way the March one did.
- **`nessi/no-raw-design-values`** (added 2026-09-05) — a raw `font-weight` numeric or keyword, a raw
  color literal, and a raw `transition`/`animation` duration, in a `*.module.scss`. It began scoped to
  `src/components/`, and an earlier version of this section told each page-body phase to widen the
  `include` list as it cleaned its own routes. **That was reversed the same day:** the rule went to
  `"include": ["src/"]` in one pass for 58 fixes, and `pnpm lint:styles` is clean. There is nothing
  left to widen. Exempt cases are the keyframe periods named in `ignoreAnimations`
  (`spin`, `swim`, `bounce`, `progress-fill`) — a spinner's period is not a transition duration and
  the `--duration-*` ramp tops out at 600ms — plus one written `stylelint-disable` that states its
  reason.

  **Two things this gate does not catch, and both are quiet:**
  1. **Non-module stylesheets are invisible to it.** `stylelint/no-raw-design-values.mjs` runs
     `if (!relative.endsWith('.module.scss')) return;` **before** it consults `include`, so widening
     the scope to `src/` did nothing for anything that is not a CSS Module.
     `src/styles/utilities/typography.scss` carries 9 raw `font-weight` declarations and lints clean.
     If your phase touches a global, utility or `globals.scss`-adjacent stylesheet, the gate is not
     watching — read it yourself.
  2. **A glob in `include` disables the rule outright.** Prefixes are matched with a raw
     `relative.startsWith(prefix)`. `"src/**/*.module.scss"` matches no path, so every file is
     skipped, no violation is ever reported, and the build stays green with the rule effectively off.
     Keep it a literal path prefix.

The lesson both encode: **a rule the build enforces is worth more than a paragraph in a spec.** The
dead tokens sat on `main` through lint, typecheck, the 933 tests the suite carried on 2026-09-02 and
`next build`, all green.

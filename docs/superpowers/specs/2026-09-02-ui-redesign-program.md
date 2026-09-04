# Nessi Total UI Redesign — Program Roadmap

**Status:** Active · **Created:** 2026-09-02 · **Owner:** Alex Holloway

> **The bar, in the project owner's words:** _"Total app UI redesign to be aligned with the design system.
> The design system may not cover every single aspect of the site, and for those, Claude should design
> components to be in alignment with what IS in the design system I provided. This job is not done until
> the entire site looks redesigned, refined, and aligned with the design system."_

This document exists so that **no surface and no component is unowned**. Every route in the app and every
component in the design-system catalogue is assigned to exactly one phase below. If you add a route or a
component, add it here too.

It is a roadmap, not a spec. Each phase gets its own spec (`docs/superpowers/specs/`) and plan
(`docs/superpowers/plans/`) when it starts.

---

## The rule that decides whether something is done

**Tokenized is not redesigned.**

This codebase already has excellent token discipline — roughly 5,786 `var(--…)` uses against 35 raw hex
values in module SCSS — and every page compiles. That is the floor, not the goal. A fully tokenized page
can be the old layout wearing new colours.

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

## Phase 0 — Shared component layer **(THE GAP — this phase exists because nothing owned it)**

**Why it is first-class and why it comes early.** Every page-body phase builds on these primitives. If
Button is missing its DS variants when SP2 rebuilds Home, then Home ships with the old button and has to
be revisited when Button is finally fixed. Rebuilding page bodies on un-redesigned primitives means
touching every page twice. This phase was not in the original decomposition — it is the work every phase
needs and no phase owned, which is exactly the work that never ships.

**Sequencing:** starts as soon as SP1 completes, before SP2. SP1 finishes first only because it is already
in flight and its shell work is independent of these primitives.

Ground truth as of 2026-09-02, resolved from `docs/design/v1/components/placement.md` against the repo
(the catalogue's own Status column is from March and is stale in both directions — 22 components it marks
"New" now exist, and several it marks "Exists" need real work):

### 0z. ~~Revive the dead design tokens~~ **DONE 2026-09-04** (`c2faa4b`)

It was **60 tokens across 52 files**, not 53 across 47 — the count had grown since it was
catalogued. All are migrated, and `nessi/no-undefined-custom-properties` now fails the build on a
`var()` the codebase never defines, and separately on one that only renders because of its fallback.
The mapping and its evidence are in
`.superpowers/sdd/2026-09-04-redesign-phase0-component-layer/0z-token-mapping.md`. Two mappings that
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
computed styles. Lint, typecheck, format, 933 tests and `next build` are all green with this in the tree.

**The work:** agree the old→new mapping, add the handful of genuinely missing ramp steps to
`src/styles/variables/`, migrate all 47 files, fix the typo — **and add a stylelint rule that fails the
build on an undefined custom property**, so this cannot silently recur. The rule is the deliverable that
matters most; without it the next rename does exactly this again.

---

### 0a. Primitives that exist but are not DS-aligned (16)

**Count corrected 2026-09-04.** The heading said 14 while the table listed 13. The live-DS structural
diff then proved three more are misaligned — Toast most seriously, since it is currently styled as a
*banner* (a tinted rectangle with a border) where the DS makes it the deliberate opposite, a
solid-filled pill. Input and Toggle are added on the same evidence.

The catalogue's Notes column names the gap for each:

| Component                                  | Path                                                   | Gap                                              |
| ------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------ |
| **Button**                                 | `src/components/controls/button`                       | ghost, orange, danger variants; sizes; icon-only |
| **Modal**                                  | `src/components/layout/modal`                          | needs DS alignment                               |
| **Pill** (condition badge, listing status) | `src/components/indicators/pill`                       | condition colour variants; status variant set    |
| Text Link                                  | `src/components/controls/app-link`                     | DS defines more link variants                    |
| Divider                                    | `src/components/layout/divider`                        | labelled variant                                 |
| Date Time Display                          | `src/components/indicators/date-time-display`          | relative / absolute / countdown                  |
| Location Chip                              | `src/components/indicators/location-chip`              | inline, pill, local-pickup                       |
| Price Display                              | `src/features/listings/components/price-display`       | standard, below-average, price-drop              |
| Inline Banner                              | `src/components/indicators/inline-banner`              | warning, error, info, success                    |
| Error State                                | `src/components/indicators/error-state`                | inline form, page banner, 404                    |
| Social Proof Strip                         | `src/features/editorial/components/social-proof-strip` | stat strip + activity feed                       |
| Price Drop Alert                           | `src/features/editorial/components/price-drop-alert`   | banner + saved-tab row                           |
| Navigation System                          | `src/components/navigation/`                           | **owned by SP1 — DONE**                          |
| **Toast**                                  | `src/components/indicators/toast`                      | styled as a banner; DS makes it a solid pill     |
| Input                                      | `src/components/controls/input`                        | near-black 1px border where the DS is 1.5px sand |
| Toggle                                     | `src/components/controls/toggle`                       | the only gradient in the system; DS has none     |

### 0b. Catalogued components with no shared implementation (8)

Rating Display · Seller Card · Condition Track · Accordion · Stepper · Pagination ·
Listing Performance Row · **Skeleton Loader**

Skeleton Loader is the worst of these: loading skeletons are currently hand-rolled inside at least five
page components (`category-browse`, `search-results`, `messages-page`, `thread-page`, `following`), so
every one of them is a separate, drifting implementation of the same idea.

### 0c. Consolidation

Two lightboxes exist — `src/features/listings/components/photo-lightbox` and
`src/features/messaging/components/image-lightbox`. The DS defines one Photo Viewer. Consolidate.

### 0d. ~~The global anchor reset~~ **DONE 2026-09-04** (`1f58751`)

`a { color: inherit; text-decoration: none; }` now lives in `globals.scss`. All 62 anchors were audited
first: exactly one relied on the browser default, and it moved to `AppLink`. Three measured defects came
out of it — `AppLink`'s `secondary` used `--color-accent-500` as text (2.33:1 on the page), `AppLink` was
`display: flex` rather than inline, and `Button` never reset `text-decoration`.

**One finding settles a recurring argument.** Measured across this palette, no color clears both 4.5:1 on
the sand page background and 3:1 against near-black body text. The two constraints pull in opposite
directions, so for a link inside a run of text the underline is not a preference — it is the only way to
satisfy WCAG 1.4.1. `AppLink` carries it.

### 0e. Repair three form controls that never render their own styles **(new, 2026-09-04)**

`text-area`, `select` and `radio-button` each ship a `.module.scss` their `index.tsx` never imports, and
each writes plain string class names against a CSS Module whose names are hashed at build time. The
stylesheet is never bundled, and the strings could not match it if it were, so all three render with raw
browser defaults today. `TextArea` is the listing description field in the sell flow; `Select` is the
saved-address form. Their orphaned stylesheets are also the only fully un-tokenized files left in the
repo. This is a repair, not a restyle.

**Exit criteria:** every catalogued component either matches the DS or has a written, referenced reason it
does not; `/dev/components` renders all of them; no page hand-rolls a skeleton.

---

## Route coverage — all 30 routes, each owned by exactly one phase

| Phase                                                             | Routes                                                                                                                                                                                     |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **SP1** Navigation shell + account hub _(in progress, 3/8 steps)_ | Shell chrome on **every** route; `/dashboard` (account hub); `/dashboard/notifications` (new); `/search` landing (thin — SP2 owns the body)                                                |
| **Phase 0** Component layer                                       | none directly — underpins all of them                                                                                                                                                      |
| **SP2** Home + Browse                                             | `/` · `/search` (results body) · `/category/[slug]`                                                                                                                                        |
| **SP3** Listing detail + cart                                     | `/listing/[id]` · `/cart`                                                                                                                                                                  |
| **SP4** Sell flow                                                 | `/sell` · `/dashboard/listings/new` · `/dashboard/listings/[id]/edit`                                                                                                                      |
| **SP5** Seller + orders                                           | `/dashboard/listings` · `/dashboard/sales` · `/dashboard/orders` · `/dashboard/payouts` · `/shop/[slug]` · `/dashboard/shop/create` · `/dashboard/shop/settings` · `/dashboard/shop/roles` |
| **SP6** Inbox + Saved                                             | `/dashboard/messages` · `/dashboard/messages/[thread_id]` · `/dashboard/watchlist` · `/dashboard/following`                                                                                |
| **SP7** Profiles + entry                                          | `/member/[slug]` · `/dashboard/account` · `/dashboard/account/blocked-members` · `/onboarding` · `/auth/reset-password` · `/invite/[token]` · `/shop/transfer/[token]`                     |
| **SP1 step 8**                                                    | `/dev/components` (the showcase)                                                                                                                                                           |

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
SP1 (in progress) ──▶ Phase 0 ──▶ SP2 ──▶ SP3 ──▶ SP4 ──▶ SP5 ──▶ SP6 ──▶ SP7
   shell + hub      components    home     listing   sell    seller   inbox   profiles
                                  browse   cart              orders   saved   entry
```

Phase 0 sits between SP1 and SP2 deliberately: SP1 does not depend on it (the shell builds its own
chrome), and everything after SP1 does.

---

## Definition of done for the whole program

1. Every route in the table above matches the DS design, not merely its tokens.
2. Every catalogue component is DS-aligned or has a written exception.
3. No page hand-rolls a primitive the component layer provides.
4. Empty, loading and error states are redesigned alongside happy paths.
5. `/dev/components` is an accurate showcase of what actually ships.
6. `pnpm lint && lint:styles && typecheck && format:check && test:run && build` green throughout.

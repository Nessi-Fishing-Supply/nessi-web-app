# UI Overhaul SP2 — Home + Browse — Design

**Status:** approved 2026-09-08 · **Phase:** SP2 of the
[UI redesign program](./2026-09-02-ui-redesign-program.md) · **Depends on:** SP1 (shell) and Phase 0
(shared components), both complete.

Routes owned: `/` · `/search` (landing and results) · `/category/[slug]`. Plus the site footer, which
no phase owned before this one.

## Why this spec is larger than the roadmap said

The program spec describes SP2 in a paragraph: the front door and the browse grid. Five decisions
taken at design time made it four times that:

1. Home becomes the **full editorial front door** — all seven editorial components, none of which has
   a production consumer today.
2. Their curated content gets **real schema**, not repo constants.
3. Search is rewritten to filter **live and in place**.
4. The listing card gains a **second layout** for phone density.
5. The **site footer** — unowned by any phase, and absent from the app — lands here.

Recorded so the next reader does not mistake this for scope creep discovered mid-flight. It was
decided up front, with the owner, and the alternatives are in [Decisions](#decisions).

## Goals

- Home matches the design system's _design_, not merely its tokens — layout, density, composition,
  hierarchy. Empty, loading and error states included.
- Search on `/search` happens in the page: a real field, results in place, `?q=` still linkable.
- One results surface shared by search and category, so browse behavior stops being duplicated.
- The listing card works at the DS's 3-up phone grid without clipping or cramping.
- A footer exists on every content route.

## Non-goals

- **No admin UI.** There is no platform-admin role in the schema (`shop_members.role_id` is
  shop-scoped). Inventing one inside a redesign phase would make a permission model a side effect of
  a UI change. Featured flags and maker stories are edited in the Supabase dashboard.
- **No legal copy.** SP2 ships stub routes so footer links resolve; writing Terms and Privacy is
  tracked on the launch checklist as a blocker.
- **Watchlist, member and shop grids** stay with SP6/SP5/SP7. They inherit the rebuilt card for free.
- **No search backend change** beyond joining the seller. Ranking and the `textSearch` fallback are
  untouched.

## Architecture

### Home becomes a server component

Home is `'use client'` today and fetches through `useListings()`, so the front door's content waits on
a client round-trip. The editorial blocks are static-per-request, so they fetch in parallel on the
server and ship as HTML. Only genuinely interactive parts stay client islands: watch buttons, the
species row, the reveal observer.

Each below-fold block sits in its own `<Suspense>` boundary. The fold paints as soon as the featured
listing resolves; a slow `recently sold` query streams in behind it instead of blocking the hero.

### Composition

Above the fold — no animation, no lazy loading:

1. `FeaturedListingCard` — the LCP candidate, image `priority`
2. `SpeciesBrowseRow` — entry into `/search?species=`, which already works

Personalization — signed-in only, each rendered only when non-empty:

3. `PriceDropAlert` — watched items that dropped
4. `RecentlyViewedStrip`, `FollowedSellersStrip` — both already on Home; kept, not replaced

Discovery:

5. The listings grid — `ListingGrid preset="listings"`, fixing CF-47 (Home is `Grid columns={4}`
   today, which renders **one** card per row below `md` while browse renders three)

Trust and editorial — below the fold, each in a `<Suspense>` boundary:

6. `RecentlySoldTicker` · 7. `SocialProofStrip` · 8. `ShopHighlight` · 9. `MakerStoryBlock`

Nine blocks is deliberate and provisional: build it, then decide what to cut with something real to
look at. `SocialProofStrip` is the first candidate; `PriceDropAlert` arguably belongs to SP6.

### Editorial data layer

Two migrations, following the existing convention (timestamped, headed, numbered sections).

`..._add_editorial_content.sql`:

| Change                                                | Purpose                                         |
| ----------------------------------------------------- | ----------------------------------------------- |
| `listings.is_featured BOOLEAN NOT NULL DEFAULT false` | featured pick; partial index on active+featured |
| `shops.is_featured BOOLEAN NOT NULL DEFAULT false`    | highlighted shop                                |
| `shops.tagline TEXT`                                  | ShopHighlight's quote — the seller's own words  |
| `shops.identity_tags TEXT[] NOT NULL DEFAULT '{}'`    | ShopHighlight's tags                            |
| `maker_stories`                                       | the one genuinely authored block                |

`maker_stories`: `id`, `shop_id → shops(id) ON DELETE CASCADE`, `quote`, `narrative`, `author`,
`image_url`, `image_caption`, `is_published`, `sort_order`, `created_at`, `updated_at`.

**RLS:** public `SELECT` where `is_published`; **no public write policy**. Writes are service-role
only, which is what "edit in the dashboard" means and what stops a leaked client key authoring the
front page.

**Cascade note for the feature's CLAUDE.md:** `image_url` currently references existing storage, so
there is nothing new to clean up. **If maker-story images ever become their own upload,
`DELETE /api/auth/delete-account` must gain cleanup for them** — DB triggers cannot reach the Storage
API. This is the trap the root architecture notes already record.

`..._seed_editorial_content.sql`: dummy content so the blocks render. Idempotent, resolves rows **by
lookup rather than hardcoded UUIDs** so it survives a database reset, clearly headed as seed, and safe
to delete as one file.

### Fallback chain

Curation that points at a deleted or sold row is a defect this program has already paid for. Every
block degrades rather than rendering broken or empty:

| Block                 | Primary                                    | Fallback                    | If neither |
| --------------------- | ------------------------------------------ | --------------------------- | ---------- |
| `FeaturedListingCard` | `is_featured AND status='active'`          | most-watched active listing | omitted    |
| `ShopHighlight`       | `is_featured` active shop with a `tagline` | highest-rated active shop   | omitted    |
| `MakerStoryBlock`     | published stories on a live shop           | —                           | omitted    |

A sale, a deletion or an empty flag can never break the front door.

### Search in place

`/search/page.tsx` stays a server component — it keeps `generateMetadata`, the `robots` directive on
filtered views, and the single-character redirect. It stops branching between `BrowseLanding` and
`SearchResults` and renders one client component, `BrowseSearch`. The landing content and the results
become two states of one surface. That branch is the whole reason the route reads as a page change.

- A real `<input type="search">` on this route. `SearchPill` stays everywhere else — it is the right
  affordance in the TopBar where the page has no field, per the owner's standing instruction.
- Live, debounced ~250ms. Empty query shows recents and category tiles; results take over with a
  crossfade, no layout jump, and **focus never leaves the input**.
- Stale responses need no manual cancellation: the query key already includes `q`, so an older term's
  response is simply not the active key's data and cannot paint.
- URL written through the existing `useSearchFilters`, which already uses
  `router.replace(..., { scroll: false })`. **Consequence:** Back from a search leaves `/search`
  rather than stepping back to the landing. Accepted — the alternative pushes history per settled
  search and makes Back walk a search history, which feels like the page fighting you.
- A debounced `role="status"` announces the result count. Live-filtering results are silent to screen
  readers otherwise.

### Shared results surface

`ResultsGrid` — grid, skeleton, empty state, pagination, end message — extracted from `SearchResults`
and consumed by search and `/category/[slug]`, available to Watchlist in SP6. Category becomes a thin
wrapper: heading, chips, `ResultsGrid`. CF-49's copy fix then lands once rather than three times.

### Listing card

Composition moves to the DS order: **1:1 square photo, price, title, seller line**.

**The carousel goes.** Every grid cell currently mounts a Swiper with `Navigation` and `Pagination`
modules, on a card about to be ~114px wide — and it is the component whose min-content width caused
the runaway-grid incident. It becomes a **CSS scroll-snap strip**: `overflow-x: auto` +
`scroll-snap-type: x mandatory` with `next/image` slides. More interaction on touch than Swiper gave
(native momentum, rubber-banding), zero JavaScript, no Swiper CSS in the browse bundle, and it cannot
reproduce the min-content bug because `overflow-x: auto` resolves the scroller's min-content to zero.
Dots are drawn from scroll position in CSS; arrows appear only under
`(hover: hover) and (pointer: fine)`.

**The anchor stops being hijacked.** `onClick` currently calls `preventDefault()` then
`router.push()`, so ⌘-click, ctrl-click and middle-click cannot open a listing in a new tab — on a
browse grid, where opening several listings in tabs is the core behavior. A plain `href` restores it.

**Per-card hover state goes.** `useState` + `onMouseEnter`/`onMouseLeave` exists only to toggle a
class; on a 32-card grid that is 32 state updates per pointer traverse for something `:hover` does
free.

**Compact below `md`** — a `data-density="compact"` variant, not a second component: reduced type
scale, condition rendered as a colored dot with the full label in the accessible name (fixing the
"POOR / FOR PA" clip properly instead of shortening the label set to hide it), seller line to one
truncated row, watch button held at 44×44 because touch targets do not scale.

**Seller line becomes a link (CF-54)** via a stretched-link: the card root becomes an `<article>`, the
title carries the real `<a>` with `::after` covering the card, and the seller name is a sibling `<a>`
at a higher z-index. Valid HTML, two real links, whole surface still clickable — the pattern Phase 0
already applied to `FeaturedListingCard`.

### Footer

`src/components/layout/footer/`, mounted by `AppShell` so it is genuinely global rather than
per-page.

- Brand mark and a one-line positioning statement; a category column; a marketplace column (Browse,
  Sell, How it works); a company/legal column; a closing line.
- Sits above the mobile pill via `--shell-bottom-inset`, or the floating tab bar covers it.
- **Suppressed on `MINIMAL_FLOW` routes** (onboarding, auth, invite, shop transfer) — a footer full of
  exits is wrong inside a sign-up funnel. A route-registry entry, not a per-page conditional.
- Legal links resolve to **stub routes** shipped by this phase rather than pointing at 404s.

## Reveal and lazy loading

- **Fails open.** The hidden state is scoped under an attribute the observer sets on mount
  (`[data-reveal="ready"] .item { opacity: 0 }`). No JS, no attribute, no hidden state, content
  visible. A JS-driven fade that starts at `opacity: 0` is one observer failure from a permanently
  invisible page — the "valid, compiling, invisible at runtime" class this program keeps finding.
- `opacity` + `translateY` only — both composited, zero layout shift.
- Staggered within an entering batch, capped at ~6 items so a long grid does not crawl.
- Durations and easings from `animations.scss`; `globals.scss` already ships a global reduced-motion
  reset covering every element, so no per-component block is needed — only the guarantee that reduced
  motion degrades to _visible_.
- Images: `next/image` lazy by default; `priority` only on the featured hero.

## Testing

- **Mutation-validated.** Every new test proven to fail against the unfixed code. A test that has
  never failed is not evidence.
- **Browser-measured.** `scrollWidth <= clientWidth` at 320/375/390 on all three routes — jsdom has no
  layout engine, which is how the runaway grid hid.
- **Contrast computed, not eyeballed**, on every new surface. The featured hero puts text over a
  seller's uploaded photo, so it is held to the Phase 0 standard: it must pass against a **pure white
  photograph**.
- The reveal verified with JavaScript disabled, proving it fails open.
- ⌘-click on a card opens a new tab; the seller link resolves to `/member/{slug}` or `/shop/{slug}`;
  the condition label survives in the accessible name at compact density.
- `/dev/components` updated so the editorial blocks render from the real fallback-aware data path
  rather than mock props.

## Risks

| Risk                                                    | Mitigation                                                                                |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Nine blocks reads as a brochure, not a marketplace      | Build then subtract, with a real page to judge. `SocialProofStrip` cut first.             |
| Seeded content looks like a real listing and confuses   | Seed is one clearly-headed file, resolved by lookup, deletable in one step.               |
| Live search costs a request per settled keystroke       | 250ms debounce; existing query cache dedupes; no manual sequencing to get wrong.          |
| Compact card is a second layout to maintain             | One component, one `data-density` attribute — not a fork.                                 |
| Footer stubs ship and the legal copy never gets written | Launch-checklist entry marked a blocker, not a nice-to-have.                              |
| Removing Swiper regresses desktop photo browsing        | Arrows retained under `(hover: hover) and (pointer: fine)`; listing detail is unaffected. |

## Decisions

Resolved with the owner at design time, 2026-09-08.

| Question                      | Ruling                                                | Rejected                                                                |
| ----------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- |
| What is Home?                 | Full editorial front door, all seven blocks           | Data-backed subset; discovery-first; grid-only                          |
| Where does curated copy live? | Real schema + seed                                    | Derive-and-constants; all-constants; shop-owned fields only             |
| Who edits it?                 | Supabase dashboard; no admin UI in SP2                | Build an admin page (invents a permission model as a side effect)       |
| Search feel                   | Live as you type, debounced, in place                 | Submit-to-search; live suggestions with submit-only results             |
| Phone grid density            | 3-up per the DS, with a real compact card below `md`  | 2-up phones (a DS deviation); shorten condition labels to hide the clip |
| Footer owner                  | SP2, as shell chrome                                  | Its own mini-phase; defer to SP7                                        |
| Sequencing                    | Dependency order — card, data, Home, search, category | Route-by-route (card leaks into Home anyway); one flag, ship at the end |

## Sequence

1. **Card + grid foundations** — compact density, scroll-snap photos, stretched-link, anchor fix.
   Everything else consumes this, and SP5/SP6/SP7 inherit it.
2. **Editorial data layer** — migrations, RLS, seed, services, fallback chain. No UI.
3. **Home** — compose the nine blocks, server component, Suspense boundaries, reveal.
4. **Search** — `BrowseSearch`, `ResultsGrid`, seller join (CF-48), the `1000`→`lg` fix, copy (CF-49).
5. **Category + footer** — thin wrapper on `ResultsGrid`; footer in `AppShell`; stub routes;
   launch-checklist entry.

Stages 1 and 2 are invisible — no page looks different until stage 3.

## Carry-forward items closed by this phase

CF-46 (3-up at 390px), CF-47 (Home's grid), CF-48 (seller join on search), CF-49 (end-message copy),
CF-50 (saved-heart on the card), CF-51 (`FeaturedListingCard`'s dead `conditionVariant`), CF-52
(editorial test coverage), CF-53 (ShopHighlight CTA copy), CF-54 (seller-line link).

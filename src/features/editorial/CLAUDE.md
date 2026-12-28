# Editorial Feature

## Overview

Discovery and editorial content — shop highlights, maker stories, featured listings, social proof and
the price-drop and recently-sold strips.

**Two components, both live** (`shop-highlight`, `maker-story-block`). Four became two on
2026-12-28, when `recently-sold-ticker` and `price-drop-alert` were deleted with the other
components no page rendered (`docs/design/v1/components/placement.md`, "Removed 2026-12-28").

Seven had become four on 2026-09-09: three were retired, not
because they were unfinished but because each had been through its Phase 0 pass and had no surface
left to render on. Carrying a redesigned component with no consumer is how the March catalog drifted
in the first place. Git has all three if a surface ever wants one back.

| Component                   | Status                            | Why                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `shop-highlight`            | **Live** — Home, "Shop in focus"  | —                                                                                                                                                                                                                                                                                                                                                      |
| `maker-story-block`         | **Live** — Home, "From the Bench" | —                                                                                                                                                                                                                                                                                                                                                      |
| ~~`recently-sold-ticker`~~  | **Removed 2026-12-28**            | Was live on Home, under the hero, from 2026-09-09. The wide Home recomposition dropped the recently-sold section, which left it with no page, and the owner's call on components no page renders was "delete unused components". `getRecentSales` and the `RecentSale` type went with it.                                                              |
| ~~`price-drop-alert`~~      | **Removed 2026-12-28**            | SP6 was to adopt it on Saved and never did; no page rendered it. Same owner decision. Home's price-drop row is `price-drop-card`, which stays.                                                                                                                                                                                                         |
| ~~`featured-listing-card`~~ | **Retired 2026-09-09**            | Home built `HomeHero`, a full-bleed photographic plate, rather than adopting it, and nothing else wants a 16:9 hero card. It was the last component in the app waiting on a surface that no phase was going to build.                                                                                                                                  |
| ~~`social-proof-strip`~~    | **Retired 2026-09-09**            | Both variants are decided-no. The owner cut `stats` from Home on 2026-09-08 — with real data it read "7 gear listed, 3 anglers", and a small true number is anti-proof. `activity` broadcasts a named person, their town, what they sold and for how much; the ticker makes the same point about the ITEM.                                             |
| ~~`species-browse-row`~~    | **Retired 2026-09-09**            | It filtered into `?species=`, which **cannot filter**: `primary_species` is a column on `members` (an angler's own interests), not on `listings`, and `api/listings/search/route.ts` says so at its top — "species and listing_type are accepted but no-op (columns don't exist yet)". Browse-by-species is a schema feature, in the launch checklist. |

## Components

- `shop-highlight/` — Shop hero card with preview grid
- `maker-story-block/` — Pull quote + narrative editorial block

Removed (git has them): `featured-listing-card/`, `species-browse-row/` and `social-proof-strip/`
on 2026-09-09; `price-drop-alert/` and `recently-sold-ticker/` on 2026-12-28.

## What Phase 0 changed here, and what must not be undone

Each of these is recorded in `docs/design/v1/components/exceptions.md`. Read that before "aligning"
anything in this directory to the DS.

- **`featured-listing-card` is no longer one enclosing `<a>`.** The watch `<button>` was nested inside
  the card's anchor — invalid HTML, and it leaves assistive tech guessing which control is being
  activated. The **title** now carries the `Link` and its `::after` is the hit area; the watch button
  sits above it at a higher z-index. Do not collapse it back into a single wrapping anchor.
  Its `conditionVariant` prop is **dead** — the stylesheet has no `.conditionX` classes, so
  `styles['condition' + variant]` resolved to `undefined` and emitted a literal `"undefined"` class.
  The class is now only appended when it exists. SP2 should delete the prop or swap the hand-rolled
  pill for the real `ConditionBadge`.
- **`featured-listing-card` and `shop-highlight` keep literal `rgb()` values** for their gradient
  scrims, frosted-glass fills and white-with-alpha text. They composite against **arbitrary listing
  photography**, not against a palette color, and no alpha ramp is tokenized. A token sweep must leave
  them alone. The condition pill's raw `rgb(0 0 0 / 50%)` **was** replaced with `var(--scrim)`, which
  is the same value under a token.
- **Orange is a fill, never text.** `shop-highlight`'s rating star moved to `--color-accent-700` and
  its SHOP badge from white-on-accent-500 (3.03:1 at 10px uppercase) to an accent-100 chip with
  accent-800 ink (6.28:1). `--color-accent-500` clears 4.5:1 on no surface in this palette.
- **`social-proof-strip`'s stat value is 17px** (`--font-size-800`) where the DS says 18px. The type
  ramp has no 18px step and the token files are frozen.
- **`species-browse-row`'s emoji is `--font-size-1100`** (24px) where the raw value was 26px. The fixed
  non-responsive steps around it are 22px and 32px, and 24px does not resize at the md breakpoint the
  way `--font-size-1200`/`-1300` would.
- **Both ambient pulse dots** (`social-proof-strip`, `recently-sold-ticker`) run
  `var(--duration-500) var(--easing-out) infinite alternate` with `from`/`to` keyframes, replacing a
  raw `2s`. The duration ramp tops out at 600ms; `alternate` gives a 1.2s round trip. This is the same
  idiom the shared `Skeleton` uses, so the system's ambient loops all read the same.
- **`price-drop-alert` gained an optional `href`.** With it the saved row renders as a `Link` with a
  44px min-height and a focus ring; without it, inert. It is optional rather than required because the
  showcase's saved-row usage passes none.
- **Borders on the activity strip and the sold ticker are `var(--surface-sunken)`**, not raw
  `--color-surface-300`/`-400`. The semantic layer names no border alias, and `--surface-sunken`
  resolves to `--color-surface-400` — the same value the shared `Divider` paints its rules with.

## Testing note

Five of the seven test files were outside the Phase 0 item's ownership and were not extended. The
featured card's stretched-link restructure in particular deserves a test asserting the watch button is
**not** inside the anchor. All five pass unchanged.

## Data layer (SP2)

`services/editorial.ts` is server-only and feeds Home's blocks. Two rules hold for every function
in it:

1. **Every block degrades.** A flagged listing that has since sold falls through to a rule
   (most-watched active listing); a rule that finds nothing returns `null`. A block renders or it is
   absent — it is never broken. Curation pointing at a deleted row is a defect this program has
   already paid for.
2. **Nothing throws.** Home composes nine blocks; one failing query must not take the front door
   down, so each function catches and returns its empty value.

| Function             | Primary                                      | Fallback                    | If neither |
| -------------------- | -------------------------------------------- | --------------------------- | ---------- |
| `getFeaturedListing` | `is_featured AND status='active'`            | most-watched active listing | `null`     |
| `getHighlightShop`   | `is_featured` active shop **with a tagline** | highest-rated shop with one | `null`     |
| `getMakerStories`    | published stories on an active shop          | —                           | `[]`       |

`FeaturedListing.derived` records which branch answered, so "why is this on the front page?" has an
answer.

### Two things to know before changing this

- **`getRecentSales` was removed on 2026-12-28 with `RecentlySoldTicker`; the policy it relied on
  stays.** The rest of this item is the record of that policy, which the sold listing page still
  uses. The listings SELECT policy reads
  `status IN ('active','reserved','sold')`
  (`supabase/migrations/20260909000000_sold_listings_publicly_readable.sql`). The app had always
  intended this — `GET /api/listings/[id]` and `/listing/[id]/page.tsx` both let `status === 'sold'`
  through, and both branches were dead code while RLS withheld the row.

  **What it newly exposes is exactly two facts: that a listing sold, and when.** Every other column
  was public for the whole time it was active. It does **not** expose the buyer or the amount paid:
  that lives on `orders`, and `listings.price_cents` is the ASKING price, which an accepted offer
  may have undercut. Anything built on this may say "listed at $X, sold" and must never say "sold
  for $X" — which is why `RecentlySoldTicker` prints "asked" under the figure rather than leaving a
  bare number under a "Recently Sold" heading to be misread.

- **There is deliberately no stats query, and there never will be.** `SocialProofStrip` is gone
  (see the table above). Its `stats` variant was cut by the owner on 2026-09-08 — "7 gear listed, 3
  anglers" is anti-proof. Its `activity` variant became possible when sold listings opened up, and
  was still declined: it broadcasts a named seller, their town, their item and their price in one
  sentence. `RecentlySoldTicker` makes the same point naming the ITEM instead of the person, and
  that is the version that shipped.
- **`shops.tagline` is the shop's own words**, written by its owner. A shop without one is skipped
  rather than given copy written about it, which is why the tagline filter is in both branches.

### Editing the content

There is no admin UI, and no platform-admin role exists in the schema. Featured flags and maker
stories are set in the Supabase dashboard. `maker_stories` has a public SELECT policy for published
rows and **no write policy at all**, so writes are service-role only — a leaked publishable key
cannot author the front page.

`image_url` currently references existing storage objects. **If maker-story images ever become their
own upload, `DELETE /api/auth/delete-account` must gain cleanup for them** — database triggers
cannot reach the Storage API.

## Future

- `hooks/use-editorial.ts` — Tanstack Query hooks, if any block ever needs client-side refresh

# Editorial Feature

## Overview

Discovery and editorial content — shop highlights, maker stories, featured listings, social proof and
the price-drop and recently-sold strips.

**Two of the seven now render in production; five still have exactly one importer,
`/dev/components`.** Every one of them had its DS pass in Phase 0, so this is adoption work, not a
design gap. Where each stands after SP2 (2026-09-09):

| Component               | On screen?                       | What it is waiting for                                                                                                                                                              |
| ----------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shop-highlight`        | **Yes** — Home, "Shop in focus"  | —                                                                                                                                                                                   |
| `maker-story-block`     | **Yes** — Home, "From the bench" | —                                                                                                                                                                                   |
| `featured-listing-card` | No                               | **Nothing. It has no owner.** Home built `HomeHero`, a full-bleed photographic plate, rather than adopting it. SP3 either puts it on the listing page's related rail or deletes it. |
| `social-proof-strip`    | No                               | Its `stats` variant was cut from Home on 2026-09-08 (see below); its `activity` variant needs sold listings, which RLS does not expose.                                             |
| `species-browse-row`    | No                               | Superseded on both surfaces that would have used it — Home and `/search` both run `CategoryTiles` instead. Decide whether it survives.                                              |
| `price-drop-alert`      | No                               | SP6 (Saved).                                                                                                                                                                        |
| `recently-sold-ticker`  | No                               | Sold listings, which RLS does not expose. An owner ruling on seller privacy, not a query to fix.                                                                                    |

For the five: the showcase is the only place you will see your change, and the showcase is not a
real listing photo.

## Components

- `shop-highlight/` — Shop hero card with preview grid
- `maker-story-block/` — Pull quote + narrative editorial block
- `featured-listing-card/` — 16:9 hero listing card
- `species-browse-row/` — Horizontal scroll species selector
- `social-proof-strip/` — Stats strip or activity feed
- `price-drop-alert/` — Price drop banner or saved-tab row
- `recently-sold-ticker/` — Auto-scrolling transaction feed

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
| `getRecentSales`     | sold listings                                | —                           | `[]`       |

`FeaturedListing.derived` records which branch answered, so "why is this on the front page?" has an
answer.

### Two things to know before changing this

- **`getRecentSales` returns `[]` today and that is correct.** The listings RLS policy is
  `status IN ('active','reserved') OR you own it`, so sold listings are not publicly readable and
  `RecentlySoldTicker` does not render. Exposing them is a product decision about seller privacy —
  what someone sold and for how much — not a query to fix. Do not reach for the admin client to
  route around a policy that was written deliberately.
- **There is deliberately no stats query.** `SocialProofStrip`'s `stats` variant was on Home and
  came off on 2026-09-08: with real data it read "7 gear listed, 3 anglers", and small true numbers
  are anti-proof — worse for trust than saying nothing. Its `activity` variant ("someone in
  Nashville just sold…") would be the right social proof, but it needs sold listings, which RLS
  does not expose. Revisit when that ruling lands, not before.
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

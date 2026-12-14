# Performance and image audit — 2026-12-03

Scope: the owner's three asks — (a) consistent load-in motion on cards, (b) an image loading strategy
(priority above the fold, lazy below), (c) a baseline for FCP, LCP, INP and CLS with the changes that
move them most. This is an audit: nothing under `src/` was changed. Scripts and raw results live in
`audit-captures/perf/` (git-ignored); every number below can be regenerated from them.

Measured against a production build (`next start`, BUILD_ID `hstgiAmwWk3xE-_ae4vmkThu`, built
14:14 today, so it predates commit `8c5da902`) on http://localhost:3001, with the local Supabase
stack and the dense audit seed. Read "Method and limits" before quoting any number.

## Summary

### Grades per page (lab, median of five cold loads)

Phone = 390×844 at DPR 3, Slow 4G (562.5 ms RTT, 1.44 Mbps down) and 4× CPU throttling, through
CDP. Desktop = 1440×900 at DPR 2, no throttling. Targets: FCP ≤ 1.8 s, LCP ≤ 2.5 s, INP ≤ 200 ms,
CLS ≤ 0.1. **Good** / _needs work_ / **POOR** (the Web Vitals bands: LCP poor > 4 s, CLS poor > 0.25,
FCP poor > 3 s, INP poor > 500 ms). Interaction latency is graded separately in section 3.3, because
it is per interaction, not per page.

| Page                        | Phone FCP | Phone LCP (element)                    | Phone CLS     | Phone TBT | Desktop LCP | Desktop CLS (worst of 5) |
| --------------------------- | --------- | -------------------------------------- | ------------- | --------- | ----------- | ------------------------ |
| Home `/`                    | _1.90 s_  | _2.33 s_ (hero photo) — **Good**       | **0.000**     | 115 ms    | 0.36 s      | _0.102_ (0.102)          |
| Search `/search?q=reel`     | _1.91 s_  | **POOR 6.96 s** (first card photo)     | **0.000**     | 78 ms     | 0.18 s      | 0.000 (0.032)            |
| Category `/category/reels`  | _1.90 s_  | **2.22 s** (category hero)             | **POOR 0.28** | 39 ms     | 0.04 s      | 0.000 (0.063)            |
| Listing (7 photos)          | _2.24 s_  | _3.30 s_ (gallery photo 1)             | **POOR 0.32** | 49 ms     | 0.06 s      | 0.000 (_0.176_)          |
| Shop `/shop/osprey-tackle`  | _2.14 s_  | _3.69 s_ (hero banner)                 | **0.000**     | 85 ms     | 0.06 s      | 0.000 (_0.178_)          |
| Member `/member/dana-…`     | _2.14 s_  | **2.34 s** (first card photo)          | **0.000**     | 84 ms     | 0.15 s      | 0.073 (0.073)            |
| Cart (signed in)            | _1.95 s_  | **POOR 6.21 s** (seller name text)     | **0.000**     | 50 ms     | 0.32 s      | 0.075 (0.075)            |
| Checkout step 1             | _1.94 s_  | **POOR 5.71 s** (summary note text)    | **0.000**     | 38 ms     | 0.26 s      | 0.000                    |
| Orders `/dashboard/orders`  | _2.14 s_  | **POOR 4.82 s** (the `<h1>`)           | **0.000**     | 33 ms     | 0.17 s      | 0.000                    |
| Inbox `/dashboard/messages` | _1.86 s_  | **POOR 5.67 s** (first thread preview) | **0.000**¹    | 34 ms     | 0.13 s      | 0.000¹                   |
| Account hub `/dashboard`    | _1.91 s_  | **POOR 6.43 s** (hub "next" card)      | **POOR 0.69** | 49 ms     | 0.30 s      | **POOR 0.167**           |

¹ Small horizontal shifts in the Conversation-types tabs on every load (counts arriving), below 0.01.

Read the table this way: **every server-rendered guest page is within ~0.5 s of the LCP target on a
throttled phone, and every signed-in page and the search results are 2–4.5 s over it**, because their
content is fetched by the browser after hydration. FCP sits at 1.9–2.2 s everywhere, just over the
target; on this profile most of that is round trips, not work (section 3.2). Long tasks are short
(TBT 33–115 ms, longest task ≤ 107 ms at 4× CPU), so the main thread is not the bottleneck on load.
Every measured interaction is within the INP target (worst: opening the filter sheet, 160 ms
median on the throttled phone; section 3.3). CLS has one shared cause (the footer painting into the first viewport while content loads) plus two
local ones (the Home hero placeholder on desktop and the account hub's placeholder).

### The ten changes that would move the metrics most

| #   | Change                                                                                                                                                                                                                          | Expected effect (phone lab)                                                                                           | Size |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---- |
| 1   | **P-1** Server-render the first page of search and category results (query on the server, hand it to `useSearchListingsInfinite` as `initialData` or through a `HydrationBoundary`).                                            | Search LCP 6.96 s → ~2.4 s (the card photo becomes discoverable in the HTML and preloadable).                         | M    |
| 2   | **P-2** Give signed-in pages the user on the first render: pass the server-verified user into `AuthProvider`, and prefetch each page's primary query on the server (cart, orders, inbox, hub).                                  | Cart, checkout, orders, inbox, hub LCP 4.8–6.4 s → ~2.3–3 s; removes 2–3 serial round trips.                          | L    |
| 3   | **P-3** Reserve the first viewport for `main#main-content` (`min-height` of the viewport less the top bar) so the footer never paints above the fold while a page loads.                                                        | Category CLS 0.28 → 0, listing 0.32 → 0, member/cart/search desktop 0.03–0.08 → 0.                                    | S    |
| 4   | **P-4** Account hub: a skeleton with the hub's real geometry, and the hub laid out from one summary response instead of 16 query hooks resolving in turn.                                                                       | Hub CLS 0.69 (phone) / 0.17 (desktop) → < 0.05.                                                                       | M    |
| 5   | **P-5** One priority image per page. Remove `priority` from `ListingScrollStrip` (every strip), `ShopHighlight`, the member avatar, and the second shop/member card; give the one LCP image `preload` + `fetchPriority="high"`. | Shop LCP 3.69 s → ~2.8 s (4 equal-priority preloads today); 1–3 fewer competing requests on Home, listing, cart, hub. | S    |
| 6   | **P-6** Listing-card photo strips: render only the first photo until the strip is touched, hovered, focused or scrolled.                                                                                                        | 15 of 19 image requests at load on phone search results are photos nobody can see; Home 32.                           | S    |
| 7   | **P-7** Correct `sizes` per context and tune `images` in `next.config.mjs` (`deviceSizes`, `imageSizes`, `minimumCacheTTL`, versioned avatar URLs).                                                                             | Card photos ~40–60 % fewer bytes on phone and desktop; fewer optimizer transformations billed.                        | S    |
| 8   | **P-8** Home hero: a fallback with the hero's responsive height (or no `Suspense` around the LCP block).                                                                                                                        | Home desktop CLS 0.10 → 0.                                                                                            | S    |
| 9   | **P-9** Split the shell: `next/dynamic` for the auth dialogs, search overlay, context sheet, photo viewer and offer/ship dialogs; make `listing-detail.tsx` a server component with client islands; drop Swiper.                | Shared first-load JS ~285 KB gz → ~200 KB; less hydration on every page; protects INP.                                | L    |
| 10  | **P-10** Stop prefetching every link in the viewport on load (footer, tab bar): 9–20 RSC prefetches per page load today.                                                                                                        | Frees 15–28 KB and 9–20 requests of contention during LCP on Slow 4G; fewer function invocations.                     | S    |

The card-motion decision (section 1) is not in this list because it is about consistency, but its
recommendation also removes a hidden-content gap and a reduced-motion bug.

## Status as of 2026-12-03

**Status: implementation in progress.** None of the ten recommendations (P-1 to P-10) or the card
animation and image loading decisions has been committed yet. The numbers below are lab numbers from a
build that predates `8c5da902`, and real-device performance has not been measured.

## 1. Card load-in animations

### 1.1 What exists today (by code)

There is exactly **one** entrance mechanism in the app: `Reveal` (`src/components/layout/reveal/`).
It fades and lifts its children (`opacity 0 → 1`, `translateY(16px) → 0`, 450 ms `--duration-400`,
`--easing-out`) when they scroll into view, with a per-item delay of `index × 100 ms` capped at 600 ms.
It is fail-open (no JS → no hidden state) and skips anything already on screen at mount. It is used in
three places, all on Home. Every other card surface has no entrance at all; it either arrives with the
HTML or replaces a breathing skeleton the moment its query resolves.

| Surface                                            | Card                                  | Rendered         | Entrance                                              | Placeholder while loading                               | Image fade / blur |
| -------------------------------------------------- | ------------------------------------- | ---------------- | ----------------------------------------------------- | ------------------------------------------------------- | ----------------- |
| Home — hero                                        | `HomeHero`                            | server, streamed | none                                                  | `Skeleton` 26rem (hero is 32rem from `md`: shifts, P-8) | none              |
| Home — Just listed grid (12)                       | `ListingCard` compact                 | server, streamed | **`Reveal` per card, intersection, stagger 0–600 ms** | `Skeleton` 24rem                                        | none              |
| Home — Recently sold ticker                        | ticker rows                           | server, streamed | none (ambient `pulse-sale` dot, 6 cycles)             | none (`fallback={null}`)                                | none              |
| Home — Price drops / Most watched / Under $50 rows | `ListingCard`                         | server, streamed | none                                                  | none (`fallback={null}`, pops in)                       | none              |
| Home — From sellers you follow, Recently viewed    | `ListingCard` in `ListingScrollStrip` | client fetch     | none                                                  | 4 skeleton cards                                        | none              |
| Home — Shop highlight, Maker story                 | editorial blocks                      | server, streamed | **`Reveal` on the whole block**                       | none                                                    | none              |
| Home — Shop by category                            | category tiles                        | server, streamed | none                                                  | `Skeleton` 10rem                                        | none (hover zoom) |
| Search landing — category tiles                    | `CategoryTiles` compact               | server           | none                                                  | —                                                       | none              |
| Search / category results                          | `ListingCard`                         | client fetch     | none                                                  | `ListingSkeleton` ×8, then ×4 per "load more"           | none              |
| Shop page, member page grids                       | `ListingCard`                         | server           | none                                                  | route `loading.tsx` (generic `RouteLoading`)            | none              |
| Listing — Similar listings, More from seller       | `ListingCard` in strip                | client fetch     | none                                                  | 4 skeleton cards each                                   | none              |
| Saved `/dashboard/watchlist`                       | `ListingCard` compact                 | client fetch     | none                                                  | `ListingSkeleton` ×8                                    | none              |
| Cart — Recently viewed, Recommendations            | `ListingCard` in strip                | client fetch     | none                                                  | 4 skeleton cards each                                   | none              |
| Account hub — Recently viewed, sales/orders tiles  | `ListingCard`, hub tiles              | client fetch     | none                                                  | `HubSkeleton` (wrong geometry, P-4)                     | none              |
| Orders list                                        | `OrderCard` rows                      | client fetch     | none                                                  | `OrderCardSkeleton` ×4                                  | none              |
| Every `WatchButton` on a card (signed in)          | —                                     | —                | 180 ms opacity transition when saved-state ids arrive | —                                                       | —                 |

### 1.2 What it looks like (by observation)

`audit-captures/perf/motion.mjs` recorded every CSS animation and transition that started
(`document.getAnimations()` every frame) on first load, while scrolling in 80 %-viewport steps, on a
client navigation from Home to a listing, and on the browser Back button, at 390 and 1440. Bursts of
screenshots (0/150/300/450 ms after each scroll step) are in
`audit-captures/perf/results/motion-shots/`.

- **Only Home's "Just listed" grid and its two editorial blocks animate on scroll.** Nothing else in
  the app has an entrance, at either width. This is the inconsistency the owner saw.
- **The stagger opens a visible gap.** 150 ms after a fast scroll into the grid on a phone, the top
  two cards are in and the rest of the viewport is blank page background
  (`motion-shots/mobile-home-step2-150ms.png`); six cards wait the full 600 ms before starting, so the
  last row completes ~1.05 s after it scrolled into view.
- **It re-runs on Back.** After Home → listing → Back, 8 of the 14 `Reveal` wrappers were back in
  their hidden `ready` state and animated again on scroll, and the hero, listings and category
  skeletons breathed again (Home is dynamic, so Back re-renders it; `Reveal` keeps its state in
  `useState`, which resets on remount).
- **Reduced motion still waits.** With `prefers-reduced-motion: reduce`, the global reset in
  `globals.scss` shortens `transition-duration` to 0.01 ms but leaves `transition-delay` alone, so six
  cards still appear 600 ms late, all at once — a pop rather than a fade. Recorded:
  `opacity 0.01ms delay 600ms` ×6.
- **No surface fades its photo in.** A photo appears as soon as it decodes on top of the card's
  `--surface-sunken` frame. With strips and grids that load from the client, the visible sequence is
  breathing skeleton → card with a sunken square → photo snaps in.
- **LCP is unaffected today**: on a phone the grid is below the fold; on desktop the hero is the LCP
  element. A `Reveal`-wrapped card that _did_ start above the fold would be skipped (it measures
  before paint), so the current code does not delay LCP. It does hide server-rendered content after
  hydration (`ready` is set on mount for everything below the fold), so the cards a search engine and
  a no-JS user see are hidden from a JS user until they scroll.

### 1.3 The one behavior to adopt

**Cards do not enter. Their photos do.** Every card in the app renders in place with no movement, no
stagger and no scroll trigger; the only load-in motion is the card's photo fading from the card's
sunken frame to the image when the image's bytes arrive (opacity only, `--duration-300`,
`--easing-out`), and never for an image that is already decoded, already cached, or the page's
priority image.

Why this and not "stagger every grid":

- The design system's motion section says "purposeful, quick, no flourish" and reserves the 600 ms
  step for "photo cross-fade"; it names no list or card entrance anywhere. A photo fade is the one
  card motion the DS describes.
- It cannot delay LCP: the priority image is excluded, so it paints the frame it decodes.
- It cannot shift layout: opacity only; the frame (`aspect-ratio: 1` and the sunken fill) is already
  reserved by the card.
- It cannot re-run on Back or on a re-render: an image that is `complete` when the component attaches
  (bfcache, HTTP cache, router cache) is shown at full opacity with no transition.
- It is the same on every surface regardless of how the data arrived (server HTML, client query,
  infinite scroll page two), which a scroll-triggered entrance cannot be: client-fetched strips would
  need their own trigger, and server-rendered grids get hidden after hydration.
- Reduced motion: opacity transition with no delay; the global reset makes it instant.

**Implementation**

1. Add `src/components/media/card-photo/index.tsx` (client): a thin wrapper over `next/image` that
   owns the fade. State is `'idle' | 'pending' | 'loaded'`, starting `'idle'` (renders as plain,
   visible `<Image>`, so it fails open). In the `ref` callback, before paint: if the image is
   `complete && naturalWidth > 0`, set `'loaded'`; otherwise set `'pending'`. `onLoad` and `onError`
   set `'loaded'`. When `preload` or `fetchPriority="high"` is passed, skip all of this. Expose
   `data-photo={state}` on the `<img>`.
2. Add `@mixin photo-fade` to `src/styles/mixins/motion.scss` (new file next to `layout` and
   `typography`):
   `&[data-photo='pending'] { opacity: 0; }` and
   `&[data-photo='loaded'] { opacity: 1; transition: opacity var(--duration-300) var(--easing-out); }`.
   No delay, no transform. The frame behind it stays `--surface-sunken`.
3. Use `CardPhoto` and the mixin in: `ListingCard` (`.photo`), `CategoryTile` and `category-tiles`,
   `ShopHighlight` item thumbnails and hero, `MakerStoryBlock`, `OrderCard`, `CartItemCard`,
   `ListingRow`, `RecentlySoldTicker`, `PriceDropAlert`. Not in: `HomeHero`, `CategoryHero`,
   `ShopHeroBanner`, `PhotoGallery`, avatars, `PhotoViewer`.
4. **Remove** `Reveal` entirely: the three usages in `src/app/(frontend)/page.tsx` and
   `src/features/editorial/components/home/listings-section.tsx`, the component, its stylesheet and
   its tests. Its `MAX_STAGGER` and asymmetric `rootMargin` workaround go with it.
5. Fix the reduced-motion floor regardless: add `transition-delay: 0s !important;` and
   `animation-delay: 0s !important;` to the `prefers-reduced-motion` block in
   `src/styles/globals.scss`. Any future delayed motion then lands instantly instead of late.
6. A behavior test for `CardPhoto` (it renders visible with no JS state, marks an already-complete
   image `loaded`, never sets `pending` when `preload` is passed) — asserting the `data-photo`
   attribute, which is behavior, not a class.

Skeletons stay as they are (one primitive, `skeleton-breathe` at `--duration-500`), but each one must
have the geometry of what replaces it (P-3, P-4, P-8): the skeleton is the placeholder for layout, the
photo fade is the only motion.

## 2. Image loading strategy

### 2.1 Configuration and docs check

- Installed Next is **16.4.6**. Its Image reference (`node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md`)
  says `priority` is **deprecated** in favor of `preload`, and that "in most cases, you should use
  `loading="eager"` or `fetchPriority="high"` instead of `preload`". The codebase uses `priority` in
  16 places and `preload`, `fetchPriority` and `loading` in none. The root `CLAUDE.md` "Image Handling
  Standards" still says "Add `priority`".
- `next.config.mjs` `images` sets only `remotePatterns` and `dangerouslyAllowLocalIP`. So the
  defaults apply: `deviceSizes [640, 750, 828, 1080, 1200, 1920, 2048, 3840]`,
  `imageSizes [32, 48, 64, 96, 128, 256, 384]`, `formats ['image/webp']` (no AVIF),
  `minimumCacheTTL 14400` (4 h), and `qualities [75]` — **required since Next 16**, so any
  `quality` prop other than 75 would be coerced (none is set today; the upload routes' q70–q85 apply
  only to the stored file).
- Served: every optimized response was `image/webp`. `Cache-Control` was
  `public, max-age=14400, must-revalidate` for Supabase-hosted and `public/` images and
  `max-age=31536000` for Unsplash seed photos (the optimizer takes the larger of `minimumCacheTTL` and
  upstream).

### 2.2 Inventory by component

36 `next/image` call sites, 1 raw `<img>` (`image-preview-strip`, a local `blob:` preview of a file
being attached — correct as raw), 3 CSS `background-image`s (inline SVG data URIs for select
chevrons — correct), no remote CSS backgrounds. Icons are `react-icons` SVG; logos are SVGR.
Sources in the seed: Unsplash `?w=1200` (135 of 425 photos, no thumbnail), local Storage uploads
with `thumbs/` (274), `public/editorial/*.jpg` and `public/categories/*.jpg`, DiceBear avatars.

| Component                                                                        | Layout         | `sizes`                                                    | Priority today                                | Where it lands (390 / 1440)        | Source variant                 |
| -------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------- | --------------------------------------------- | ---------------------------------- | ------------------------------ |
| `HomeHero`                                                                       | fill           | `100vw`                                                    | `priority`                                    | LCP / LCP                          | full `image_url`               |
| `CategoryHero`                                                                   | fill           | `100vw`                                                    | `priority`                                    | LCP / LCP                          | `public/categories`            |
| `sell-page` hero                                                                 | fill           | `100vw`                                                    | `priority`                                    | LCP / LCP                          | `public/editorial`             |
| `ShopHeroBanner`                                                                 | fill           | `(max-width: 1280px) 100vw, 1280px`                        | `priority`                                    | LCP / LCP                          | banner (max 1200 wide)         |
| `ProfileHeader` avatar                                                           | fill           | `(max-width: 768px) 112px, 144px`                          | `priority`                                    | above fold / above fold, never LCP | avatar 200²                    |
| `PhotoGallery` (single + each slide)                                             | fill           | `(max-width: 480px) 100vw, (max-width: 768px) 80vw, 600px` | `priority` on slide 1                         | LCP / LCP                          | full `image_url`               |
| `PhotoGallery` thumb rail                                                        | fill           | `64px`                                                     | lazy                                          | — / above fold                     | `thumbnail_url ?? image_url`   |
| `ListingCard` (every slide in the strip)                                         | fill           | `(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 300px` | `priority` when the caller asks               | grids above and below              | `thumbnail_url \|\| image_url` |
| `ShopHighlight` hero                                                             | fill           | `(max-width: 768px) 100vw, 50vw`                           | **`priority`**                                | **~4000 px down / ~4100 px down**  | `hero_banner_url ?? cover`     |
| `ShopHighlight` items, avatar                                                    | fill / 40²     | `(max-width: 480px) 33vw, 120px` / `40px`                  | lazy                                          | below / below                      | `cover_photo_url` (full)       |
| `category-tiles`, `CategoryTile`                                                 | fill           | `(max-width: 767px) 40vw, 200px` / `… 50vw … 200px`        | lazy                                          | Search: above / above              | `public/categories`            |
| `MakerStoryBlock`                                                                | fill           | `(max-width: 768px) 100vw, 200px`                          | lazy                                          | below / below                      | Unsplash                       |
| `RecentlySoldTicker`, `PriceDropAlert`                                           | fill / 48²     | `48px`                                                     | lazy                                          | below / below                      | `cover_photo_url` (full)       |
| `CartItemCard`, `OrderCard`, review-step, checkout-complete, order panels, sales | fill           | `64px`–`96px`                                              | lazy                                          | above / above                      | `cover_photo_url` (full)       |
| `ListingRow` (dashboard listings)                                                | fill           | `52px`                                                     | lazy                                          | above / above                      | thumbnail                      |
| `Avatar`, seller strip, cart seller, shop members                                | fill / 32²–40² | `${px}px` (shop members: none)                             | lazy                                          | various                            | avatar 200²                    |
| messaging `ImageNode`                                                            | fill           | from props                                                 | **`priority` on every message's first image** | thread body                        | signed URL                     |
| messaging `ListingNode`, thread header                                           | fill           | `48px`–`60px`                                              | lazy                                          | above                              | listing image                  |
| `PhotoViewer`                                                                    | fill           | `100vw`                                                    | `priority` on the opened slide                | overlay                            | full                           |
| `PhotoThumbnail`, `AvatarUpload`, `HeroBannerUpload`, `InviteAccept`             | fill           | fixed px                                                   | lazy                                          | forms                              | upload / storage               |

Every image reserves its box: all `fill` images sit in a sized parent (`aspect-ratio` or fixed
height), and the fixed ones pass `width`/`height`. No CLS in this audit came from an image.

### 2.3 LCP element per route

One throttled phone load and one desktop load per route (`inventory.mjs`); the eleven key pages
above have five each. "HTML" = the LCP resource is referenced in the server HTML; "preloaded" = a
`<link rel=preload as=image>` for it was in the document.

| Route                                                                | Phone LCP (element)                        | Desktop LCP (element)      | In HTML | Preloaded    | `fetchpriority` |
| -------------------------------------------------------------------- | ------------------------------------------ | -------------------------- | ------- | ------------ | --------------- |
| `/`                                                                  | 2.40 s hero photo                          | 0.36 s hero photo          | yes     | yes (1 of 3) | none            |
| `/about`, `/help`                                                    | 2.2–2.3 s body paragraph                   | 0.04–0.06 s paragraph      | n/a     | n/a          | n/a             |
| `/buying`                                                            | 2.30 s hero body text                      | 0.06 s text                | n/a     | n/a          | n/a             |
| `/privacy`, `/terms`                                                 | 1.8–2.1 s notice text                      | 0.05–0.08 s text           | n/a     | n/a          | n/a             |
| `/search` (landing)                                                  | **6.26 s** card photo                      | 0.49 s card photo          | **no**  | after fetch  | none            |
| `/search?q=reel`                                                     | **6.95 s** card photo, `loading=lazy`      | 0.17 s card photo          | **no**  | **no**       | none            |
| `/category/reels`                                                    | 2.22 s category hero                       | 0.04 s hero                | yes     | yes (1 of 2) | none            |
| `/listing/[id]`                                                      | 3.32 s gallery photo 1                     | 0.06 s gallery photo 1     | yes     | yes (1 of 2) | none            |
| `/shop/[slug]`                                                       | 3.68 s hero banner                         | 0.10 s hero banner         | yes     | yes (1 of 4) | none            |
| `/member/[slug]`                                                     | 2.38 s first card photo                    | 0.07 s first card photo    | yes     | yes (1 of 2) | none            |
| `/sell`                                                              | 2.97 s hero photo                          | 0.22 s hero photo          | yes     | yes          | none            |
| `/cart`                                                              | **6.27 s** seller-group text               | 0.41 s recommendation card | no      | no           | none            |
| `/checkout`                                                          | **5.66 s** summary note text               | 0.22 s empty-address text  | no      | n/a          | n/a             |
| `/dashboard`                                                         | **6.46 s** hub "next" card text            | 0.20 s same                | no      | n/a          | n/a             |
| `/dashboard/account`                                                 | 2.31 s `<h1>`                              | 0.17 s footer hint         | yes     | n/a          | n/a             |
| `/dashboard/listings`                                                | **5.08 s** `<h1>`                          | 0.16 s `<h1>`              | no      | n/a          | n/a             |
| `/dashboard/listings/new`                                            | **5.12 s** drop-zone text                  | 0.22 s step title          | no      | n/a          | n/a             |
| `/dashboard/listings/[id]/edit`                                      | **5.74 s** photo thumbnail, `loading=lazy` | 0.23 s same                | yes     | **no**       | none            |
| `/dashboard/messages`                                                | **5.78 s** thread preview                  | 0.22 s `<h1>`              | no      | n/a          | n/a             |
| `/dashboard/messages/[thread_id]`                                    | **5.33 s** empty-chat text                 | 0.08 s                     | no      | n/a          | n/a             |
| `/dashboard/notifications`, `/following`, `/account/blocked-members` | 2.2–2.3 s `<h1>` / text                    | 0.06–0.12 s                | yes     | n/a          | n/a             |
| `/dashboard/orders`                                                  | **4.81 s** `<h1>`                          | 0.17 s `<h1>`              | no      | n/a          | n/a             |
| `/dashboard/payouts`                                                 | **5.66 s** notice text                     | 0.28 s                     | no      | n/a          | n/a             |
| `/dashboard/sales`                                                   | **6.44 s** order thumbnail, `loading=lazy` | 0.14 s text                | no      | no           | none            |
| `/dashboard/watchlist`                                               | **5.70 s** empty-state text                | 0.26 s                     | no      | n/a          | n/a             |
| `/dashboard/shop/create`                                             | **5.17 s** explainer list item             | 0.24 s                     | no      | n/a          | n/a             |
| unmatched URL (404)                                                  | 1.54 s message                             | 0.06 s footer line         | yes     | n/a          | n/a             |

`/onboarding` redirected the onboarded test member to Home; `/auth/*`, `/invite/[token]`,
`/shop/transfer/[token]`, `/checkout/complete` and `/dev/components` need tokens or are dev-only and
were not loaded. The pattern is not about images: **every route whose LCP is over 4 s renders its
main content only after the browser has fetched the session and then the data** (P-1, P-2). Even
`/dashboard/orders`, whose LCP is its own `<h1>`, waits 4.8 s because the heading is rendered by the
client component after the query.

### 2.4 Over- and under-fetching (`sizes` against rendered width × DPR)

From the chosen `srcset` candidate (`w=` in `currentSrc`) against the rendered width × DPR:

| Component             | Context                     | `sizes` says    | Rendered   | Needed (×DPR) | Fetched `w=` | Verdict                                     |
| --------------------- | --------------------------- | --------------- | ---------- | ------------- | ------------ | ------------------------------------------- |
| `ListingCard`         | Home grid, phone (compact)  | `50vw` = 195 px | 130 px     | 390           | 640          | **over, 2.7× the pixels**                   |
| `ListingCard`         | search/member grid, phone   | `50vw` = 195 px | 159 px     | 477           | 640          | over, 1.8×                                  |
| `ListingCard`         | grids and strips, desktop   | `300px`         | 192–196 px | 384–392       | 640          | **over, 2.7×** (384 exists in `imageSizes`) |
| `ListingCard`         | Home strip, desktop, 1 card | `300px`         | 196 px     | 392           | 3840         | reused a cached larger candidate            |
| `category-tiles`      | Search landing, desktop     | `200px`         | 160 px     | 320           | 640          | over, 4× (384 would do)                     |
| `ShopHighlight` items | Home, phone                 | `33vw` = 129 px | 103 px     | 309           | 640          | over, 4.3×                                  |
| `RecentlySoldTicker`  | Home, phone                 | `48px`          | 48 px      | 144           | 256          | over, 3.2× (no 144–160 step)                |
| `ListingRow`          | dashboard listings, phone   | `52px`          | 52 px      | 156           | 256          | over, 2.7× (same gap)                       |
| `HomeHero`            | desktop DPR 2               | `100vw`         | 1440 px    | 2880          | 3840         | requests 3840 from a 1200-px source         |
| `ShopHeroBanner`      | desktop DPR 2               | `… 1280px`      | 1120 px    | 2240          | 3840         | requests 3840 from a ≤1200-px banner        |
| `PhotoGallery`        | phone                       | `100vw`         | 358 px     | 1074          | 1080         | correct                                     |
| `PhotoGallery`        | desktop                     | `600px`         | 574 px     | 1148          | 1200         | correct                                     |

No under-fetching was found: nothing renders blurry. The over-fetches cost bytes (a 640-wide WebP is
roughly 2–3× a 384-wide one) and, on the heroes, optimizer work: the optimizer never enlarges, so the
`w=3840` variant of a 1200-px source is the same picture as `w=1200` cached and billed again.

### 2.5 Other findings

- **Below-the-fold images that are prioritized.** On Home the `ShopHighlight` hero (~4,000 px down)
  is preloaded and eager on every load; every `ListingScrollStrip` marks its first card `priority`,
  so the listing page's "Similar listings" and "More from this seller" (~2,000 px down on a phone),
  the cart's recommendations and the hub's Recently viewed all preload a card; shop and member pages
  preload two cards and the profile avatar beside the hero; in a message thread every image message
  marks its first image `priority`. Result: shop pages send **four** equal-priority image preloads,
  and the LCP banner arrives 1.3 s after the member page's LCP card (3.68 s vs 2.38 s).
- **No preload carries `fetchpriority`.** Next 16 emits `<link rel=preload as=image>` without it, and
  the `<img>` has no `fetchpriority` either, so the LCP image competes on equal terms with the other
  preloads and with 9–20 RSC prefetches (P-10).
- **The LCP image is lazy where content comes from the client.** On `/search?q=` the first card's
  photo was `loading=lazy` and not preloaded (the `priority` card on the client render lands after
  the image request is needed); the listing edit form's first photo and the sales list's first
  thumbnail are lazy LCP images.
- **Images loaded but never visible.** A `ListingCard` renders every photo of a listing as a
  scroll-snap slide, and Chrome loads lazy images in a horizontal scroller that is within its
  vertical distance threshold. Counting card images that had finished loading at the moment the
  page settled, before any scroll, on a phone: search results 15 of the 19 photos fetched were hidden
  (clipped) slides, category 12 of 16, shop 5 of 14, member 3 of 7; on Home 32 loaded card images were
  clipped slides or cards off-screen in a horizontal row. That is most of the image bandwidth on the throttled
  results page, while the LCP waits.
- **Thumbnails.** Cards correctly request `thumbnail_url` (400² WebP from the upload route) when it
  exists. The 135 seed photos without a thumbnail fall back to the 1200-px Unsplash original. Every
  small row (cart, order, checkout, ticker, shop highlight items) asks for `cover_photo_url`, the
  full-size (up to 2000²) photo, and has the optimizer shrink it to 64–96 px — correct output, but a
  full-size source fetch and transformation per thumbnail. A 400-px thumb is also slightly short for
  a 159-px card at DPR 3 (477 needed); a 480–512-px thumb would cover every card context.
- **Avatars and hero banners are overwritten in place** (`members/{id}/avatar.webp`,
  `shops/{id}/avatar.webp`, `shops/{id}/hero-banner.webp`, `upsert: true`) and their public URL has no
  version, so a new avatar is served stale until the optimizer's 4 h TTL and the CDN expire. This
  blocks raising `minimumCacheTTL` until the URL carries a version (`?v=<updated_at>`).
- **Formats.** WebP only. AVIF would save a further ~20 % on photos, but each format is a separate
  transformation and cache entry, AVIF encodes several times slower on a cache miss, and Vercel bills
  per transformation. Recommendation: stay on WebP until the variant count is cut (P-7).
- **Optimizer cost on Vercel.** Cost scales with source images × widths × qualities × formats
  transformed, then with cache reads. Today: 8 device + 7 image sizes = 15 widths per source, one
  quality, one format, a 4 h TTL that re-validates against Supabase six times a day. Listing photos
  are uuid-named and never overwritten, so they can be cached for 31 days.

### 2.6 The rule set

1. **One priority image per page, and it is the LCP element.** Give it `preload` and
   `fetchPriority="high"` (eager is implied). Nothing else on the page is preloaded or eager.
   - Home: the hero photo. Not the first card, not the shop highlight.
   - Category: the category hero. Listing: gallery photo 1. Shop: the hero banner (fall back to the
     first card when the shop has no banner). Sell: the hero.
   - Member: the first card (index 0 only) — measured as LCP at both widths. Not the avatar.
   - Search results: the first card, once P-1 server-renders it.
   - Signed-in pages: no priority image until P-2 server-renders their content; then the first row
     thumbnail where it is the LCP (sales), otherwise none (most are text).
2. **Everything else is `loading="lazy"`** (the default): every strip, every grid card after the
   first, `ShopHighlight`, avatars, messaging images, `PhotoViewer` slides except the opened one
   (which may keep `preload`, because it is a user-initiated foreground image).
3. **Card photo strips mount slides 2+ on intent** (pointer enter, touch start, focus or first
   scroll of that strip). The first photo is the only `<Image>` in the initial render.
4. **`sizes` describes the real column**, per context, passed by the grid or strip rather than fixed
   in the card:
   - Grid (2-up phone, 3-up tablet, 4-up desktop in a 1200 container):
     `(max-width: 767px) calc(50vw - 24px), (max-width: 1023px) calc(33vw - 24px), 260px`.
   - Home compact grid (3-up phone): `(max-width: 767px) calc(33vw - 16px), (max-width: 1023px) calc(33vw - 24px), 260px`.
   - Strips: `(max-width: 767px) 44vw, 220px`. Category tiles: `(max-width: 767px) 40vw, 170px`.
   - Heroes: `100vw` is right, but cap the candidate list (rule 6) so DPR 2 at 1440 stops at 1920.
5. **Placeholders: dominant color, not blur.** The card frame's `--surface-sunken` fill already
   reserves the box and is the placeholder the DS card implies; add the photo fade from section 1.3.
   A generated blur needs a stored `blurDataURL` per photo (another column, upload-time work) and
   competes for the same bytes; it is not worth it for 160-px cards. For the hero only, consider a
   stored dominant color (computed by `sharp().stats()` at upload) painted as the hero's background.
6. **`next.config.mjs`**:
   `deviceSizes: [640, 828, 1080, 1200, 1920]`, `imageSizes: [48, 64, 96, 160, 256, 384, 512]`,
   `qualities: [75]` (explicit), `formats: ['image/webp']`, `minimumCacheTTL: 2678400` (31 days) —
   the TTL only after avatar and banner URLs carry a version.
7. **Small rows use the thumbnail**: pass `thumbnail_url` (or a `cover_thumbnail_url`) to cart,
   order, checkout, ticker, price-drop and shop-highlight rows instead of `cover_photo_url`.
8. Replace every `priority` with the Next 16 props, and update the root `CLAUDE.md` "Image Handling
   Standards" (it still says "Add `priority`" and shows `priority={index === 0}`).

## 3. Core Web Vitals baseline

### 3.1 Measurements

Raw per-run JSON: `audit-captures/perf/results/cwv-<profile>-<page>.json`; medians and shift
sources: `results/summary.txt`. TTFB is not graded: against `localhost` it was 6–60 ms, and CDP
latency throttling is not reflected in `responseStart`, so it measures nothing useful here.

Phone (Slow 4G, 4× CPU), medians of five; the LCP range is min–max of the five:

| Page     | FCP    | LCP (range)        | LCP element                     | CLS   | TBT    | Longest task | JS transferred | Images at load |
| -------- | ------ | ------------------ | ------------------------------- | ----- | ------ | ------------ | -------------- | -------------- |
| Home     | 1.90 s | 2.33 s (2.22–2.52) | hero photo (preloaded, in HTML) | 0.000 | 115 ms | 102 ms       | 319 KB         | 379 KB         |
| Search   | 1.91 s | 6.96 s (6.91–6.98) | card photo (client-rendered)    | 0.000 | 78 ms  | 91 ms        | 352 KB         | 374 KB         |
| Category | 1.90 s | 2.22 s (2.18–2.23) | category hero                   | 0.281 | 39 ms  | 88 ms        | 352 KB         | 305 KB         |
| Listing  | 2.24 s | 3.30 s (3.08–3.32) | gallery photo 1                 | 0.322 | 49 ms  | 95 ms        | 365 KB         | 254 KB         |
| Shop     | 2.14 s | 3.69 s (3.55–3.70) | hero banner                     | 0.000 | 85 ms  | 97 ms        | 339 KB         | 341 KB         |
| Member   | 2.14 s | 2.34 s (2.26–2.35) | first card photo                | 0.000 | 84 ms  | 107 ms       | 326 KB         | 156 KB         |
| Cart     | 1.95 s | 6.21 s (6.16–6.42) | seller-group text               | 0.000 | 50 ms  | 90 ms        | 376 KB         | 51 KB          |
| Checkout | 1.94 s | 5.71 s (5.65–5.74) | order-summary note              | 0.000 | 38 ms  | 84 ms        | 319 KB         | 0              |
| Orders   | 2.14 s | 4.82 s (4.74–4.86) | `<h1>`                          | 0.000 | 33 ms  | 81 ms        | 348 KB         | 61 KB          |
| Inbox    | 1.86 s | 5.67 s (5.57–5.77) | first thread preview            | 0.000 | 34 ms  | 84 ms        | 336 KB         | 1 KB           |
| Hub      | 1.91 s | 6.43 s (6.29–6.58) | hub "next" card                 | 0.693 | 49 ms  | 88 ms        | 382 KB         | 122 KB         |

Desktop (no throttling), medians of five: LCP 0.04–0.36 s everywhere, TBT 0. Only CLS is
informative on desktop: Home 0.102 every run; hub 0.167 every run; cart 0.075 and member 0.073
in 5 and 3 of 5 runs; listing 0.176, shop 0.178, category 0.063 and search 0.032 in one or two runs
each (race-dependent: whether the footer painted before the content streamed in).

### 3.2 Causes

- **FCP (1.86–2.24 s, just over target on every page).** Under this profile three round trips cost
  1.7 s before any byte of CSS is parsed. The page waits on HTML + five render-blocking stylesheets
  (48–73 KB gz) + the two preloaded fonts (54 KB, `display: swap`, so they do not block). Home's HTML
  is 477 KB raw / 58 KB gz, 143 KB of which is the inlined RSC payload (the hero, every card's props,
  every category). The FCP lever on real phones is the CSS count and size and the HTML weight, not JS.
- **LCP on guest pages (2.2–3.7 s).** Discoverable and preloaded, but sharing the pipe with 2–4
  other equal-priority preloads, up to 28 eager-loaded lazy images (Chrome's lazy threshold on a slow
  connection is large, and card strips load hidden slides) and 9–20 RSC prefetches. Listing (3.3 s)
  and shop (3.7 s) are the ones over target, for that reason.
- **LCP on search and signed-in pages (4.8–7.0 s).** A serial chain: HTML → JS (319–382 KB gz) →
  hydrate → `AuthProvider` calls `supabase.auth.getUser()` (a network round trip to Supabase Auth) →
  only then do `enabled: !!user` queries start → each API route verifies the user again and queries.
  Search skips the auth step but still renders results only after `/api/listings/search` returns.
  The hub fires 17 API/Supabase requests after auth. `proxy.ts` also calls `getUser()` (a network
  round trip) on every request, prefetches included, before the page renders.
- **CLS.** (1) `main#main-content` has no minimum height, so while a route's `loading.tsx`,
  a Suspense fallback or a client skeleton is shorter than the viewport, the footer paints in the
  first viewport and is then pushed out — 0.28 on category and 0.32 on listing (phone), 0.03–0.08 on
  search, member and cart (desktop). (2) Home's hero `Suspense` fallback is `26rem` but the hero is
  `32rem` from `md`: the trust strip and "Just listed" move 96 px (0.10, desktop). (3) The hub's
  skeleton does not have the hub's geometry, and its sections appear as its 16 query hooks resolve: the
  header grows from one line to two, the columns move 200 px, the aside appears and disappears (0.69
  phone, 0.17 desktop). (4) Small: the inbox tab labels and the shop header widen by 4–11 px when counts
  and the web font arrive.
- **Data waterfalls on the server.** `/listing/[id]`: `loadListingPage` awaits the listing, then
  `getUser()`, then `isBlockedByServer`, then `isBlockedEitherWayServer` — four serial round trips
  (the first two are independent); `generateMetadata` repeats the listing and `getUser()` calls
  outside the `cache()` wrapper. Shop and member pages do the same before their `Promise.all`. On
  localhost this costs nothing; on Vercel to Supabase it is 4 × (20–80 ms) of TTFB per page.
- **No route is static except the info pages and shells** (`prerender-manifest`: `/about`, `/buying`,
  `/help`, `/terms`, `/privacy`, `/sell`, and the dashboard/cart/checkout shells, which then fetch
  everything on the client). Home, search, category, listing, shop and member render on every request
  with `Cache-Control: private, no-store`. Nothing uses `'use cache'`, `unstable_cache` or
  `revalidate`.

### 3.3 Interaction latency (INP)

Event Timing API (`durationThreshold: 16`), the worst event of each interaction, five fresh loads
per interaction, the interaction fired ~1.5 s after network idle (`audit-captures/perf/inp.mjs`).
Phone = 4× CPU; desktop = no throttling.

| Interaction                                                             | Page                 | Phone median (5 samples) | Desktop median | Grade                        |
| ----------------------------------------------------------------------- | -------------------- | ------------------------ | -------------- | ---------------------------- |
| Open the filter panel                                                   | `/search?q=reel`     | **160 ms** (152–224)     | 80 ms (72–104) | _good, closest to the limit_ |
| Apply a filter (tick a condition)                                       | filter sheet/sidebar | 24 ms (16–24)            | < 16 ms        | good¹                        |
| Save a listing (signed in)                                              | results card         | 88 ms (64–144)           | 56 ms          | good                         |
| Add to cart (guest)                                                     | listing page         | 72 ms (72–80)            | 56 ms          | good                         |
| Open the photo viewer                                                   | listing page         | 112 ms (96–136)          | 64 ms          | good                         |
| Type in site search (worst keystroke of 9)                              | Home                 | 24 ms (24–32)            | 16 ms          | good                         |
| Switch a tab                                                            | Inbox                | 72 ms (64–128)           | 48 ms (40–96)  | good                         |
| Open a dialog (desktop: Sign in; phone: guest Account tab → gate sheet) | Home                 | 120 ms (112–136)         | 48 ms          | good                         |

¹ The tick paints immediately; the URL update, refetch and results re-render that follow are
asynchronous and are not part of INP, but they are where the work is (a 4×-CPU re-render of 24
cards). Watch it in field data.

Every measured interaction is under 200 ms in the lab, and input delay was 1–17 ms, so nothing was
blocked behind a long task at the moment of input. The heavy cost is **presentation**: opening the
filter sheet, the photo viewer and the gate sheet each mount a large subtree (and the sheet's
backdrop and focus trap) on a 4× CPU. These are exactly the components P-9 would split out; loading
them on intent (`next/dynamic` with a prefetch on pointer down) keeps them off the first-load JS
without adding latency to the first open. Lab INP understates real INP: interactions here were run
once per load on an idle page, while real users tap during hydration and with more DOM (a 60-card
infinite-scroll page); treat 160 ms on "open filter panel" as the one to watch.

### 3.4 JavaScript, CSS, fonts, third parties, hydration

- **First-load JS per route** (from `.next/diagnostics/route-bundle-stats.json`, gzip computed from
  the chunk files): 289 KB gz for `/_not-found`, ~297 KB Home, 302 KB search and category, 304 KB
  shop and member, 303 KB cart, 311 KB checkout, 316 KB hub, **342 KB listing** (1,152 KB raw).
  **285 KB gz is shared by every route**; route code is 5–55 KB on top. Transferred JS measured in
  the browser: 319–382 KB per page.
- **What is in the shared 285 KB:** React DOM and the Next router (~170 KB gz across three chunks),
  the full `@supabase/supabase-js` client including Realtime and GoTrue (~54 KB gz, loaded for guests
  too), and the whole shell eagerly: `AuthModals` (login and register forms with validation),
  `SiteSearch`, `SearchOverlay`, `ContextSheet`, `SellEntryController`, toasts, `SessionEffects`.
  There is **no `next/dynamic` or `React.lazy` anywhere in `src/`**.
- **Largest client components:** `listing-detail.tsx` (617 lines; the whole listing body, with
  Swiper, `PhotoViewer` and offer dialogs), `thread-page.tsx` (696), `checkout-flow` (647),
  `create-wizard` (640), `account-hub` (526), `cart-page` (486). The listing body's description,
  specs, seller block and shipping copy do not need to be client components; the gallery, buy box,
  watch button and offer button do.
- **Third parties:** `@vercel/analytics` and `@vercel/speed-insights` (small, deferred). Stripe.js is
  loaded only at the pay step (`@stripe/stripe-js/pure`) — correct.
- **Fonts:** `next/font/google`, DM Sans (5 weights) and DM Serif Display, `display: swap`, both
  preloaded as WOFF2 (54 KB total), automatic fallback metrics on. Small width shifts on text in the
  shop header and inbox tabs suggest the fallback is close but not exact; trimming DM Sans to the
  weights the type scale uses (check whether 300 is used) cuts bytes.
- **CSS:** five stylesheets per page, 48–73 KB gz, all render-blocking; the dashboard pages carry
  the most (72–73 KB).
- **Prefetching:** every `<Link>` in the viewport prefetches its RSC payload on load — 9 on the
  listing page, 11 on Home, 15 on cart, 19 on search, 20 on the hub (footer, tab bar and in-page
  links), each a dynamic render on the server.
- **Queries:** default `staleTime` 60 s, no `refetchOnMount` override, no server prefetch or
  `HydrationBoundary` anywhere; `AuthProvider` resolves the user on the client only.

### 3.5 Fixes

| ID   | Fix                                                                                                                                                                                                                                                                                              | Metric         | Size |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- | ---- |
| P-1  | `search/page.tsx` and `category/[slug]/page.tsx` run the first results query on the server (same service the API route uses) and pass it to `BrowseSearch`/`CategoryBrowse`, which seed `useSearchListingsInfinite` with `initialData` for the matching key. First card gets the priority props. | LCP            | M    |
| P-2  | Read the user on the server once (`getClaims()`), pass it to `AuthProvider` as `initialUser` so `enabled: !!user` queries start at hydration; prefetch each signed-in page's primary query in its server `page.tsx` and dehydrate it (`HydrationBoundary`); render page headings on the server.  | LCP            | L    |
| P-3  | `main#main-content { min-height: calc(100dvh - var(--shell-top-inset)) }` in `app-shell.module.scss` (`--shell-top-inset` already exists in `globals.scss`), so no loading state lets the footer into the first viewport.                                                                        | CLS            | S    |
| P-4  | Hub: `HubSkeleton` mirrors the hub grid at both breakpoints; render the hub once its summary resolves (the planned dashboard summary endpoint in `docs/launch-checklist.md`) rather than section by section; keep the greeting to one line or reserve two.                                       | CLS, LCP       | M    |
| P-5  | Apply the rule set in 2.6 rules 1–2: remove `priority` from `ListingScrollStrip`, `ShopHighlight`, `ProfileHeader`, `ImageNode`, the second shop/member card, `watchlist-page` and `results-grid` (until P-1); add `preload` + `fetchPriority="high"` to the five heroes and gallery photo 1.    | LCP            | S    |
| P-6  | `ListingCard`: render `photos[0]` only; mount the rest on first `pointerenter`/`touchstart`/`focus`/`scroll` of `.photos` (one `useState`, no observer).                                                                                                                                         | LCP, bytes     | S    |
| P-7  | `sizes` per context (rule 4), `next.config.mjs` images (rule 6), versioned avatar/banner URLs, thumbnails for small rows (rule 7).                                                                                                                                                               | bytes, cost    | S    |
| P-8  | Home: drop the `Suspense` around `FeaturedHero` (the hero is the LCP; stream everything below it), or give the fallback the hero's own responsive class.                                                                                                                                         | CLS            | S    |
| P-9  | `next/dynamic` for `AuthModals`, `SearchOverlay`, `SiteSearch` results panel, `ContextSheet`, `PhotoViewer`, offer/ship/review dialogs; server-component listing body with client islands; replace Swiper in `PhotoGallery` with the CSS scroll-snap pattern `ListingCard` already uses.         | JS, INP, TBT   | L    |
| P-10 | `prefetch={false}` on footer and secondary links (and the tab bar's signed-in-only destinations for guests); keep default prefetch for in-page primary links.                                                                                                                                    | LCP, cost      | S    |
| P-11 | `proxy.ts`: `getClaims()` instead of `getUser()` (local JWT verification, no network round trip per request); same in `load*Page` helpers.                                                                                                                                                       | TTFB           | S    |
| P-12 | Parallelize `loadListingPage`/`loadShopPage`/`loadMemberPage` (listing and user together, both block checks together) and route `generateMetadata` through the same `cache()`d loader.                                                                                                           | TTFB           | S    |
| P-13 | Cache the public reads that do not depend on the viewer: Home's editorial queries and category stock (`'use cache'` with a short `cacheLife`, or `unstable_cache` with tags revalidated on listing writes).                                                                                      | TTFB, cost     | M    |
| P-14 | Fix the reduced-motion floor (`transition-delay`/`animation-delay: 0s`) and remove `Reveal` (section 1.3).                                                                                                                                                                                       | a11y, CLS-safe | S    |

## 4. Performance budget and guardrails

Cheap, in the existing Playwright suite (`e2e/`, project `phone`), as one `perf.spec.ts` run against
the production build CI already makes:

1. **LCP element assertion per key page.** Install a `largest-contentful-paint` observer with
   `page.addInitScript`, load the page, and assert the final entry's element matches a stable
   selector: Home → `[data-lcp="home-hero"] img`, listing → gallery photo 1, shop → banner, category →
   hero, search → first result card photo. Add the `data-lcp` attributes when P-5 lands. This fails
   the moment a layout change makes something else the LCP or the hero stops being preloaded.
2. **Priority-image count.** On each key page assert exactly one `link[rel=preload][as=image]` and
   that its URL is the LCP element's. Catches a new `preload` on a strip or below-fold block.
3. **CLS ceiling.** With the layout-shift observer, assert CLS < 0.05 after load + 3 s on Home,
   category, listing and the hub, at 390 and 1440 (deterministic once P-3/P-4/P-8 land; today the
   listing, shop and search values are race-dependent, so assert the worst of three loads).
4. **No hidden slides at load.** On search results, assert no request for a card photo whose `<img>`
   is clipped by its strip.
5. **First-load JS budget** as a CI step (no browser): read `.next/diagnostics/route-bundle-stats.json`
   after `pnpm build`, gzip the listed chunks, and fail when the shared set exceeds 290 KB gz or any
   route exceeds 350 KB gz (today: 285 and 342). Lower both after P-9 lands.
6. **Image request budget.** On Home at 390, assert ≤ 12 `/_next/image` requests before the first
   scroll and that none asks for `w=3840`.
7. **Real-user data.** Speed Insights is already installed; watch p75 LCP, INP and CLS per route in
   the Vercel dashboard after each deploy. Lab checks above catch regressions; field data says whether
   the targets are met on real phones.

## Method and limits

- **Machine and load.** A 16 GB Mac running, at the same time, another agent's end-to-end suite
  against the same server and a styling auditor. Every page load is a fresh browser context (cold
  HTTP cache); one unmeasured warm-up load per page primed the server's image-optimizer cache, which
  stands in for a warm Vercel CDN. Medians of five; the spread was tight on the phone profile
  (LCP ranges within ±5 % except Home, 2.22–2.52 s).
- **Trust the phone numbers for ranking and for size of effect, not as field values.** CDP throttling
  is applied in the browser, not the network: it models bandwidth and latency per request but not
  TCP slow start, TLS, DNS or a CDN, and the server is local with ~0 ms database latency. Real phones
  on Vercel will see higher TTFB (server round trips to Supabase, P-11/P-12) and probably lower JS
  cost on fast phones. The 4.8–7.0 s LCPs are structural (serial client fetches) and will reproduce
  in the field; the 1.9 s FCP is mostly this profile's RTT.
- **Desktop numbers are nearly meaningless for LCP/FCP** (localhost, no throttling) and are reported
  for CLS and for the LCP element's identity only.
- **TTFB is not reported** for the reason in 3.1.
- **Seed photography** is Unsplash at 1200 px for a third of photos, without thumbnails, so card byte
  counts on the seeded pages are higher than for real uploads, which have 400-px thumbs.
- **The build is from 14:14** and predates the latest commit (`8c5da902`, "server-rendered pages no
  longer blank during hydration"); nothing in that commit's subject touches images or loading order,
  but hydration-time behavior may differ slightly from this build.
- **Signed-in pages** were measured as `kyle@nessi.test` (1 cart item, 8 orders, 4 threads); the
  watchlist was empty for that member, so Saved was observed for motion but not for LCP with cards.
- **Not loaded:** token routes (`/invite/[token]`, `/shop/transfer/[token]`, `/auth/*`),
  `/checkout/complete` and `/dev/components`.
- Scripts: `lib.mjs` (profiles, observers), `cwv.mjs` (five cold loads per page),
  `inventory.mjs` (per-route LCP and image inventory with a full scroll), `analyze-images.mjs`,
  `motion.mjs` (animation recorder and screenshot bursts), `inp.mjs` (Event Timing per interaction),
  `summarize.mjs`. Results in `audit-captures/perf/results/`.

## Results after the first implementation pass (2026-12-04)

Same method as the baseline (phone 390, Slow 4G, 4× CPU) but the median of three cold loads, not
five, measured on commit `d5c59d4f` while an end-to-end suite was using the same machine (load
peaked near 17), so read absolute times as ±0.2s and possibly a little high. Times in seconds. The
baseline recorded FCP for Home only.

| Page             | FCP         | LCP before → after | CLS before → after | LCP element              |
| ---------------- | ----------- | ------------------ | ------------------ | ------------------------ |
| Home             | 1.90 → 1.98 | 2.33 → 2.31        | 0 → 0              | hero photo, preloaded    |
| Search           | 1.96        | 6.96 → 2.25        | 0                  | first card photo         |
| Listing          | 2.21        | 3.30 → 2.54        | 0.32 → 0           | gallery photo 1          |
| Cart (signed in) | 2.07        | 6.21 → 2.10        | 0                  | text                     |
| Account hub      | 2.25        | 2.36               | 0.69 → 0           | page heading             |
| Category         | 2.04        | 2.06               | 0                  | category hero, preloaded |
| Orders           | 2.29        | 2.29               | 0                  | page heading             |

- **Met:** CLS ≤ 0.1 on every page (all 0); LCP ≤ 2.5s on every page except the listing (2.54s).
- **Missed:** FCP ≤ 1.8s on every page (1.96–2.29s). The spread is narrow across unrelated pages,
  which points at a shared floor (round trips, the stylesheet, fonts), not a per-page cause. Not
  yet diagnosed.
- **Not re-measured:** INP, desktop, shop and member pages, image and JavaScript bytes.
- **Next:** diagnose the FCP floor (render-blocking CSS size, font loading, why `/` is dynamic),
  re-run on an idle machine with five loads, and re-measure INP.

First-load JavaScript baselines are recorded in `scripts/perf-budget.json` (`pnpm perf:budget`):
267–333 KB gzip per key route, the listing page the largest.

## Diagnosis and second pass (2026-12-09)

**Why FCP read 1.96–2.29s.** The lab profile charges every request 562 ms of latency and the local
server speaks HTTP/1.1 (six connections), so 5–9 render-blocking stylesheets plus two font preloads
queue in waves. Server time is 18–60 ms; fonts and long tasks are not the cause. Arithmetic floor
for that profile: two round trips (1125 ms) + ~100 KB of CSS and fonts at 184 KB/s (~540 ms) +
render (~110 ms) ≈ 1.78s, and the pages are at it.

| Profile                                          | Home FCP                   | Listing FCP | Hub FCP |
| ------------------------------------------------ | -------------------------- | ----------- | ------- |
| Audit lab profile, HTTP/1.1 (as measured above)  | 1.98                       | 2.20        | 2.25    |
| Audit lab profile, HTTP/2 (how Vercel serves)    | 1.78                       | 1.81        | 1.74    |
| Lighthouse mobile (150 ms RTT, 1.6 Mbps, 4× CPU) | 0.87–1.18 across the three |

The 1.8s target is met on the Lighthouse profile, which is where it is normally judged. Only
15–17% of the CSS a page loads is used: Turbopack's default chunking merges other routes' styles
into each page's sheets.

**INP (4× CPU, median of 3):** open filter sheet 176 ms (worst 256), type in search 24, save 56,
add to cart 72, open offer sheet 64, gallery swipe 24, inbox tab 56. All under 200 ms at the
median; the filter sheet is the one to watch.

**First-load JavaScript, gzip (`pnpm perf:budget`):**

| Route            | 2026-12-04 | Now   | What changed                                          |
| ---------------- | ---------- | ----- | ----------------------------------------------------- |
| `/listing/[id]`  | 332.5      | 281.0 | Swiper removed; report sheet lazy; no controls barrel |
| `/search`        | 290.7      | 276.1 | controls barrel no longer imported whole              |
| `/shop/[slug]`   | 298.2      | 275.0 | report sheet (yup, react-hook-form) loads on demand   |
| `/member/[slug]` | 299.4      | 274.8 | same                                                  |
| shared           | 258.8      | 258.8 | unchanged                                             |

Swiper's stylesheet is also out of every page's render-blocking CSS (not yet re-measured).

**Open, ranked:** (1) per-route CSS: `experimental.cssChunking` in graph mode, then consider
inlining critical CSS (both experimental; graph mode can reorder styles, so it needs a visual
pass; inlining shows the fallback font for longer, a design call); (2) the shared 259 KB baseline
of JavaScript; (3) Home as static/ISR with the viewer's own listings filtered on the client
(field TTFB only); (4) `getClaims()` in the proxy (one fewer auth round trip per request; a
security trade-off for the owner). Timings after this pass have not been re-measured.

## Per-route CSS chunking tried and rejected (2026-12-14)

`experimental.cssChunking: 'graph'` (Turbopack) was built and measured against the default, back to
back on the same machine, over HTTP/2, five loads each, medians below. It is **not adopted**.

| Build                      | Stylesheets per page | CSS gzip (raw)        |
| -------------------------- | -------------------- | --------------------- |
| default                    | 5 to 7               | 44 to 48 KB (311–341) |
| `graph`                    | 11 to 16             | 29 to 34 KB (151–170) |
| `graph`, `requestCost` 80k | 11 to 15             | 41 to 44 KB (233–257) |

| Profile, page                      | FCP default → graph | LCP default → graph |
| ---------------------------------- | ------------------- | ------------------- |
| Slow 4G 562 ms, 4x CPU, Home       | 1.76 → 1.72 s       | 2.08 → 2.14 s       |
| Slow 4G 562 ms, 4x CPU, listing    | 1.80 → 1.70 s       | 2.08 → 2.06 s       |
| 150 ms / 1.6 Mbps, 4x CPU, Home    | 1.10 → 1.12 s       | 1.20 → 2.05 s       |
| 150 ms / 1.6 Mbps, 4x CPU, listing | 0.99 → 0.87 s       | 2.15 → 2.32 s       |

`graph` halves the CSS a page parses and paints about 0.1 s sooner, but the page then makes 11 to
16 render-blocking requests instead of 5 to 7, and on a bandwidth-limited link they sit ahead of
the hero photo: Home's LCP went from 1.2 s to 2.0 s. A higher `requestCost` gave back most of the
byte saving without cutting the request count. Over HTTP/1.1 (six connections) the extra requests
would cost more still. Revisit if Turbopack's grouping changes, or measure on a Vercel preview
where HTTP/3 and edge caching apply.

The default build's figures in the table are also the current timings after the second pass
(Swiper removal, direct imports): FCP 1.76 to 1.80 s on the harsh profile over HTTP/2, 0.99 to
1.10 s on the Lighthouse-like one; CLS 0.

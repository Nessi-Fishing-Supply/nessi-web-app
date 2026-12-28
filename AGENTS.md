<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Nessi is a C2C (consumer-to-consumer) e-commerce marketplace for buying and selling fishing gear — built with Next.js 16 (App Router), Supabase (Auth, PostgreSQL, Storage), and deployed on Vercel.

## Active Program — Total UI Redesign (started 2026-09-01)

**Nessi's entire UI is being redesigned to match the design system** synced into `docs/design/v1/` from
https://folio.obvious.ai/obvious/nessi-design-system. The bar, in the project owner's words: _"This job is
not done until the entire site looks redesigned, refined, and aligned with the design system."_ That means
everything — cards, buttons, modals, layouts, detail pages, profile settings.

**When the design system is silent, design it anyway.** The DS does not specify every surface in the app.
For anything it does not cover, design components that are _in alignment with what the DS does define_ —
its tokens, density, shapes, radii, elevation and voice. Never leave a surface un-redesigned because the
DS did not name it, and never introduce a value that has no token.

**Tokenized is not redesigned.** This codebase already has excellent token discipline, and every page
compiles and uses `var(--…)`. That is the floor, not the goal: a fully tokenized page can be the old
layout wearing new colors. The listing card proves it — fully tokenized, on the busiest surface, and its
titles and prices still render as browser-default blue underlined links. Judge a surface by whether it
matches the DS _design_ (layout, density, composition, hierarchy), never by whether it uses tokens.

**Three layers** (know which one your work has reached):

1. **Tokens** — ONE master library, `src/styles/tokens.scss` (~500 custom properties), emitted once by
   `globals.scss`, in three tiers: primitives (ramps: `--color-*-{step}`, `--spacing-*`,
   `--font-size-*`, `--dimension-*`, `--border-width-*`, …), semantic roles (`--text-*`, `--surface-*`,
   `--border-*`, `--fill-*`, `--film-*`, `--radius-card`, `--z-modal`, …) and shared component sizes
   (`--size-avatar-*`, `--size-thumb-*`, `--height-hero*`, `--condition-*`, `--min-touch-target`, …).
   **Components consume semantic tokens and mixins; no literals, no raw palette, one entry.** Every
   stylesheet starts with exactly `@use '@/styles/ds' as *;` (all mixins). `pnpm lint:styles` fails
   on a literal value, a raw palette color outside `src/styles/`, any other `@use`, an unread token,
   an unreachable class or SCSS growth past the recorded budget — in every stylesheet, with no
   exemption list. Rules, tiers, how to add a token and the short literal allowlist:
   `src/styles/AGENTS.md`. Live library at `/dev/components#tokens`.
2. **Primitives** — `src/components/**` and feature components. Catalogue with per-component gaps:
   `docs/design/v1/components/placement.md`.
3. **Page bodies** — the routes under `src/app/(frontend)/`.

**Phases — the roadmap is `docs/superpowers/specs/2026-09-02-ui-redesign-program.md`**, which assigns
every route and every catalogued component to exactly one phase. Read it before starting UI work, and add
to it when you add a route.

SP1 navigation shell + account hub **(complete)** · Phase 0 shared component layer **(complete)** ·
SP2 Home + Browse **(complete)** · SP3 Listing detail + cart **(pass complete)** · SP4 Sell flow
**(pass complete)** · SP5 Seller + orders **(pass complete)** · SP6 Inbox + Saved **(pass
complete)** · SP7 Profiles + entry **(pass complete)**.

Every route has now had a redesign pass. What remains is feature work the redesign surfaced and
could not fix — the Stripe Connect onboarding route, the dashboard summary endpoint,
browse-by-species, and the Terms and Privacy copy — all tracked in `docs/launch-checklist.md`.

Phase 0 is not optional and runs before every page-body phase: the DS catalog has 14 primitives that
exist but lack their DS variants (Button, Modal, Pill among them) and 8 with no shared implementation at
all (Skeleton Loader is hand-rolled in five page components). Rebuilding page bodies on un-redesigned
primitives means touching every page twice.

An individual phase's spec may scope itself narrowly — SP1 excludes page bodies, by design. That is a
statement about that phase, never about the program's goal above.

## Commands

- **Dev server:** `pnpm dev`
- **Build:** `pnpm build`
- **Lint:** `pnpm lint`
- **Lint styles:** `pnpm lint:styles` — stylelint (no literals, semantic colors only, one `@use`), unused tokens, unreachable classes and the SCSS budget, over every stylesheet
- **SCSS budget:** `pnpm lint:budget` (also in `lint:styles`) — total SCSS code lines may not grow
  past the figure recorded in `scripts/scss-budget.mjs` plus 2%, and no module may pass 400 lines.
- **Lint CSS-module keys:** `pnpm lint:css-keys` — fails on `styles.foo` where the imported module
  defines no `.foo`. That reference renders **no class at all**, and nothing else in the toolchain
  can see it: TypeScript types the import as an index signature, the stylesheet is valid, and in a
  test a CSS Module is an identity proxy that invents a class for any key. Eight elements were
  shipping unstyled when it was added.
- **Type check:** `pnpm typecheck`
- **Format:** `pnpm format` (write) / `pnpm format:check` (verify)
- **Test:** `pnpm test` (watch) / `pnpm test:run` (CI)
- **JS budget:** `pnpm perf:budget` (after `pnpm build`) — first-load JavaScript, gzip, shared
  and per key route, against the committed baseline `scripts/perf-budget.json`; fails on a route
  that grew past its number by more than `toleranceKb`. `--print` shows the current numbers
  (never fails), `--update` writes them as the new baseline. Lower a number when code is split
  out; never raise one without saying why.
- **Core Web Vitals:** `pnpm e2e:perf` — against a production build on :3001 with the audit seed:
  each key page on a throttled phone must have its expected LCP element (the `data-lcp` image
  or real content), in the server HTML, and CLS < 0.1 with no footer shift
  (`e2e/perf/perf.spec.ts`); timings go to `e2e/.results/perf-report.json`.
- **DB generate types:** `pnpm db:types`
- **Demo:** `pnpm demo:reset` returns the local database to the known walkthrough state (every
  migration from zero, `seed.sql`, then the seeds in `supabase/seeds/` in order; about 30 seconds;
  local only). `pnpm demo:build` + `pnpm demo:serve` build and serve a production build on :3001
  with test payments and the component library on. `pnpm demo:capture` rehearses the six
  walkthrough sections at phone and desktop width and screenshots every step
  (`e2e/demo/walkthrough.spec.ts`), resetting the database before each viewport and at the end.

Package manager is **pnpm** (v10.13.1). Do not use npm or yarn.

## Architecture

### Routing

Next.js App Router with a `(frontend)` route group for all UI pages. No Pages Router usage. Route protection handled by `proxy.ts` — unauthenticated users requesting a path under `/dashboard`, `/shop/transfer` or `/checkout` are redirected to `/?login=true&returnTo=<pathname + search>`; the shell's `AuthQueryListener` opens the login dialog and, after sign-in, continues to `returnTo`. Persistent chrome (TopBar, BottomTabBar, dialogs, the single `main#main-content`) is rendered by `AppShell` in `src/features/shell/`; every page declares its chrome in `src/features/shell/config/routes.ts` (`SHELL_ROUTES`), renders a `<div>` root with exactly one `<h1>`, never renders `<main>`, and never links to a standalone login or register page — neither route exists, auth is dialog-only (see `src/features/shell/AGENTS.md`). Static info pages `/buying` (how buying works) and `/help` live beside the app routes. A URL that matches no route is served by `src/app/global-not-found.tsx` (enabled by `experimental.globalNotFound` in `next.config.mjs`): it renders `RootDocument` so the 404 keeps the shell and returns a true 404 status, which a `notFound()` thrown inside the layout tree cannot (the streamed loading state sends 200 first).

### Authentication

- **Cookie-based sessions** via `@supabase/ssr` — no localStorage
- **proxy.ts** refreshes Supabase sessions on every request and guards `/dashboard`, `/shop/transfer` and `/checkout` (prefix match) — guests are sent to `/?login=true&returnTo=<encoded path>`, never a silent bounce
- **Login/Register dialogs are shell-owned** — `AuthModals` (`src/features/shell/components/auth-modals/`) renders both `Modal`s from `useAuthModalStore`. Open them from anywhere with `useAuthModalStore.getState().openLogin({ continueWith })` / `openRegister(inviteToken, { continueWith })`, always passing where the user was going (`{ kind: 'href', href }` or `{ kind: 'sell' }`) so sign-in continues without a second tap. Guest gates on the tab bar and Sell FAB use `useShellStore.getState().openGate(reason, opener, continueWith)` (`NavGateSheet` below `lg`, the login dialog at `lg`)
- **URL params** `?login=true`, `?register=true[&invite=]`, `?verified=true`, `?auth_error=true`, `?account_deleted=true` and `?returnTo=` are consumed (toast/dialog + `history.replaceState` strip) by `AuthQueryListener`, the shell's only `useSearchParams` consumer; `returnTo` must be a same-origin path (`sanitizeReturnTo`)
- **Session-wide effects** — guest cart / recently-viewed merges, the two Supabase Realtime channels, the online heartbeat, context-change query invalidation and the sign-out watcher live in `SessionEffects` (mounted once by `AppShell`). Never mount those hooks elsewhere
- **Logout** goes through `useLogout(redirectTo = '/')`: `setSigningOut(true)` → `useContextStore.getState().reset()` → `logout()` → hard redirect
- **Server-side:** API routes use server client from `src/libs/supabase/server.ts` (user JWT from cookies)
- **Client-side:** Components use browser client from `src/libs/supabase/client.ts`
- **Admin operations:** Registration uses admin client from `src/libs/supabase/admin.ts` (bypasses RLS)
- `src/features/auth/context.tsx` provides `useAuth()` hook wrapping Supabase session state

### Database

- Supabase PostgreSQL accessed via `@supabase/supabase-js` + `@supabase/ssr`
- Three client utilities in `src/libs/supabase/`: browser (`client.ts`), server (`server.ts`), admin (`admin.ts`)
- Row Level Security (RLS) policies enforce access control at the database level
- Types generated from Supabase schema via `pnpm db:types` into `src/types/database.ts`

### File Storage

Three Supabase Storage buckets:

| Bucket           | Path Pattern                                | API Route                                                   | Purpose                                        |
| ---------------- | ------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------- |
| `listing-images` | `{user_id}/{listing_id}/{uuid}.webp`        | `src/app/api/listings/upload/route.ts`                      | Listing photo, full size (max 2000x2000 WebP)  |
| `listing-images` | `{user_id}/{listing_id}/thumbs/{uuid}.webp` | `src/app/api/listings/upload/route.ts`                      | Listing photo thumbnail (512x512 cover WebP)   |
| `profile-assets` | `members/{user_id}/avatar.webp`             | `src/app/api/members/avatar/route.ts`                       | Member avatar (200x200 WebP via Sharp)         |
| `profile-assets` | `shops/{shop_id}/avatar.webp`               | `src/app/api/shops/avatar/route.ts`                         | Shop avatar (200x200 WebP via Sharp)           |
| `profile-assets` | `shops/{shop_id}/hero-banner.webp`          | `src/app/api/shops/hero-banner/route.ts`                    | Shop hero banner (max 1800x600 WebP)           |
| `message-images` | `threads/{thread_id}/{msg_id}/{uuid}.webp`  | `src/app/api/messaging/threads/[thread_id]/upload/route.ts` | Message image attachments (max 1200x1200 WebP) |

The three buckets and their storage policies are created by migration
`20261203000000_storage_buckets_and_test_payments.sql` (idempotent; they were hand-made on the hosted
project and missing from every rebuilt stack until then).

RLS policies enforce per-user access. Member assets use user JWT (RLS checks `members/{uid}/*`). Shop assets use admin client in API routes (ownership verified in handler).

**Limits differ per route — check the route before assuming:**

| Route              | Max size | Accepted input                  | Output                                                |
| ------------------ | -------- | ------------------------------- | ----------------------------------------------------- |
| Listing upload     | **20MB** | JPEG, PNG, WebP, **HEIC, HEIF** | full max 2000x2000 WebP q80 + 512x512 cover thumb q68 |
| Member avatar      | 5MB      | JPEG, PNG, WebP, GIF            | 200x200 cover WebP q80                                |
| Shop avatar        | 5MB      | JPEG, PNG, WebP, GIF            | 200x200 cover WebP q80                                |
| Shop hero banner   | 5MB      | JPEG, PNG, WebP, GIF            | max 1800x600 WebP q85                                 |
| Message attachment | 5MB      | JPEG, PNG, WebP, GIF            | max 1200x1200 WebP q80 (max 4 per message)            |

The listing route is the outlier by design: phone cameras produce large HEIC files, so it accepts
Apple's formats and a 20MB ceiling, then normalizes everything to WebP. It is also the only route
that writes a second object (the thumbnail) — anything that deletes or migrates listing photos must
handle the `thumbs/` prefix too. Both sizes live in `src/features/listings/utils/listing-photo-variants.ts`.
Thumbnails written before 2026-12-03 are 400x400; `node scripts/regenerate-thumbnails.mjs` rewrites
them at the current size from the full photo (local stack by default; see the script header).
The thumbnail is cut around the photo's focal point (below). Re-framing a stored photo
(`PATCH /api/listings/[id]/photos/[photoId]`) writes a **new uuid-named** `thumbs/` object and
deletes the old one, so the URL changes with the content and the 31-day cache never serves a stale
crop.

**The `listing-images` path is prefixed with `{user_id}`, not `listings/`.** Storage RLS and the
cascade cleanup in `DELETE /api/auth/delete-account` both key off that prefix (it lists
`listing-images/{userId}` to enumerate a member's photos). Changing the path shape silently breaks
account deletion — orphaning every photo the member ever uploaded.

### Image Handling Standards

All images in Nessi follow a strict pipeline: **validate → optimize → store as WebP → render with `next/image`**.

**Upload (API routes):**

- Validate MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/gif`)
- Enforce the route's file size limit (5MB everywhere except listing photos, which allow 20MB — see the table above)
- Resize via `sharp` with `fit: 'inside'` + `withoutEnlargement: true` (preserves aspect ratio, never upscales). Fixed-size square assets — avatars, thumbnails — use `fit: 'cover'` instead.
- Convert to WebP at 70-85% quality before storing to Supabase Storage
- Store with `contentType: 'image/webp'`

**Rendering (components):**

- **Use `Photo` (`@/components/media/photo`)** for every listing and editorial photo: it is
  `next/image` plus the app's one load-in motion and its one priority rule. Plain `next/image` is
  only for avatars (`Avatar`), form previews and the full-screen `PhotoViewer`. Never a raw `<img>`
  for an uploaded or remote image (the one exception is the local `blob:` preview of a file being
  attached).
- **Cards never animate in.** No entrance, stagger or scroll trigger anywhere (`Reveal` was
  removed). The only load-in motion is the photo fading from its frame's fill when its bytes
  arrive: opacity, `--motion-media`, never on the preloaded image, never when the image is already
  complete at mount (cache, back navigation), nothing under reduced motion. `Photo` does it; the
  frame (a sized parent with `aspect-ratio` or fixed dimensions and a fill: `--surface-sunken`, or
  `--surface-nav` where white text sits on the photo) is the placeholder and reserves the space.
- **One priority image per route, and it is the LCP element.** `<Photo preload>` (preload link +
  `fetchPriority="high"`, eager); in a server component without `Photo`, `preload` +
  `fetchPriority="high"` on `next/image`. `priority` is deprecated in Next 16; do not use it.

  | Route                                          | Priority image                                                   |
  | ---------------------------------------------- | ---------------------------------------------------------------- |
  | `/`                                            | the hero photo                                                   |
  | `/category/[slug]`                             | the category hero                                                |
  | `/listing/[id]`                                | gallery photo 1 (photo 2 mounts on idle, the rest on demand)     |
  | `/shop/[slug]`                                 | the hero banner; the first card only when the shop has no banner |
  | `/member/[slug]`, `/search` results, Saved     | the first card's photo                                           |
  | `/sell`                                        | the hero                                                         |
  | cart, checkout, orders, inbox, hub, info pages | none (text is the LCP)                                           |

  The LCP image is the same element at phone and desktop width on every route, so nothing needs a
  media-conditional preload. Never preload a scroll strip, the shop highlight, an avatar, a message
  image or anything below the fold. Everything else is `loading="lazy"` (`Photo`'s default).

- **Listing cards load only their first photo** until the strip is hovered, touched, focused,
  scrolled or arrowed; the other slides are empty frames until then.
- **Carousels are native CSS scroll-snap, never a library.** `SnapTrack` / `SnapSlide` /
  `useSnapCarousel` (`@/components/media/snap-carousel`) back the listing gallery and
  `PhotoViewer`; the card strip is plain scroll-snap. Swiper was removed on 2026-12-09: it cost
  ~24 KB gzip of JS on the listing page and its CSS sat in every page's render-blocking stylesheet.
- **`sizes` is the real rendered width** (the column less the card's own padding), per layout:

  | Surface                                                                   | `sizes`                                                                              |
  | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
  | `ListingCard layout="grid"` (Saved: beside the dashboard's side nav)      | `(max-width: 767px) calc(50vw - 36px), (max-width: 1023px) calc(33vw - 40px), 250px` |
  | `ListingCard layout="profileGrid"` (shop, member: `ListingGrid wide`)     | `… (max-width: 1439px) calc(25vw - 44px), (max-width: 1535px) 316px, 247px`          |
  | `ListingCard layout="shopRow"` (a shop's "Popular in This Shop")          | `… (max-width: 1439px) calc(33.33vw - 48px), 432px`                                  |
  | `ListingCard layout="results"` (search, category: rail closed by default) | `… calc(33vw - 40px), 250px`                                                         |
  | `ListingCard layout="row"` (Home merchandised rows)                       | `(max-width: 767px) calc(42vw - 33px), (max-width: 1023px) calc(33vw - 40px), 250px` |
  | `ListingCard layout="strip"` (`ListingScrollStrip`)                       | `(max-width: 1023px) 144px, 240px`                                                   |
  | Category tiles (Home, Browse)                                             | `(max-width: 767px) calc(40vw - 22px), 190px`                                        |
  | Heroes (Home, category, sell)                                             | `100vw`                                                                              |
  | Shop banner                                                               | `(max-width: 1439px) 100vw, 1360px`                                                  |
  | Shop card cover (directory: 3-up from lg, 4-up from 1536)                 | `… (max-width: 1439px) calc(33.33vw - 43px), (max-width: 1535px) 437px, 322px`       |
  | Listing gallery stage (the page column less the 440px buy column from xl) | `… (max-width: 1279px) 600px, (max-width: 1439px) calc(100vw - 560px), 880px`        |
  | Cart line photo                                                           | `(max-width: 1279px) 80px, 120px`                                                    |
  | Fixed thumbnails, avatars                                                 | their pixel size (`48px`, `52px`, `64px`, `80px` …)                                  |

  The page column is 1360px at most (`--width-page-max` 1440px less the 40px gutters), on every
  route; a `sizes` value stops growing at 1440px.

  The candidate widths are `images.deviceSizes` / `images.imageSizes` in `next.config.mjs` (capped
  at 1920; small sizes 48–512). Adding a rendering size? Check a candidate covers it at DPR 1–3.

- **Small renderings use the 512px thumbnail.** `listingThumbnail(fullUrl, storedThumbUrl?)`
  (`src/features/listings/utils/listing-thumbnail.ts`) returns `{ src, fallbackSrc, largeSrc,
srcMaxWidth }`: the stored `thumbnail_url`, else the `thumbs/` URL derived from a
  `listing-images` URL, else the full URL (seed and Unsplash photos have no thumbnail). Spread it
  into `Photo`, which loads `fallbackSrc` if the thumbnail 404s and builds its srcset so every
  candidate up to 512w (rendered width × DPR ≤ 512: a phone card at 3x, a desktop card at 2x) is
  the thumbnail and every wider one (a tablet card at 2x, a desktop card at 3x) is the full photo,
  both through the optimizer. Never pass `src` alone where the rendering can pass 512 device px. Use it for cards, rows, cart lines, order and sale thumbnails, checkout,
  the ticker, message context and the gallery's thumbnail rail; never for the gallery stage, the
  viewer, heroes or the shop highlight's wide tiles.
- **Every cropped listing photo honors its focal point.** A seller frames each photo in the photo
  editor; it is stored as `listing_photos.focal_x` / `focal_y` (0–100, percent from the left / top,
  default 50) and the cover's is copied by trigger to `listings.cover_focal_x` / `cover_focal_y`
  for surfaces that read only `cover_photo_url`. `Photo` takes `focus={{ x, y }}` and renders it as
  `object-position`; get the value with `photoFocus(photo)` or `coverFocus(listing)`
  (`src/features/listings/utils/photo-focus.ts`), which return nothing for the center. The
  thumbnail is cut with the same arithmetic, so one `focus` is right for both srcset sources.
  **Adding a cropped rendering of a listing photo:** select `focal_x, focal_y` with the photo (or
  `cover_focal_x, cover_focal_y` with the listing), pass `focus` to `Photo`, and if the frame is a
  new shape add it to `LISTING_PHOTO_FRAMES` (`src/features/listings/utils/photo-frames.ts`), the
  one list the editor's previews, its crop shapes and its smallest-crop rule read.
- **Every frame crops except the full-screen `PhotoViewer`**, so what is cut is decided per image,
  never left to the center. Shapes: listing photos 1:1 (cards, rows, thumbnails), 5:4 (gallery from
  `xl`), 4:3 (shop tiles), up to 4:1 (Home hero, a shop with no banner); shop banners 2:1 on a phone
  to 4:1; avatars 1:1; category photos 1:1 on a phone, 4:3 from `md`. Listing photos carry a focal
  point; avatars and banners are cropped to shape at upload; a category photo sets `imagePosition`
  in `config/categories.ts`. The framing lives in the image or in data, never in a stylesheet.
- **Adding a seeded image:** check it shows the item named. Listing photos are 1200px or more on
  the long side; look at each in a square, in 4:3 and in a 4:1 strip, and if the subject is cut add
  its focal point to `supabase/seeds/photo-framing.sql` (keyed by URL). Banners are 3:1 (`w=1800&h=600`)
  with the subject in the middle third of the width; avatars and category photos are square.
- **Use `fill` layout** when the image should fill its container. Parent must have
  `position: relative` and a size. **Use `width`/`height`** for fixed-size inline images.
- **Always provide `alt` text** — descriptive for content images, empty `alt=""` for decorative
- **`object-fit: cover`** via `style={{ objectFit: 'cover' }}` when using `fill`, or via CSS Modules

**Why this matters:** Nessi is an image-heavy marketplace. `next/image` serves WebP at the right
resolution per device via Vercel's Image Optimization API. Raw `<img>` bypasses all of this —
every user downloads the full original regardless of screen size. Audit and measurements:
`docs/audits/2026-12-03-performance-and-image-audit.md`.

**Config:** `next.config.mjs` `images`: `remotePatterns` for `*.supabase.co` (and the local stack),
`deviceSizes` `[640, 828, 1080, 1200, 1920]`, `imageSizes` `[48, 64, 96, 160, 256, 384, 512]`,
`qualities` `[75]`, `formats` WebP only (the Next docs still recommend it; AVIF doubles the
variants and encodes slower), `minimumCacheTTL` 31 days. The TTL is safe only because every image
URL changes when its content does: listing photos are uuid-named, and the avatar and banner upload
routes append `?v=<upload time>` to objects they overwrite in place. Keep it that way: a new route
that overwrites an object must version its URL too.

### Account Deletion & Cascade Cleanup

Account deletion is gated and handled at the application layer before the auth user is removed:

```
DELETE /api/auth/delete-account
  → Shop ownership check (409 if member owns active shops — must transfer or delete shops first)
  → Storage cleanup:
    → Deletes member avatar from `profile-assets` bucket (`members/{userId}/avatar.webp`)
    → Deletes listing photos from `listing-images` bucket
    → Deletes shop avatars and hero banners from `profile-assets` bucket (`shops/{shopId}/*`)
    → Deletes shop listing photos from `listing-images` bucket
  → Slug cleanup: deletes member's slug from `slugs` table
  → auth.admin.deleteUser()
    → members row CASCADE (FK: members_id_fkey ON DELETE CASCADE)
      → BEFORE DELETE trigger: handle_member_deletion()
        → Releases member slug and owned shop slugs from `slugs` table
        (Storage cleanup is handled in the API layer above, not in the DB trigger)
      → Member row removed
```

**When adding new user-owned resources** (listings, orders, messages, reviews, etc.):

1. Add a FK to `members.id` (or `auth.users.id`) with `ON DELETE CASCADE`
2. If the resource has storage objects, add cleanup logic to `DELETE /api/auth/delete-account` (application layer). The `handle_member_deletion()` trigger only handles slug release — storage cleanup must be done in API routes because Supabase DB triggers cannot call the Storage API.
3. If the resource is a blocking dependency for account deletion (like shop ownership), add an ownership gate in `DELETE /api/auth/delete-account` that returns 409 until the dependency is resolved
4. If the resource has cross-references (e.g., buyer ↔ seller on an order), decide whether to cascade or soft-delete — document the decision in the feature's AGENTS.md
5. Test the full deletion chain before shipping

### Key Directories

- `src/features/auth/` — Auth domain: services, types, validations, context, form components (see its AGENTS.md)
- `src/features/members/` — Members domain: profile data, onboarding wizard, account settings, avatar upload (see its AGENTS.md)
- `src/features/listings/` — Listings domain: types, services, hooks, components for the full listing lifecycle — create wizard, edit wizard, photo management, status actions (see its AGENTS.md)
- `src/features/checkout/` — Checkout: signed-in cart-to-payment flow at `/checkout` (address → review → pay with the Stripe Payment Element), server-computed totals stored on a `checkouts` row, confirmation that waits for the webhook-created orders (see its AGENTS.md)
- `src/features/reviews/` — Reviews: one buyer-to-seller review per released order (1–5 stars, optional text), public, feeding `average_rating` / `review_count` on members and shops (see its AGENTS.md)
- `src/features/orders/` — Orders domain: escrow lifecycle (paid → shipped → delivered → verification → released), buyer/seller pages, Stripe Transfer, cron auto-release/auto-deliver (see its AGENTS.md)
- `src/features/addresses/` — Addresses domain: saved shipping addresses with CRUD, 5-cap, default management (see its AGENTS.md)
- `src/features/shops/` — Shops domain: types, services, hooks for shop management (see its AGENTS.md)
- `src/features/messaging/` — Messaging domain: buyer-seller threads, direct messages, offer negotiations, safety filter, types + server/client services (see its AGENTS.md)
- `src/features/notifications/` — Notifications domain: `/dashboard/notifications` page (Load more to the 100-row cap), unread dot on the TopBar account avatar, Supabase Realtime invalidation, server-side dispatch (see its AGENTS.md)
- `src/features/blocks/` — Blocks domain: view and unblock blocked members from account settings, optimistic unblock (see its AGENTS.md)
- `src/features/watchlist/` — Watchlist domain: watch/unwatch listings, price drop email alerts via Vercel Cron, optimistic UI (see its AGENTS.md)
- `src/features/reservations/` — Reservations domain: checkout-time inventory locking for 1-of-1 listings, 10-minute TTL, partial reservation support, admin client for cross-user status mutations (see its AGENTS.md)
- `src/features/email/` — Email domain: Resend client, generic sender, branded templates with shared layout (see its AGENTS.md)
- `src/features/webhooks/` — Webhooks domain: Stripe webhook ingestion, signature verification, event deduplication, handler registry (see its AGENTS.md)
- `src/features/context/` — Context switching: Zustand store for member/shop identity switching (see its AGENTS.md)
- `src/features/shell/` — App shell: route registry (`config/routes.ts`), `AppShell`, TopBar/BottomTabBar orchestration hooks, `useShellStore` + `useAuthModalStore`, `SessionEffects`, `AuthQueryListener`, `AuthModals`, sell entry + nav gates, context sheet (see its AGENTS.md)
- `src/features/dashboard/` — Account hub at `/dashboard`: `AccountHub`, `useHubSummary`, `deriveHubStats`, KPI / quick-action / sparkline / activity tiles (see its AGENTS.md)
- `src/features/shared/` — Shared hooks (use-form, use-form-state) and types (FormState)
- `src/app/api/` — API routes (auth, listings, upload)
- `src/app/(frontend)/` — UI pages (App Router with route group)
- `src/components/` — Shared React components: controls, layout, navigation, indicators
- `src/types/` — Generated/infra types (database.ts)
- `src/libs/` — Infrastructure: Supabase clients (`supabase/`), query client (`query-client.ts`), providers (`providers.tsx`), Zustand utilities (`create-selectors.ts`), text moderation (`moderation/` — see its AGENTS.md)
- `src/styles/` — SCSS with variables, mixins, and utilities
- `src/assets/` — Brand assets only (logos). UI icons use `react-icons`.

### Feature Organization

Domain-specific code lives in `src/features/{domain}/` with its own services, types, validations, hooks, and components. Each feature has a `AGENTS.md` for AI-assisted context. Shared UI primitives remain in `src/components/`, shared hooks and types in `src/features/shared/`.

When adding a new feature domain:

1. Create `src/features/{domain}/` with relevant subdirectories
2. Add a `AGENTS.md` documenting the feature's architecture and patterns
3. Place Tanstack Query hooks in `features/{domain}/hooks/`
4. Place Zustand stores in `features/{domain}/stores/` (when needed)
5. Keep API routes in `src/app/api/{domain}/` (Next.js requirement)
6. Every API route handler **must** have a description comment (single-line `//` or JSDoc `/** */`) immediately above the `export async function`. These are extracted automatically for the docs site. Write for a product person, not a developer (e.g., `// Send a shop invite to a new member via email`).

### Feature Domain Classification (nessi-docs)

Features in this repo map to **domains** in nessi-docs for visualization grouping. Domain assignment is maintained in `nessi-docs/src/data/transforms/features.ts` (`FEATURE_TO_DOMAIN`) and `nessi-docs/src/constants/domains.ts`. When a feature grows significantly, it may need to be **promoted** to its own domain. A feature should be evaluated for domain promotion when it meets 3+ of these signals:

1. **Own dashboard section** — has dedicated routes under `/dashboard/`
2. **Own permission model** — feature-gated beyond basic auth (e.g., shop permissions)
3. **Own infrastructure** — requires realtime, storage buckets, queues, or other infra beyond tables
4. **Cross-domain reach** — touches 3+ existing domains as a dependency or integration point
5. **Scale** — >10 components OR >8 endpoints OR >10 hooks
6. **Own entity cluster** — owns 3+ database tables forming a cohesive data model

When building a feature that hits these thresholds, flag it for domain evaluation in nessi-docs. New feature slugs missing from `FEATURE_TO_DOMAIN` will be **silently excluded** from all domain views in the docs app.

### State Management

- **Server state (data fetching):** Tanstack Query (`@tanstack/react-query`). All data fetching should use `useQuery`/`useMutation` hooks, not `useEffect` + `useState`. Query hooks live in `features/{domain}/hooks/`. The `QueryClientProvider` is configured in `src/libs/providers.tsx` with 60s default `staleTime`.
- **Client state (UI/app state):** Zustand for cross-component client state (cart, filters, multi-step flows). Stores live in `features/{domain}/stores/`. Use the `createSelectors` utility from `src/libs/create-selectors.ts` for auto-generated typed selectors (`useStore.use.propertyName()`). Shell UI state (search overlay, gates, account menu, context sheet, pending sell) lives in `src/features/shell/stores/shell-store.ts`; auth dialogs in `src/features/shell/stores/auth-modal-store.ts`.
- **Auth state:** Supabase `onAuthStateChange` via `AuthProvider` in `src/features/auth/context.tsx`. Access with `useAuth()`.
- **Server-rendered first paint (perf audit P-1/P-2):** signed-in routes (dashboard layout, `/cart`,
  `/checkout`) read the member with `getServerUser()` and wrap the page in `<AuthSeed user>`, so
  `useAuth()` is resolved on the first render; `AuthProvider`'s own lookup still runs and wins.
  Pages prefetch their primary query on the server into a per-request `makeServerQueryClient()`
  (`src/libs/query-client-server.ts`) and pass `dehydrate(...)` to a `HydrationBoundary`, under the
  exact key the hook reads, using the user-scoped server client. Never read cookies in a layout
  above public pages (it makes them dynamic), never prefetch a shop-context read (the context lives
  in localStorage), and never put personalized data in a shared cache. `/search` and
  `/category/[slug]` render the first results page the same way (`search-params.ts` is the one
  URL ↔ query translation both sides use).

### Icons & Brand Assets

- **UI icons:** Use `react-icons` — it's tree-shakeable and already used throughout the codebase. Import from icon sets like `react-icons/hi` (Heroicons) or `react-icons/fa` (Font Awesome). Do not add custom SVGs for standard UI icons.
- **Brand assets:** `src/assets/logos/` — Nessi logos and brand marks only. These are imported as React components via `@svgr/webpack` (e.g., `import LogoFull from '@/assets/logos/logo_full.svg'`).
- **Static files:** `public/` — for files served at a URL (favicons, robots.txt, OG images). Not for icons or logos used in components.

### Styling

SCSS with CSS Modules for component-scoped styles. Every design value is a token in `src/styles/tokens.scss`; every stylesheet reaches the mixins and the breakpoint scale through `@use '@/styles/ds' as *;` (`src/styles/mixins/breakpoints.scss` holds the breakpoints). CSS Modules use flat class names (not BEM) since module scoping makes BEM redundant.

**Mobile-first is mandatory.** Nessi is a consumer marketplace — the majority of users browse, buy, and list gear on their phones. All styles must be written for the smallest screen first, then progressively enhanced with `@include breakpoint()` for larger viewports. Never write `max-width` media queries or desktop-first styles that get overridden downward. See `src/styles/AGENTS.md` for the full mobile-first guide.

### SEO

- Root metadata with title template (`%s | Nessi`) in `src/app/(frontend)/metadata.ts`
- Product detail pages use `generateMetadata()` for dynamic titles, descriptions, and OG images
- Next.js image optimization enabled with Supabase Storage remote patterns

### Error Handling

- `error.tsx` boundaries at root and dashboard levels for graceful error recovery
- `not-found.tsx` for 404 pages
- `loading.tsx` for navigation transition states
- API routes use try/catch with structured error responses

### Path Alias

`@/*` maps to `./src/*` (configured in tsconfig.json).

## Environment Variables

Required in `.env.local` (see `.env.local.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_APP_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CRON_SECRET`.

## Observability

- **Vercel Analytics** (`@vercel/analytics`) — page views, visitors, referrers. Auto-enabled on Vercel.
- **Vercel Speed Insights** (`@vercel/speed-insights`) — real user Core Web Vitals. Auto-enabled on Vercel.
- Both are included in the root layout and require no configuration.

## Naming Conventions

All file and folder names use **kebab-case**, enforced by `eslint-plugin-check-file`:

- **TypeScript files:** `use-form-state.ts`, `product-card.tsx` (not `useFormState.ts` or `ProductCard.tsx`)
- **SCSS modules:** `button.module.scss`, `product-card.module.scss` (not `Button.module.scss`)
- **Folders:** `forgot-password-form/`, `product-card/` (not `forgotPasswordForm/`)
- **Exceptions:** Next.js dynamic routes `[id]` and route groups `(frontend)` are excluded from enforcement
- **Exports:** React components use PascalCase (`export default function LoginForm`), hooks use camelCase with `use` prefix (`export function useAllProducts`)

## Capitalization

**Title Case for names, sentence case for sentences** (the owner's decision, 2026-12-28: "I want title
case across the site"; it replaces the sentence-case rule of 2026-12-03).

- **Title Case** for anything that names a page, a section, a thing or an action: page, section, card and
  dialog titles, browser tab titles, buttons and stand-alone links, navigation, tabs and steppers, chips,
  badges and status labels, filter and sort options, form labels, column headers, menu items, short titles
  of toasts, banners and empty states, email headings and buttons, and an `aria-label` that names a control.
- **Sentence case** for anything read as prose: body copy, helper text, placeholders, tooltips, error and
  validation messages, descriptions, screen-reader announcements, counts and data lines ("Sold 3 days ago"),
  email subject lines, links inside a sentence, and a title that is an error ("Couldn’t save your
  changes"), a question ("Delete this listing?") or ends in punctuation ("Pay now."). A short title that
  makes a statement is still a title: "Your Order Shipped", "Your Cart Is Empty" (the owner, 2026-12-28). Never re-case what a member typed.
- **Small words stay small**: a, an, the; and, but, or, nor, for, so, yet; prepositions of four letters or
  fewer (to, of, in, on, at, by, with, from). Always capitalize the first and the last word, the word after
  a colon or a dash, and a phrasal verb's particle. Five examples: "Add to Cart", "Sign In to Check Out",
  "More from This Shop", "Price: Low to High", "Set Up Payouts".
- **Write it in the string**, never with `text-transform`. Brands, acronyms and units keep their own spelling.
- **Change the label, its tests and its e2e references together**: the component, `__tests__`, `e2e/`, the
  fixture in `/dev/components`, and any doc that quotes it.
- **The converter is `src/test-utils/title-case.ts`** (`titleCase`, `isTitleCase`). Two guards read it:
  `src/test-utils/__tests__/title-case-labels.test.ts` (labels exported as data) and `src/libs/ui-copy`
  (button labels). A new list of labels goes into the first.

## Code Quality

- **ESLint** — `next/core-web-vitals` + `next/typescript` + `eslint-config-prettier` + `eslint-plugin-check-file`. `@typescript-eslint/no-explicit-any` is disabled.
- **Prettier** — Single quotes, trailing commas, 100 char width. Config in `.prettierrc`.
- **Stylelint** — `stylelint-config-standard-scss`. Config in `.stylelintrc.json`.
- **Vitest** — Unit tests with `@testing-library/react` and happy-dom. Config in `vitest.config.mts`.
- **A behavior test asserts behavior** — reading a stylesheet with `readFileSync`, or asserting an element
  carries `styles.someClass`, is not one. `vitest.config.mts` sets no `css` option, so no stylesheet ever
  loads and a CSS-module import is a proxy that invents `_<key>_<file hash>` for any key, real or
  misspelled — the assertion checks the proxy, not the code.
- **TypeScript** — `strict: true`. Run `pnpm typecheck` for standalone type checking.
- **CI** — GitHub Actions runs lint, lint:styles, lint:css-keys, typecheck, format:check, test:run, and build on every PR and push to main.
- **Layout measures are mixins too.** `src/styles/mixins/layout.scss` defines `dashboard-page` and
  `dashboard-form-page`. Before them the dashboard's pages capped themselves at four different
  widths, so the content column moved as you navigated beside a sidebar that did not.
- **Typography is a mixin, not a per-page decision.** `src/styles/mixins/typography.scss` defines
  `page-title` (the `<h1>` naming a page) and `section-title` (the `<h2>` naming a block within
  one), plus `display-title`, `band-title`, `card-title`, `dialog-title`, `micro-label` and
  `chip-label` for the other recurring treatments. Consume them; never restate their declarations.
  Uppercase is a lint error outside that file. Before they existed the same `<h1>` rendered
  at seven different sizes across the app — every one tokenized, none of them designed.

## Accessibility (WCAG 2.1 AA)

Accessibility is a requirement, not a nice-to-have. Run `/a11y-audit` before committing UI features.

- **All form inputs** must have: `aria-required` on required fields, `aria-describedby` linking to error messages, `aria-invalid` on error state, correct `autocomplete` attribute
- **All buttons** must have: `aria-busy` when in loading state, `aria-label` when icon-only
- **All modals** must have: `aria-labelledby` or `aria-label`, focus trap (Tab cycles within modal), focus restoration on close
- **All notifications** must have: `role="status"` or `role="alert"` with `aria-live`, decorative icons use `aria-hidden="true"`
- **All interactive elements** must have: visible focus indicator (`:focus-visible`), minimum 44x44px tap target on mobile
- **Screen reader text** — use the `.sr-only` global class for visually hidden but accessible text

## AI Development Fleet

Nessi uses a fleet of Claude Code skills and agents for autonomous feature development. Skills live in `.claude/skills/`, agents in `.claude/agents/`. The Conductor pipeline (`.conductor/AGENTS.md`) orchestrates ticket-to-PR automation.

### Key Workflows

- **`/feature-pipeline "{feature}"`** — End-to-end: competitor research → design spec → tickets → conductor
- **`/design-spec "{feature}"`** — Research C2C marketplace patterns, generate a design specification (replaces Figma comps)
- **`/ticket-gen "{feature}"`** — Break a feature into conductor-ready GitHub issues
- **`/conductor start #N`** — Autonomous ticket → PR pipeline

### Quality Gates

- **`/preflight`** — Build, lint, typecheck, format, tests, UI verification, accessibility (WCAG 2.1 AA)
- **`/audit`** — Combined code quality + marketplace UX + accessibility dashboard
- **`/marketplace-audit`** — C2C UX audit against competitor best practices
- **`/a11y-audit`** — WCAG 2.1 AA accessibility audit with Playwright browser testing
- **`/ui-test`** — Playwright smoke tests (page renders, console errors, interactions)

### Development Tools

- **`/feature-scaffold "{domain}"`** — Create `src/features/{domain}/` with AGENTS.md, types, services, hooks
- **`/db-migrate "{change}"`** — Generate Supabase SQL migrations with RLS policies
- **`/write-tests "{file}"`** — Generate Vitest tests following project patterns
- **`/debug "{problem}"`** — 7-step investigation protocol (reproduce → isolate → fix → verify)
- **`/ui-design "{spec or path}"`** — Design new components, audit existing ones, or build from a spec
  - Design mode: `/ui-design "hero banner with image overlay"` — creates new component from description
  - Audit mode: `/ui-design "audit: src/features/shops/components/"` — audits existing components
- **`/ds-sync "{url}"`** — Sync a design system URL into the codebase: extracts tokens via Playwright, diffs against current SCSS foundation, interviews about naming/migration, writes implementation spec
- **`/ds-sync-components "{url}"`** — Extract atomic design components from a design system URL and scaffold React + SCSS files with smart placement

### Tech Expert Skills (auto-trigger on file edits)

- **`/ask-supabase`** — Auth, RLS, schema, Storage (triggers on `src/libs/supabase/*`, `database.ts`)
- **`/ask-nextjs`** — App Router, rendering, proxy.ts (triggers on `src/app/**`, `next.config.*`)
- **`/ask-vercel`** — Deployment, env vars, functions (triggers on `vercel.json`)
- **`/ask-scss`** — Styling, responsive, tokens (triggers on `*.module.scss`, `src/styles/**`)
- **`/ask-state`** — Tanstack Query + Zustand (triggers on `*/hooks/*`, `*/stores/*`)

### Agents (16 total — invoked by skills, not directly)

| Layer     | Agents                                                                                                                                 |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Conductor | plan-architect, task-executor, phase-verifier, review-orchestrator, finding-resolver, debug-investigator, pr-creator, ticket-generator |
| Design    | ux-researcher, marketplace-audit, ui-designer, ds-sync, ds-sync-components                                                             |
| Testing   | test-author, ui-tester, a11y-auditor                                                                                                   |
| Debugging | browser-debug                                                                                                                          |

### Skill Authoring Notes

When creating new skills for this project:

- Use `user-invocable: true` (hyphenated, not underscored)
- Use `argument-hint: "quoted string"` (not `arguments:` YAML blocks)
- Use `metadata.filePattern` for dynamic triggers
- MCP namespace: `mcp__plugin_context7_context7__*` (fully qualified, not short-form)

## Launch Checklist

Pre-production items are tracked in `docs/launch-checklist.md`. Add items there whenever something is "good enough for now, fix before launch."

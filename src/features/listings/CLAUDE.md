# Listings Feature

## Overview

Listings are the core marketplace entities in Nessi — individual items posted for sale by members or shops. This feature provides the full data layer (types, services, hooks), validations, UI components, and pages for creating, editing, and managing listings. Related tickets: #21 (photo infrastructure), #5 (create wizard), #7 (edit wizard).

## Architecture

- **types/listing.ts** — Database-derived types: `Listing`, `ListingInsert`, `ListingUpdate`, `ListingStatus`, `ListingWithPhotos`, `ListingDraft`, `ListingCondition`, `ListingCategory`, `SellerProfile`, `ListingDetailData`
- **types/listing-photo.ts** — Photo types: `ListingPhoto`, `ListingPhotoInsert`, `ListingPhotoUpdate`, `UploadResult`
- **types/search.ts** — Search types: `SearchFilters` (URL param-driven filter state), `AutocompleteSuggestion`, `SearchSuggestion`
- **types/recommendation.ts** — Recommendation types: `RecommendationContext` (union of 3 modes), `SimilarParams`, `SellerParams`, `AlsoLikedParams`, `RecommendationsParams` (discriminated union), `RecommendationsResponse`
- **constants/condition.ts** — `CONDITION_TIERS` (6-tier array with labels and descriptions; the per-tier chip colors are DS tokens and live in `components/condition-badge/condition-badge.module.scss`), `CATEGORY_PHOTO_GUIDANCE` (per-category photo tips), `ConditionTier` type
- **constants/category.ts** — `LISTING_CATEGORIES` (10 categories with labels and react-icons), `getCategoryLabel()`, `getCategoryIcon()`
- **constants/search.ts** — `SEARCH_OVERLAY_INPUT_ID` (`'search-overlay-input'`): DOM id of the overlay input. `SearchPill` (`src/features/shell/components/search-pill/`) opens the overlay inside `flushSync` and focuses this element synchronously so iOS shows the keyboard on the first tap
- **`@/features/shared/utils/format.ts`** — `formatPrice(cents, { showCents? })`, `formatPriceExact(cents)`, `calculateFee(cents)`, `calculateNet(cents)` — shared currency formatters (not listing-specific, lives in shared). `formatPrice` drops trailing zero cents (14000 → `$140`) and keeps real ones (2999 → `$29.99`); **`formatPriceExact` always pads to two decimals and is what every money-critical ledger surface must use** — the fee breakdown, order totals, payouts, the account hub's available balance
- **services/listing.ts** — Client-side service functions calling API routes via `@/libs/fetch` helpers (`getListings`, `getListingById`, `createListing`, `updateListing`, `deleteListing`, `updateListingStatus`, etc.)
- **services/listing-photo.ts** — Photo upload/delete services calling API routes
- **services/listing-server.ts** — Server-side Supabase queries: `getListingByIdServer`, `getListingWithSellerServer` (listing + seller profile), `getListingsByMemberServer`, `getListingsByShopServer`, `getActiveListingsServer`
- **services/recommendation-server.ts** — Server-side recommendation queries: `getRecommendationsServer` with 3 context modes (similar, seller, also_liked). Uses `CONDITION_TIERS` for adjacent condition filtering in similar mode. Calls `getRecentlyViewedIds` from `@/features/recently-viewed` for also_liked mode.
- **services/recommendation.ts** — Client-side recommendation service: `getRecommendations(params)` calling `GET /api/listings/recommendations` via fetch helper
- **services/search.ts** — Client-side search services: `searchListings()`, `getAutocompleteSuggestions()`, `trackSearchSuggestion()`
- **config/categories.ts** — Category SEO config with `getCategoryBySlug()`, `CATEGORY_MAP`, `VALID_CATEGORY_SLUGS`
- **config/species.ts** — `SPECIES_LIST` (15 common fishing species with value/label pairs), `Species` type
- **config/us-states.ts** — `US_STATES` (50 states + DC, sorted alphabetically by label)
- **hooks/use-listings.ts** — Tanstack Query hooks for listing data fetching and mutations
- **hooks/use-listing-photos.ts** — Tanstack Query hooks for photo upload and delete
- **hooks/use-search.ts** — `useSearchListingsInfinite` (infinite query for search), `useTrackSearchSuggestion` (fire-and-forget mutation)
- **hooks/use-autocomplete.ts** — `useAutocomplete` (debounced query, 200ms, min 3 chars, 30s staleTime)
- **hooks/use-debounced-value.ts** — Generic `useDebouncedValue<T>(value, delay)` hook
- **hooks/use-search-filters.ts** — `useSearchFilters` — reads/writes all filter state from URL params, single source of truth
- **hooks/use-recommendations.ts** — `useRecommendations(args)` — Tanstack Query hook for fetching recommendations with per-context enabled guards and query keys
- **components/photo-manager/** — Multi-photo upload, reorder, and delete UI for listing creation and editing
- **components/condition-badge/** — Color-coded pill displaying condition tier with hover/tap popover description
- **components/condition-selector/** — Vertical radio list for selecting condition tier in create wizard. Passing `category` reveals that category's photo guidance in a shared `CollapsibleCard variant="flat"` — the selector no longer owns an accordion of its own, so there is no accordion CSS in `condition-selector.module.scss`
- **components/condition-filter/** — Multi-select checkbox group for filtering listings by condition, with optional count badges. This and the category, species and listing-type filters are thin wrappers over the shared `FilterOptionList` (`@/components/controls`) and own no stylesheet
- **components/autocomplete/** — Keyboard-navigable autocomplete dropdown with ARIA listbox roles
- **components/search-overlay/** — Full-screen mobile search overlay with focus trap, scroll lock, portal to `#modal-root`. Opened via `useShellStore.getState().openSearch()`. The input is a labelled `role="combobox"` (`id={SEARCH_OVERLAY_INPUT_ID}`, `aria-expanded`), the form is a `role="search"` landmark, the clear button is 44×44. `RecentSearches` / `SearchQuickCategories` children activate on `onClick` (keyboard-safe) and call `preventDefault()` on `onMouseDown` so the desktop combobox keeps focus
- **components/filter-panel/** — Desktop 240px left rail + mobile bottom sheet, renders all filter groups
- **components/filter-chip/** — Removable filter pill with accessible X button
- **components/filter-chips/** — Container rendering one chip per active filter + "Clear all filters" link
- **components/category-filter/** — Multi-select checkbox for 10 categories (follows ConditionFilter pattern)
- **components/price-range-filter/** — Dual min/max dollar inputs, debounced 500ms, emits cents
- **components/boolean-filter/** — Label + Toggle row for boolean filters (e.g., "Free shipping")
- **components/state-filter/** — Native select dropdown for US states
- **components/species-filter/** — Multi-select checkbox for 15 species with count badges
- **components/listing-type-filter/** — Multi-select checkbox for Used/Custom/New

## Database Schema

### listings table

| Column               | Type                          | Notes                                                           |
| -------------------- | ----------------------------- | --------------------------------------------------------------- |
| id                   | uuid                          | Primary key                                                     |
| seller_id            | uuid                          | FK → auth.users.id (ON DELETE CASCADE)                          |
| member_id            | uuid \| null                  | FK → members.id (null if sold via shop context)                 |
| shop_id              | uuid \| null                  | FK → shops.id (null if sold via member context)                 |
| title                | text                          | Required                                                        |
| description          | text \| null                  |                                                                 |
| price_cents          | integer                       | Price in cents (e.g., 1999 = $19.99)                            |
| category             | listing_category enum         | Required                                                        |
| condition            | listing_condition enum        | Required                                                        |
| status               | listing_status enum           | draft \| active \| sold \| archived                             |
| brand                | text \| null                  |                                                                 |
| model                | text \| null                  |                                                                 |
| quantity             | integer                       | Default 1                                                       |
| weight_oz            | integer \| null               |                                                                 |
| shipping_paid_by     | shipping_paid_by enum \| null |                                                                 |
| shipping_price_cents | integer \| null               |                                                                 |
| cover_photo_url      | text \| null                  | Denormalized from listing_photos for fast queries               |
| location_city        | text \| null                  |                                                                 |
| location_state       | text \| null                  |                                                                 |
| attributes           | jsonb                         | Default `{}`. Per-category gear specs — see Attributes          |
| local_pickup         | boolean                       | Default false. Seller hands it over in person — see Fulfillment |
| is_visible           | boolean                       | Default true                                                    |
| view_count           | integer                       | Incremented on detail page view                                 |
| favorite_count       | integer                       | Denormalized from favorites table                               |
| inquiry_count        | integer                       | Denormalized from inquiries table                               |
| search_vector        | tsvector                      | Full-text search, maintained by trigger                         |
| published_at         | timestamptz \| null           | Set when status → active                                        |
| created_at           | timestamptz                   |                                                                 |
| updated_at           | timestamptz                   |                                                                 |
| sold_at              | timestamptz \| null           | Set when status → sold                                          |
| watcher_count        | integer                       | Watcher count (displayed in quick-edit price)                   |
| deleted_at           | timestamptz \| null           | Soft delete                                                     |

### listing_photos table

| Column        | Type         | Notes                                              |
| ------------- | ------------ | -------------------------------------------------- |
| id            | uuid         | Primary key                                        |
| listing_id    | uuid         | FK → listings.id (ON DELETE CASCADE)               |
| image_url     | text         | Full-resolution WebP URL in Supabase Storage       |
| thumbnail_url | text \| null | Resized thumbnail WebP URL (generated on upload)   |
| position      | integer      | Display order (0-based); used for photo reordering |
| created_at    | timestamptz  |                                                    |

## Attributes (audit M3)

`config/attributes.ts` (`LISTING_ATTRIBUTES`, `getCategoryAttributes`) is the one definition of each
category's gear specs: rods (type, length, power, action, pieces), reels (type, size, retrieve, gear
ratio, max drag), and so on; `other` has none. A field is a `select` (stored verbatim), a `number`
with an optional unit and min/max (`integer` for counts), or short `text` (trimmed, `maxLength`).
Every attribute is optional. Keys are storage names — renaming one orphans existing values.

- **Server:** `validations/listing-write.ts` (`checkListingWriteFields`) runs in `POST /api/listings`
  and `PUT /api/listings/[id]` after the whitelist: `attributes` are validated against the category
  being written, else the stored one (`validations/attributes.ts`: unknown keys rejected, values
  type-checked, empty values dropped, 400 on failure); a category change with no `attributes` in the
  same write clears them; `local_pickup` must be a boolean.
- **Wizards:** `create-wizard/steps/attribute-fields.tsx` renders the category's fields in the
  Details step, outside that step's react-hook-form provider (standalone controls writing to the
  wizard store). `detailsSchema` runs the same validator. `CategoryConditionStep` clears
  `attributes` when the category changes. The edit wizard checks attributes before saving.
- **Listing page:** `utils/listing-attributes.ts` (`formatListingAttributes`) → spec rows after
  Condition/Brand/Model/Category, with labels and units; empty or invalid values are omitted.
- **Search:** `search_vector` indexes attribute _string_ values at weight C
  (`jsonb_to_tsvector(..., '["string"]')`, migration `20261201000500`). Numbers are not indexed.
- **Drafts:** `listing_drafts` (a generic JSON blob) is unused by the app; drafts are `listings`
  rows with `status = 'draft'`, so they carry both new columns.

## Fulfillment: shipping and local pickup (audit M4)

Two columns express every offer; there is no third "fulfillment" column:

| `shipping_paid_by` | `local_pickup` | Meaning                                 |
| ------------------ | -------------- | --------------------------------------- |
| set                | false          | Ships only                              |
| set                | true           | Ships, or the buyer collects it         |
| NULL               | true           | Pickup only (no shipping price needed)  |
| NULL               | false          | Neither — legacy rows; cannot be bought |

Pickup happens at `location_city, location_state`. **Never store or show a street address**; the
exact spot is arranged by message after the sale. The migration backfilled `local_pickup = true`
on every row with `shipping_paid_by IS NULL`, because that is what the wizard's "Local pickup
only" always meant.

`utils/fulfillment.ts` is shared by the listing page, cart and checkout: `getFulfillmentOptions`,
`resolveFulfillment(listing, choice)` (buyer's per-line choice if offered → else shipping if it
ships → else pickup → else null), `pickupLocationLabel`, `describeListingFulfillment` (the line
under the price: "Shipping $18 · or local pickup in Duluth, MN", "Local pickup in Eureka Springs,
AR", "Shipping quoted by the seller" for buyer-paid with no rate).

Sell wizard: the Pricing step's "Local pickup only" (`shippingPreference: 'local_pickup'`) skips
the Shipping step and asks for the pickup city and state there; the Shipping step asks for the
buyer-paid **shipping price** (required — checkout refuses buyer-paid listings without one) and
offers "Also offer local pickup" (`localPickup`) with the same city/state fields
(`pickup-location-fields.tsx`). Watercraft get a nudge toward pickup in both places.

## API Routes

All listing API routes live in `src/app/api/listings/`:

### Photo Upload

`POST /api/listings/upload`

- Requires authenticated session
- Accepts `file` (image) + `listingId` in `multipart/form-data`
- Validates MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/heic`, `image/heif`), 20MB limit — this route accepts Apple's camera formats and a larger ceiling than every other upload route in the app, because listing photos come straight off a phone
- Processes with `sharp`:
  - Full image: resizes to max 2000x2000 (`fit: 'inside'`, `withoutEnlargement: true`), WebP 80%
  - Thumbnail: resizes to 512x512 (`fit: 'cover'` for square crop), WebP 68% at effort 6; both sizes live in `utils/listing-photo-variants.ts`
- Stores both at `{user_id}/{listing_id}/{uuid}.webp` and `{user_id}/{listing_id}/thumbs/{uuid}.webp` in the `listing-images` bucket. The `{user_id}` prefix is what storage RLS and the account-deletion cleanup key off — see the root `CLAUDE.md` File Storage section before changing it.
- Inserts a `listing_photos` row with `image_url`, `thumbnail_url`, and `position` (count of existing photos)
- Returns `{ photo: ListingPhoto }`

### Photo Delete

`DELETE /api/listings/upload/delete`

- Requires authenticated session; the storage path must start with the caller's id
- Accepts `{ imageUrl, thumbnailUrl }` and removes those **storage objects only** — it does not
  touch the `listing_photos` row. The wizards do not use it.

### Photo order (and removal)

`PUT /api/listings/[id]/photos` — `{ order: string[] }`, the listing's final photo ids. Photos left
out are deleted (row + full and `thumbs/` objects, only under the seller's own folder), the rest
take positions 0..n-1, and `cover_photo_url` follows the first. Planned by the pure
`utils/photo-sync.ts` (`planPhotoSync`). The wizards call it through
`utils/commit-wizard-photos.ts`: upload the new files, then save the whole order.

### Listings CRUD

`GET /api/listings` — Public paginated listing search with filters (`category`, `condition`, `search`, `minPrice`, `maxPrice`, `sort`, `page`, `limit`). Always filters `deleted_at IS NULL` and `status = 'active'`. Returns `{ listings, total, page, limit }`.

`POST /api/listings` — Authenticated. Creates a listing (defaults to `status: 'draft'`). Sets `seller_id` from user.

`GET /api/listings/[id]` — Public. Single listing with photos joined. 404 if not found or soft-deleted.

`PUT /api/listings/[id]` — Authenticated + ownership. Updates listing fields.

`DELETE /api/listings/[id]` — Authenticated + ownership. Soft-delete (sets `deleted_at` and `status: 'deleted'`).

`POST /api/listings/[id]/view` — Public. Increments `view_count` by 1.

`PATCH /api/listings/[id]/status` — Authenticated + ownership. Status transitions: `draft→active` (sets `published_at`), `active→archived`, `active→sold`, `archived→active`, `draft→deleted`. A buyer's live checkout hold refuses it (and `DELETE`) with 409 `code: 'checkout_hold'`; a lapsed hold (`reserved` with no live row) is swept and treated as `active`. See `src/features/reservations/CLAUDE.md`.

`GET /api/listings/search` — Public. Full-text search with filters + trigram fallback for typo tolerance. Params: `q`, `category`, `condition`, `price_min`, `price_max`, `location_state`, `free_shipping`, `species`, `listing_type`, `sort`, `page`, `limit`. Falls back to ilike on title/brand when FTS returns 0 results. Returns `{ listings, total, page, limit }`.

`GET /api/listings/autocomplete` — Public. Returns up to 8 suggestions from `search_suggestions` (popularity), listing titles (prefix), and category names. Requires `q` param >= 3 chars.

`POST /api/listings/search-suggestions` — Public. Upserts search term into `search_suggestions` table (increments popularity or inserts with popularity=1). Fire-and-forget from client.

`GET /api/listings/seller` — Authenticated. Returns all listings for the current user (all statuses except soft-deleted). Supports `status` query param filter.

`GET /api/listings/drafts` — Authenticated. Returns user's draft listings.

`POST /api/listings/drafts` — Authenticated. Creates an empty draft with default values.

`DELETE /api/listings/drafts` — Authenticated + ownership. Hard-deletes a draft (only `status: 'draft'`).

`POST /api/listings/[id]/duplicate` — Authenticated + ownership. Creates a new draft by copying fields from any non-deleted listing (active, sold, archived, or draft). Copies: title, description, category, condition, price_cents, shipping_paid_by, shipping_price_cents, weight_oz, brand, model, quantity, location_city, location_state, attributes, local_pickup. Does NOT copy: photos, cover_photo_url, published_at, sold_at, counts, search_vector. Uses `X-Nessi-Context` header for member/shop identity on the new draft. Returns 201 with the new `ListingWithPhotos` (empty photos array).

`GET /api/listings/followed-sellers` — Authenticated. Returns up to 20 recent active listings from members and shops the user follows. Queries the `follows` table to find followed member/shop IDs, then fetches matching active listings ordered by `published_at` descending. Returns `{ listings: ListingWithPhotos[] }` with `AUTH_CACHE_HEADERS`. Returns 401 for unauthenticated requests, `{ listings: [] }` for users with no follows.

`GET /api/listings/recommendations` — Public. Returns up to 12 recommended listings based on context mode. Params: `context` (required: `similar`, `seller`, or `also_liked`). **similar**: requires `listingId`, `category`, `condition` — returns same-category listings with adjacent condition tiers (using `CONDITION_TIERS` ordering). **seller**: requires `sellerId`, optional `shopId` — returns listings from the same seller/shop. **also_liked**: optional `listingIds` (comma-separated), optional `userId` — resolves recently viewed listings from DB when `userId` is provided (auth check: userId must match authenticated user), then returns listings in matching categories. All modes exclude source listing(s), filter `status='active'` + `deleted_at IS NULL`, and join `listing_photos`. Returns `{ listings, context }`.

## Hooks

| Hook                                 | Query Key                                       | Purpose                                                                                                           |
| ------------------------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `useListings(filters)`               | `['listings', filters]`                         | Paginated listing search with filters                                                                             |
| `useListing(id)`                     | `['listings', id]`                              | Fetch listing by ID with photos                                                                                   |
| `useSellerListings(status?)`         | `['listings', 'seller', status]`                | Fetch authenticated user's listings                                                                               |
| `useDrafts()`                        | `['listings', 'drafts']`                        | Fetch user's draft listings                                                                                       |
| `useListingPhotos(listingId)`        | `['listings', listingId, 'photos']`             | Fetch ordered photos for a listing                                                                                |
| `useCreateListing()`                 | mutation, invalidates `['listings']`            | Create a new listing                                                                                              |
| `useCreateDraft()`                   | mutation, invalidates `['listings']`            | Create an empty draft                                                                                             |
| `useDuplicateListing()`              | mutation, invalidates `['listings']`            | Duplicate an existing listing as a new draft (copies all fields except photos)                                    |
| `useUpdateListing()`                 | mutation, invalidates `['listings']`            | Update listing fields                                                                                             |
| `useDeleteListing()`                 | mutation, invalidates `['listings']`            | Soft-delete a listing                                                                                             |
| `useDeleteDraft()`                   | mutation, invalidates `['listings']`            | Hard-delete a draft                                                                                               |
| `useUpdateListingStatus()`           | mutation, invalidates `['listings']`            | Change listing status                                                                                             |
| `useIncrementViewCount()`            | mutation (fire-and-forget)                      | Increment view count                                                                                              |
| `useUploadListingPhoto()`            | mutation, invalidates listing photos key        | Upload photo via `POST /api/listings/upload`                                                                      |
| `useDeleteListingPhoto()`            | mutation, invalidates listing photos key        | Delete photo via `DELETE /api/listings/upload/delete`                                                             |
| `useListingsInfinite(params)`        | `['listings', 'infinite', { category, sort }]`  | Infinite scroll listing feed with cursor-based pagination                                                         |
| `useSearchListingsInfinite(filters)` | `['listings', 'search', filters]`               | Infinite scroll search results with all filter params                                                             |
| `useAutocomplete(query)`             | `['autocomplete', debouncedQuery]`              | Debounced (200ms) autocomplete suggestions, enabled >= 2 chars                                                    |
| `useRecentSearches()`                | — (localStorage-backed, no query key)           | localStorage-backed recent searches (max 5, SSR-safe)                                                             |
| `useTrackSearchSuggestion()`         | mutation (fire-and-forget)                      | Increments search_suggestions popularity counter                                                                  |
| `useSearchFilters()`                 | — (URL-based, no query key)                     | Reads/writes all filter state from URL params via `useSearchParams` + `useRouter`                                 |
| `useRecommendations(args)`           | `['listings', 'recommendations', context, ...]` | Fetch recommendations by context (similar, seller, also_liked) with per-context enabled guards                    |
| `useFollowedSellerListings()`        | `['listings', 'followed-sellers']`              | Fetch recent active listings from followed members/shops. Auth-gated (`enabled: isAuthenticated && !authLoading`) |

## Components

| Component               | Location                              | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PhotoManager`          | `components/photo-manager/`           | Multi-photo upload, drag-to-reorder, and delete UI. Used in create and edit wizards.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `ConditionBadge`        | `components/condition-badge/`         | Color-coded pill with popover description. Props: `condition`, `size` (`sm`/`md`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `ConditionSelector`     | `components/condition-selector/`      | Vertical radio list for wizard. Props: `value`, `onChange`, optional `category`, which reveals a shared `CollapsibleCard` (flat) carrying that category's photo guidance.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `ConditionFilter`       | `components/condition-filter/`        | Multi-select checkbox group for search. Props: `selected`, `onChange`, optional `counts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `CategorySelector`      | `components/category-selector/`       | Tile grid for selecting listing category. Props: `value`, `onChange`. `role="radiogroup"` with keyboard nav.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `PhotoGallery`          | `components/photo-gallery/`           | Native scroll-snap carousel for listing detail (`SnapTrack` + `useSnapCarousel` from `@/components/media/snap-carousel`; no carousel library). Props: `photos`, `title`, `onPhotoTap`. Handles 0, 1, and multi-photo states. ARIA carousel roles; arrow keys / Home / End move a photo and focus follows; lg thumbnail rail and arrows; photo 1 preloaded (`data-lcp`), photo 2 on idle, later photos as reached. It renders **no watch control of its own** — the listing page owns that overlay. Do not add one back; two hearts on one photo is the bug Phase 0 removed.                                                                                                                                                                                                                                                                                                                |
| `SellerStrip`           | `components/seller-strip/`            | Seller info row: the shared `Avatar` (md; decorative when it falls back to initials, since the name sits beside it), name, "New seller" badge, "View shop" link. Props: `seller: SellerProfile`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `ExpandableSection`     | `components/expandable-section/`      | Text truncation only (`-webkit-line-clamp` with Read more/less). The accordion mode was removed in `f43cee65` — `CollapsibleCard`'s `flat` variant is the app's one accordion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `CreateWizard`          | `components/create-wizard/`           | 5-step listing creation wizard with auto-save, draft resume, and publish/save-draft actions. See below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `EditWizard`            | `components/edit-wizard/`             | Edit wizard: all six steps including Photos, every step marked done (`StepperStep.completed`) and jumpable, opens on Photos. Partial save (only changed fields) plus the photo order when photos changed. New photos stay in memory, not IndexedDB.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `ListingRow`            | `components/listing-row/`             | Dashboard listing row (`SellerListing`): 52px thumbnail, title, price with a pencil (quick price), status pill, metrics, actions menu trigger (passes the ⋮ button as anchor). A draft shows what it still needs (`draftProgress`), "Saved …" and Resume — never $0 or views; a live checkout hold shows "A buyer is checking out. Held until 3:42 PM." The swipe panel is `visibility: hidden` until a drag starts, and a sold row dims its content, not its surface. Mobile card / desktop row, plus a **mobile swipe panel**. Optional `onDeleteClick` sends the swipe Delete straight to the confirm modal; with no handler it falls back to `onActionsClick`, because a swipe must never destroy anything without a confirmation. Stays in the listings domain deliberately — its prop type is `ListingWithPhotos`, so moving it to `features/dashboard` would invert the dependency. |
| `ListingActionsMenu`    | `components/listing-actions-menu/`    | Context-aware actions. `variant="sheet"` (BottomSheet) below `lg`, `variant="popover"` hung from the ⋮ button at `lg` (the page picks at click time). It never closes itself before an action: the page keeps the target listing until the dialog it opens has closed (closing first was SS-B4). Under a live hold, Mark as sold / Deactivate / Delete stay listed, disabled, with the reason.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `MarkSoldModal`         | `components/mark-sold-modal/`         | Confirmation modal with optional sale price input. `error` shows the server's refusal (409 hold) inside the dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `DeleteListingModal`    | `components/delete-listing-modal/`    | `alertdialog`, no scrim dismiss, "Delete listing" / "Delete draft". `error` shows the server's refusal inside the dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `QuickEditPrice`        | `components/quick-edit-price/`        | Compact price editor (Modal). Auto-focused input, live fee calculator, watcher notice. Patches only `price_cents`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `ListingGrid`           | `components/listing-grid/`            | Thin wrapper over the shared `Grid` at `preset="listings"` (3-up mobile, 4-up from `md`). Props: `children`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ListingSkeleton`       | `components/listing-skeleton/`        | Placeholder card matching ListingGrid item dimensions. Rendered while listings are loading.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `SortSelect`            | `components/sort-select/`             | Dropdown for choosing listing sort order (e.g., newest, price asc/desc). Props: `value`, `onChange`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `PriceDisplay`          | `components/price-display/`           | Price with variants: standard ("or offer"), below-avg signal, price drop (strikethrough + %). `context` picks detail vs card density. Watcher count renders as a `Pill` badge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `FeeCalculator`         | `components/fee-calculator/`          | Live fee calculator: listing price → fee → net payout. Opt-in `editable` price field, `comparison` table, and `title`/`description`. Omitting `feeRate` uses Nessi's real tiered `calculateFee`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `SpecTable`             | `components/spec-table/`              | Key-value spec display. Semantic `<dl>`. Filters empty rows. Props: `specs: { key, value }[]`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `ShippingRateCard`      | `components/shipping-rate-card/`      | Carrier option selection card. Selected/unselected states. Free shipping variant. Props: `carrier`, `price`, `isSelected`, `onSelect`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `CategoryTile`          | `components/category-tile/`           | 1:1 photo tile with gradient overlay and label. Uses `next/image` + `Link`. Grid: mobile 2-col, desktop 4-col.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `RecentSearches`        | `components/recent-searches/`         | Presentational list of recent search terms with remove + clear all                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `SearchQuickCategories` | `components/search-quick-categories/` | Pill-shaped category chip row for search quick-browse                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `DesktopSearchDropdown` | `components/desktop-search-dropdown/` | Multi-section dropdown: recent searches + category chips + autocomplete suggestions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `SimilarItemsStrip`     | `components/similar-items-strip/`     | Drop-in strip composing `useRecommendations(similar)` + `ListingScrollStrip`. Returns null on empty. Props: `listingId`, `category`, `condition`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `AlsoLikedStrip`        | `components/also-liked-strip/`        | Drop-in strip composing `useRecommendations(also_liked)` + `ListingScrollStrip`. Client-side filters out `excludeListingIds`. Returns null on empty. Props: `userId`, `excludeListingIds?`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `MoreFromSellerStrip`   | `components/more-from-seller-strip/`  | Drop-in strip composing `useRecommendations(seller)` + `ListingScrollStrip`. Dynamic title `More From {name}` from `SellerIdentity`. Returns null on empty. Props: `sellerId`, `seller`, `shopId?`, `excludeListingId`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `FollowedSellersStrip`  | `components/followed-sellers-strip/`  | Drop-in strip composing `useFollowedSellerListings` + `ListingScrollStrip`. Title: "From Sellers You Follow". No props (self-contained). Returns null when empty. Auth-gated via hook.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `BrowseLanding`         | `components/browse-landing/`          | Browse tab destination rendered by `/search` when there is no `q` and no filter param: `<h1>Browse</h1>`, `SearchPill`, `RecentSearches` (shared list via `useRecentSearches`) and a 2-up (5-up at md) grid of the 10 `LISTING_CATEGORIES` as links to `/category/{value}`. `<div>` root — never renders `<main>`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### Shared components this domain no longer owns

Phase 0 moved five things out of `src/features/listings/components/`. Do not rebuild them here.

| Was                                  | Is now                                                                                                                                                                                                               |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `photo-lightbox/`                    | `@/components/layout/photo-viewer` — the one full-screen viewer, shared with messaging. `listing-detail` maps `ListingPhoto` rows onto its neutral `{ id, src, alt }` item type; the component takes no `title` prop |
| `infinite-scroll/`                   | `@/components/controls/pagination` — counter + progress bar + Load more + auto-load on scroll                                                                                                                        |
| `empty-state/`                       | `@/components/layout/empty-state` — global, no longer listings-specific                                                                                                                                              |
| `create-wizard/wizard-progress.tsx`  | `@/components/layout/stepper` — both wizards pass a locally-owned `STEPPER_LABELS`-derived `steps` array whose Shipping entry carries `skipped` when `isLocalPickup`                                                 |
| `(frontend)/sell/fee-calculator.tsx` | folded into `components/fee-calculator/` — there is one fee calculator in the app                                                                                                                                    |

`ListingGrid` also stopped being an implementation: it is a thin wrapper over
`<Grid preset="listings">` from `@/components/layout/grid`.

## Create Wizard

The listing creation wizard at `/dashboard/listings/new` is a 5-step flow plus review screen:

1. **Photos** — PhotoManager integration; creates a draft on first upload; min 2 photos
2. **Category & Condition** — CategorySelector tile grid + ConditionSelector radio list
3. **Details** — Title (10-80 chars), description (20-2000 chars); live char counters; the category's optional gear attributes
4. **Pricing** — Dollar-to-cents input with fee calculator (200ms debounce); shipping preference toggle; pickup city/state when "Local pickup only"
5. **Shipping** — Weight (lbs+oz), payer choice, shipping price when the buyer pays, "Also offer local pickup"; skipped when "Local pickup only"
6. **Review** — Listing preview card + details summary; "Publish" (→ active, redirect to `/listing/[id]`) or "Save Draft" (→ `/dashboard/listings`)

### Wizard Architecture

- **Store abstraction:** Step components use `WizardStoreContext` (`components/create-wizard/wizard-store-context.tsx`) which defaults to `useCreateWizardStore` but can be overridden by `WizardStoreProvider` for edit mode.
- **Create store:** Zustand store (`stores/create-wizard-store.ts`) with `persist` middleware (localStorage key: `nessi-create-wizard`) and `createSelectors` wrapper
- **Edit store:** Zustand store (`stores/edit-wizard-store.ts`) — no persist middleware, hydrates from server data, tracks `changedFields` set for partial save via `getChangedData()`
- **Validation:** Per-step Yup schemas (`validations/listing.ts`) with `STEP_SCHEMAS` array
- **Draft save:** Explicit "Save draft and exit" button persists wizard state to the API via `useUpdateListing`; Zustand `persist` middleware retains state in localStorage across page refreshes
- **Photos:** `WizardPhoto.serverId` marks a photo already stored on the listing (from `serverPhotosToWizard`); only new files live in IndexedDB. Removal and reorder of stored photos happen on Save/Publish via `commitWizardPhotos`.
- **Draft resume:** Server component loads draft by `?draftId=`; the wizard loads its stored photos, hydrates the store (unless this browser was already editing that same draft) and opens at `draftProgress(draft).resumeStep`. Publish and Save write to the draft's own row; a new listing's row id is kept the moment it is created, so a retry never creates a second draft. A persisted `draftId` with no `?draftId=` redirects to it.
- **Errors:** Next and Publish never toast. The step's fields carry inline errors, `WizardErrorSummary` announces them (`role="alert"`), and focus moves to the first `[data-error-focus]` / focusable `[aria-invalid="true"]`. Save/Publish failures show above the footer buttons.
- **Category change:** `CategoryConditionStep` asks before a change that would clear filled item details, naming them, then offers the Details step.
- **Step transitions:** CSS `transform: translateX()` slide animation with direction tracking
- **Browser back:** `pushState`/`popstate` integration for wizard step navigation
- **Accessibility:** `aria-live` step announcements, focus management on step change, ARIA radiogroup for category selector, fieldset/legend grouping

## Pages

| Route                           | Description                                                                                                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dashboard/listings/new`       | Multi-step create wizard (ticket #24): photos → category → details → pricing → shipping → review                                                                                  |
| `/dashboard/listings/[id]/edit` | Edit wizard for existing listings (ticket #7)                                                                                                                                     |
| `/dashboard/listings`           | Listing management dashboard (seller's active/draft/archived listings)                                                                                                            |
| `/listing/[id]`                 | Public listing detail page — server-rendered with SEO metadata                                                                                                                    |
| `/category/[slug]`              | Category browse page with infinite scroll and sort controls                                                                                                                       |
| `/search`                       | Server page: `BrowseLanding` when there is no `q` and no filter param; `SearchResults` otherwise (`?category=rods` works without `q`); a one-character `q` redirects to `/search` |

## Key Patterns

- **API route architecture** — Client-side services call Next.js API routes via `@/libs/fetch` helpers (`get`, `post`, `put`, `del`, `patch`). API routes use the Supabase server client for auth and database access. Photo uploads and deletes go through separate API routes for server-side image processing.
- **Fee structure** — Under $15: flat $0.99 fee. $15 and above: 6% of price. All prices and fees are in cents.
- **Database-derived types** — `Listing` from `Database['public']['Tables']['listings']['Row']`, `ListingPhoto` from `Database['public']['Tables']['listing_photos']['Row']`.
- **System-managed fields** — `ListingInsert` and `ListingUpdate` omit fields managed by the database (id, created_at, updated_at, deleted_at, view_count, favorite_count, inquiry_count, search_vector).
- **Soft delete** — Listings are soft-deleted via the `deleted_at` column. Active queries filter `deleted_at IS NULL`.
- **Photo ordering** — `listing_photos.position` is 0-based. The photo at position 0 is the cover photo, whose URL is denormalized to `listings.cover_photo_url` for fast list queries.
- **Draft-first flow** — Listings begin as `status: 'draft'` during the create wizard. The listing row is created before photos are uploaded so `listing_id` is available as the storage path segment. Status transitions to `'active'` on final publish.
- **Context-aware seller identity** — `seller_id` is always `auth.users.id`. `member_id` or `shop_id` is set based on the active context from the Zustand context store (`@/features/context/`), determining which identity the listing is attributed to.
- **Image pipeline** — Upload validates → Sharp resizes full + thumbnail → WebP → stored in `listing-images` bucket → rendered via `next/image` with `fill` + `sizes`.
- **URL-as-truth for search filters** — All search filter state lives in URL search params (`?q=...&category=reels,rods&condition=good`). `useSearchFilters` reads params with `useSearchParams()` and updates with `router.replace()`. Sharing a URL preserves the exact filter state. Filter components are standalone controlled components (no react-hook-form).
- **Search FTS + trigram fallback** — Primary search uses PostgreSQL `textSearch()` on the `search_vector` tsvector column. When FTS returns 0 results, falls back to `ilike` on title/brand for typo tolerance (e.g., "Shimamo" → matches "Shimano").
- **Autocomplete** — Three sources: `search_suggestions` table (by popularity), listing title prefix matches, and category name matches. Debounced 200ms on client, min 2 chars. Max 8 suggestions, keyboard navigable.
- **Duplicate-as-draft** — Sellers can duplicate any owned listing (active, sold, archived) as a new draft via `POST /api/listings/[id]/duplicate`. All listing data is copied except photos, counts, timestamps, and search_vector. The new draft opens in the create wizard at Step 1 (photos) because `draftPhotos.length < 2`. Available from the dashboard three-dot menu and the listing detail page owner view.

## Related Features

- `src/features/context/` — Zustand store for member/shop identity switching; determines `member_id`/`shop_id` on listing creation
- `src/features/shops/` — Shop entity; `shop_id` FK on listings
- `src/features/members/` — Member profile; `member_id` FK on listings
- `src/features/products/` — Legacy product system being replaced by listings (see migration notes in ticket #20)

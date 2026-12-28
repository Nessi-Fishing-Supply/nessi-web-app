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
- **services/search.ts** — Client-side search services: `searchListings()`, `trackSearchSuggestion()` (re-exports `getAutocompleteSuggestions`)
- **services/autocomplete.ts** — `getAutocompleteSuggestions()`, alone in its module: the top bar's search field imports it on every page, and `search.ts` pulls in the facet and attribute configuration (about 4 KB gzip) through `search-params.ts`. Shell code imports from here, never from `search.ts`
- **services/search-correction.ts** — Typo tolerance, server side: `suggestSearchCorrection(supabase, q)` calls the `suggest_search_terms` SQL function (one round trip) and `composeCorrection()` puts its per-word answer back into a query. Never throws; a database without the function means "no correction"
- **config/categories.ts** — Category SEO config with `getCategoryBySlug()`, `CATEGORY_MAP`, `VALID_CATEGORY_SLUGS`
- **config/species.ts** — `SPECIES_LIST` (15 common fishing species with value/label pairs), `Species` type
- **config/us-states.ts** — `US_STATES` (50 states + DC, sorted alphabetically by label)
- **hooks/use-listings.ts** — Tanstack Query hooks for listing data fetching and mutations
- **hooks/use-listing-photos.ts** — Tanstack Query hooks for photo upload and delete
- **hooks/use-search.ts** — `useSearchListingsInfinite` (infinite query for search), `useTrackSearchSuggestion` (fire-and-forget mutation)
- **hooks/use-autocomplete.ts** — `useAutocomplete` (debounced query, 200ms, min 3 chars, 30s staleTime)
- **hooks/use-debounced-value.ts** — Generic `useDebouncedValue<T>(value, delay)` hook
- **hooks/use-search-filters.ts** — `useSearchFilters` — reads/writes all filter state from URL params, single source of truth. `setFilters(patch)` writes several params in one navigation; two `setFilter` calls in a row do not (each builds from the params of the current render, so the second undoes the first)
- **hooks/use-price-histogram.ts** — `usePriceHistogram(filters)` — how many listings sit in each of the price slider's 20 bands, for the filters in force minus the price range itself (`GET /api/listings/price-histogram`, read by `services/price-histogram-server.ts`; counts only, never prices). Mounted only while the filter rail or sheet is open
- **hooks/use-recommendations.ts** — `useRecommendations(args)` — Tanstack Query hook for fetching recommendations with per-context enabled guards and query keys
- **components/photo-manager/** — Multi-photo upload, reorder, and delete UI for listing creation and editing
- **components/condition-badge/** — Color-coded pill displaying condition tier with hover/tap popover description
- **components/condition-selector/** — Vertical radio list for selecting condition tier in create wizard. Passing `category` reveals that category's photo guidance in a shared `CollapsibleCard` (the card variant, like the shipping step's box guide) — the selector no longer owns an accordion of its own, so there is no accordion CSS in `condition-selector.module.scss`
- **components/condition-filter/** — Multi-select checkbox group for filtering listings by condition, with optional count badges. This and the category, species and listing-type filters are thin wrappers over the shared `FilterOptionList` (`@/components/controls`) and own no stylesheet
- **components/autocomplete/** — Keyboard-navigable autocomplete dropdown with ARIA listbox roles
- **components/search-overlay/** — Full-screen mobile search overlay with focus trap, scroll lock, portal to `#modal-root`. Opened via `useShellStore.getState().openSearch()`. The input is a labelled `role="combobox"` (`id={SEARCH_OVERLAY_INPUT_ID}`, `aria-expanded`), the form is a `role="search"` landmark, the clear button is 44×44. `RecentSearches` / `SearchQuickCategories` children activate on `onClick` (keyboard-safe) and call `preventDefault()` on `onMouseDown` so the desktop combobox keeps focus
- **components/filter-panel/** — The filter groups (Category, Condition, Price, Location, then the on/off switches as one set) as a 280px sticky card rail from `lg` and a bottom sheet below it (a centered dialog from `md`), built on `useOverlay`. Changes go out as one patch of URL params (`onFilterChange(patch)`). The rail has no visible heading and no "Clear All": the Filters button above it names it, and the one "Clear All" sits beside the chips. The sheet's footer is the DS pair, Clear all (ghost, 1fr) + Show N results (primary, 2fr)
- **components/filter-chip/** — Removable filter pill with accessible X button
- **components/filter-chips/** — Container rendering one chip per active filter + the page's one "Clear All" (`showClearAll={false}` when something else in view offers it, as the filtered-empty state does). A price range is one chip, removed with the key `'price'`: the parent takes both params off in one `setFilters`
- **components/category-filter/** — Multi-select checkbox for 10 categories (follows ConditionFilter pattern)
- **components/price-range-filter/** — Two-thumb price slider (two native range inputs) over a 20-bar chart of how many listings sit in each price band. The scale is stepped, not linear (`utils/price-scale.ts`: $0, 5, 10, 20 … 500, 750, 1,000 … 2,500, then "$2,500+" = no maximum). Emits cents as a patch of `price_min` / `price_max` when a thumb is let go (pointer up, key up, blur), never while it moves; an end of the track removes its param
- **components/boolean-filter/** — Label + Toggle row for boolean filters (e.g., "Free Shipping")
- **components/state-filter/** — Native select dropdown for US states (its group header is the visible label)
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

| Column        | Type         | Notes                                                  |
| ------------- | ------------ | ------------------------------------------------------ |
| id            | uuid         | Primary key                                            |
| listing_id    | uuid         | FK → listings.id (ON DELETE CASCADE)                   |
| image_url     | text         | Full-resolution WebP URL in Supabase Storage           |
| thumbnail_url | text \| null | Resized thumbnail WebP URL (generated on upload)       |
| position      | integer      | Display order (0-based); used for photo reordering     |
| focal_x       | smallint     | Focal point, percent from the left (0–100, default 50) |
| focal_y       | smallint     | Focal point, percent from the top (0–100, default 50)  |
| created_at    | timestamptz  |                                                        |

### Focal point and framing

Every place a listing photo is cropped to fill a frame keeps the photo's focal point in view:
`object-position: focal_x% focal_y%`, through `Photo`'s `focus` prop. `listings.cover_focal_x` /
`cover_focal_y` mirror the first photo's values (trigger `listing_photos_sync_cover_focal`,
migration `20261228000200`) for carts, orders, checkout and messages, which read only
`cover_photo_url`. The 512px thumbnail is cut around the same point with the same arithmetic
(`focalCropRegion` in `utils/listing-photo-variants.ts`), so thumbnail and full photo agree.
`utils/photo-focus.ts` holds `photoFocus(photo)` / `coverFocus(listing)` (nothing for the center)
and `parseFocalValue` (the API's whole-number 0–100 check).

**Adding a new cropped rendering:** select `focal_x, focal_y` (or the listing's `cover_focal_*`)
in the query, pass `focus={photoFocus(photo)}` or `focus={coverFocus(listing)}` to `Photo`, and if
the frame has a new shape add it to `LISTING_PHOTO_FRAMES` in `utils/photo-frames.ts`. That list
is the single source for the photo editor's three previews (the narrowest and widest shapes plus
the listing page), the crop shapes it offers (`allowedCropShapes`: every everyday frame must still
show three quarters of the shape, which today leaves Square and Landscape) and the smallest crop
it allows (`minimumCropSize`: four fifths of the listing page photo at 1x, 644×644 square or 768×576 landscape).

**The seller's tools** are `components/photo-editor/` (lazy, opened from the pencil on a
`photo-manager` tile): Framing drags the photo inside the real frames (pointer, touch, arrow keys);
Crop cuts it to an allowed shape with live previews. Edits are held on the `WizardPhoto` (`focus`,
`focusChanged`) and written by `commitWizardPhotos` on save: a re-framed stored photo through
`PATCH /api/listings/[id]/photos/[photoId]`, a cropped photo as a new upload whose original leaves
with the saved order. Cancel changes nothing.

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
- **Listing page:** `components/product-specs/` (`ProductSpecs`) renders the Product Specs section
  in two layers: one "At a Glance" panel of cells for the category's highlights, then the details
  (brand, model, category, location, local pickup) as one list of label/value rows, two side by
  side from md, with no sub-headings. The category's specs join that list only when the panel does
  not already show every one (today's schema: only when a listing has one or two), so nothing is
  printed twice. Condition is not in the list: the page says it in its own Condition section,
  directly under the specs. Rows come from `utils/listing-attributes.ts`
  (`formatListingAttributes`); empty or invalid values are omitted.
- **Display:** `config/attribute-display.ts` sits beside the schema and never changes it.
  `SPEC_HIGHLIGHTS` is each category's attribute keys in the order a buyer asks about them (the
  tiles are the first six a listing has; fewer than three and there are no tiles; a unit test holds
  every key to the schema). `formatAttributeValue` words one stored value: unit and thousands
  separators, select options in Title Case ("Right hand" is stored, "Right Hand" is shown), yes/no, "6.2" → "6.2:1". Add a new attribute to
  `SPEC_HIGHLIGHTS` only if it is something a buyer decides on.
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
on every row with `shipping_paid_by IS NULL`, because that is what the wizard's "Local Pickup
Only" always meant.

`utils/fulfillment.ts` is shared by the listing page, cart and checkout: `getFulfillmentOptions`,
`resolveFulfillment(listing, choice)` (buyer's per-line choice if offered → else shipping if it
ships → else pickup → else null), `pickupLocationLabel`, `describeListingFulfillment` (the line
under the price: "Shipping $18 · or local pickup in Duluth, MN", "Local Pickup in Eureka Springs,
AR", "Shipping quoted by the seller" for buyer-paid with no rate).

Sell wizard: the Pricing step's "Local Pickup Only" (`shippingPreference: 'local_pickup'`) skips
the Shipping step and asks for the pickup city and state there; the Shipping step asks for the
buyer-paid **shipping price** (required — checkout refuses buyer-paid listings without one) and
offers "Also Offer Local Pickup" (`localPickup`) with the same city/state fields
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
- Stores both at `{user_id}/{listing_id}/{uuid}.webp` and `{user_id}/{listing_id}/thumbs/{uuid}.webp` in the `listing-images` bucket. The `{user_id}` prefix is what storage RLS and the account-deletion cleanup key off — see the root `AGENTS.md` File Storage section before changing it.
- Optional `focalX` / `focalY` (whole numbers 0–100): the thumbnail is cut around that point and
  the row stores it
- Inserts a `listing_photos` row with `image_url`, `thumbnail_url`, and `position` (count of existing photos)
- Returns `{ photo: ListingPhoto }`

### Photo framing

`PATCH /api/listings/[id]/photos/[photoId]` — `{ focal_x, focal_y }`, whole numbers 0–100 (400
otherwise). 401 signed out, 403 unless `canManageListing`, 404 for a missing listing or a photo on
another listing. Saves the focal point and, for a photo in the bucket, writes a new uuid-named
thumbnail cut around it under the acting member's folder, points `thumbnail_url` (and
`cover_photo_url` when it was the cover) at it and deletes the old thumbnail if it is in that
member's folder. If the thumbnail cannot be rebuilt the focal point is still saved.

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

`PATCH /api/listings/[id]/status` — Authenticated + ownership. Status transitions: `draft→active` (sets `published_at`), `active→archived`, `active→sold`, `archived→active`, `draft→deleted`. A buyer's live checkout hold refuses it (and `DELETE`) with 409 `code: 'checkout_hold'`; a lapsed hold (`reserved` with no live row) is swept and treated as `active`. See `src/features/reservations/AGENTS.md`.

`GET /api/listings/search` — Public. Full-text search with filters. Params: `q`, `category`, `condition`, `price_min`, `price_max`, `location_state`, `free_shipping`, `species`, `listing_type`, `sort`, `page`, `limit`, `exact`. Falls back to ilike on title/brand when FTS returns 0 results; when that finds nothing either, corrects the misspelled words and searches again (see "Search typo tolerance" below) unless `exact=true`. Returns `{ listings, total, page, limit, correction? }`, where `correction` is `{ query, original, category? }` when the results are the corrected query's.

`GET /api/listings/autocomplete` — Public. Returns up to 8 suggestions from `search_suggestions` (popularity), listing titles (prefix), and category names. When all three are empty it returns what a misspelling most likely meant (the same correction as the search) with up to 3 matching titles. Requires `q` param >= 2 chars.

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
| `ConditionSelector`     | `components/condition-selector/`      | Vertical radio list for wizard. Props: `value`, `onChange`, optional `category`, which reveals a shared `CollapsibleCard` carrying that category's photo guidance.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `ConditionFilter`       | `components/condition-filter/`        | Multi-select checkbox group for search. Props: `selected`, `onChange`, optional `counts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `CategorySelector`      | `components/category-selector/`       | Tile grid for selecting listing category. Props: `value`, `onChange`. `role="radiogroup"` with keyboard nav.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `PhotoGallery`          | `components/photo-gallery/`           | Native scroll-snap carousel for listing detail (`SnapTrack` + `useSnapCarousel` from `@/components/media/snap-carousel`; no carousel library). Props: `photos`, `title`, `onPhotoTap`. Handles 0, 1, and multi-photo states. ARIA carousel roles; arrow keys / Home / End move a photo and focus follows; lg thumbnail rail and arrows; photo 1 preloaded (`data-lcp`), photo 2 on idle, later photos as reached. It renders **no watch control of its own** — the listing page owns that overlay. Do not add one back; two hearts on one photo is the bug Phase 0 removed.                                                                                                                                                                                                                                                                                                                |
| `SellerStrip`           | `components/seller-strip/`            | Seller info row: the shared `Avatar` (md; decorative when it falls back to initials, since the name sits beside it), name, "New Seller" badge, "View Shop" link. Props: `seller: SellerProfile`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `ExpandableSection`     | `components/expandable-section/`      | Text truncation only (`-webkit-line-clamp` with Read more/less). The accordion mode was removed in `f43cee65` — `CollapsibleCard`'s `flat` variant is the app's one accordion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `CreateWizard`          | `components/create-wizard/`           | 5-step listing creation wizard with auto-save, draft resume, and publish/save-draft actions. See below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `EditWizard`            | `components/edit-wizard/`             | Edit wizard: all six steps including Photos, every step marked done (`StepperStep.completed`) and jumpable, opens on Photos. Partial save (only changed fields) plus the photo order when photos changed. New photos stay in memory, not IndexedDB.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `ListingRow`            | `components/listing-row/`             | Dashboard listing row (`SellerListing`): 52px thumbnail, title, price with a pencil (quick price), status pill, metrics, actions menu trigger (passes the ⋮ button as anchor). A draft shows what it still needs (`draftProgress`), "Saved …" and Resume — never $0 or views; a live checkout hold shows "A buyer is checking out. Held until 3:42 PM." The swipe panel is `visibility: hidden` until a drag starts, and a sold row dims its content, not its surface. Mobile card / desktop row, plus a **mobile swipe panel**. Optional `onDeleteClick` sends the swipe Delete straight to the confirm modal; with no handler it falls back to `onActionsClick`, because a swipe must never destroy anything without a confirmation. Stays in the listings domain deliberately — its prop type is `ListingWithPhotos`, so moving it to `features/dashboard` would invert the dependency. |
| `ListingActionsMenu`    | `components/listing-actions-menu/`    | Context-aware actions. `variant="sheet"` (BottomSheet) below `lg`, `variant="popover"` hung from the ⋮ button at `lg` (the page picks at click time). It never closes itself before an action: the page keeps the target listing until the dialog it opens has closed (closing first was SS-B4). Under a live hold, Mark as sold / Deactivate / Delete stay listed, disabled, with the reason.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `MarkSoldModal`         | `components/mark-sold-modal/`         | Confirmation modal with optional sale price input. `error` shows the server's refusal (409 hold) inside the dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `DeleteListingModal`    | `components/delete-listing-modal/`    | `alertdialog`, no scrim dismiss, "Delete Listing" / "Delete Draft". `error` shows the server's refusal inside the dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `QuickEditPrice`        | `components/quick-edit-price/`        | Compact price editor (Modal). Auto-focused shared `Input` (`prefix="$"`), the shared `FeeCalculator` breakdown, watcher notice. Patches only `price_cents`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `ListingGrid`           | `components/listing-grid/`            | Thin wrapper over the shared `Grid` at `preset="listings"` (3-up mobile, 4-up from `md`). Props: `children`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ListingSkeleton`       | `components/listing-skeleton/`        | Placeholder card matching ListingGrid item dimensions. Rendered while listings are loading.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `SortSelect`            | `components/sort-select/`             | Dropdown for choosing listing sort order (e.g., newest, price asc/desc). Props: `value`, `onChange`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `PriceDisplay`          | `components/price-display/`           | Price with variants: standard ("or offer"), below-avg signal, price drop (strikethrough + %). `context` picks detail vs card density. Watcher count renders as a `Pill` badge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `FeeCalculator`         | `components/fee-calculator/`          | Live fee calculator: listing price → fee → net payout. Opt-in `editable` price field, `comparison` table, and `title`/`description`. Omitting `feeRate` uses Nessi's real tiered `calculateFee`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `ProductSpecs`          | `components/product-specs/`           | The listing page's Product Specs section (Server Component; the fold is the client island `spec-list.tsx`). One panel of hairline-divided cells for the category's highlights (three across from md, two on a phone, rows always full), then one flat `<dl>` of label-left / value-right rows, two columns from md. "Show All Specs" folds a long list: past six rows below md, past twelve from md. Brand links to `/search?q=`, category to `/category/<slug>`. Props: `listing`, `className`, `headingId`. Data: `build-specs.ts`.                                                                                                                                                                                                                                                                                                                                                      |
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
4. **Pricing** — The shared `Input` (`prefix="$"`, `size="lg"`) with the shared `FeeCalculator` and its comparison table (200ms debounce); shipping preference cards; pickup city/state when "Local Pickup Only"
5. **Shipping** — Weight (lb + oz fields with the unit inside), an "Offer Free Shipping" switch (off = the buyer pays, and the shipping price field shows), an "Also Offer Local Pickup" switch; skipped when "Local Pickup Only"
6. **Review** — Listing preview card beside the `FeeCalculator` breakdown, then the details summary; "Publish Listing" (→ active, redirect to `/listing/[id]`). Saving as a draft is the header's "Save Draft and Exit" on every step; the footer does not repeat it

### Wizard Architecture

- **Store abstraction:** Step components use `WizardStoreContext` (`components/create-wizard/wizard-store-context.tsx`) which defaults to `useCreateWizardStore` but can be overridden by `WizardStoreProvider` for edit mode.
- **Create store:** Zustand store (`stores/create-wizard-store.ts`) with `persist` middleware (localStorage key: `nessi-create-wizard`) and `createSelectors` wrapper
- **Edit store:** Zustand store (`stores/edit-wizard-store.ts`) — no persist middleware, hydrates from server data, tracks `changedFields` set for partial save via `getChangedData()`
- **Validation:** Per-step Yup schemas (`validations/listing.ts`) with `STEP_SCHEMAS` array
- **Draft save:** Explicit "Save Draft and Exit" button persists wizard state to the API via `useUpdateListing`; Zustand `persist` middleware retains state in localStorage across page refreshes
- **Photos:** `WizardPhoto.serverId` marks a photo already stored on the listing (from `serverPhotosToWizard`); only new files live in IndexedDB. Removal and reorder of stored photos happen on Save/Publish via `commitWizardPhotos`.
- **Draft resume:** Server component loads draft by `?draftId=`; the wizard loads its stored photos, hydrates the store (unless this browser was already editing that same draft) and opens at `draftProgress(draft).resumeStep`. Publish and Save write to the draft's own row; a new listing's row id is kept the moment it is created, so a retry never creates a second draft. A persisted `draftId` with no `?draftId=` redirects to it.
- **Errors:** Next and Publish never toast. The step's fields carry inline errors, `WizardErrorSummary` announces them (`role="alert"`), and focus moves to the first `[data-error-focus]` / focusable `[aria-invalid="true"]`. Save/Publish failures show above the footer buttons.
- **Category change:** `CategoryConditionStep` asks before a change that would clear filled item details, naming them, then offers the Details step.
- **Step transitions:** CSS `transform: translateX()` slide animation with direction tracking
- **Browser back:** `pushState`/`popstate` integration for wizard step navigation
- **Accessibility:** `aria-live` step announcements, focus management on step change, ARIA radiogroup for category selector, fieldset/legend grouping

### Title suggestions

`steps/title-suggestions.tsx` helps under the title field; it never blocks. `adviseTitle`
(`utils/title-advice.ts`) reads the title against the category's gear library and says one thing:
"Did you mean?" (a misspelled, half-typed or brandless name), "Which Shimano is it?" (its models),
"Which brand is it?" (who makes that kind of thing), the title with what it is added, "Is this the right
category?" (a rod filed under Reels), or a hint. It never uses the details saved below the title: they
may be about another item. A title it does not recognize is left alone, and it never names a maker when the title opens with
one it does not know.

- **The library is `config/gear-library/`**: one text file per category, one line per brand and kind
  (`Brand | what it is | model, model`), about 12,000 names. To add gear, add to a line. Best known
  first: the order is the order offered. A brand's other spellings go in `BRAND_ALIASES`.
- It is fetched per category when the Details step opens, so no other page carries it.
- Matching (`utils/gear-match.ts`) ignores case, spaces and punctuation, forgives one slip from five
  letters and two from seven, and never changes a number.
- Names came from the owner's request for retailer coverage (2026-12-28): checked against the public
  sitemaps of about 30 tackle stores. Names only; no descriptions, prices or photos.

A title with refused language gets the error on the field instead, as it is typed
(`src/libs/moderation/AGENTS.md`).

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
- **Search FTS + substring fallback** — Primary search calls `search_listings` with a prefix `to_tsquery` over the `search_vector` tsvector column. When FTS returns 0 results, falls back to `ilike` on title/brand (fragments such as "ttenkil").
- **Search typo tolerance** — Results for the query as typed always win. Only when it finds nothing does `searchListingsServer` call `suggest_search_terms(q)` (migration `20261228000000_search_typo_tolerance.sql`), which corrects each word to the nearest term active listings contain (category names, and the words of titles, brands, models and attribute values; never descriptions): no correction under 4 letters or for a word with a digit, one mistake for 4–6 letters, two for 7 or more (the second only when the first letter is right); a swap of two neighboring letters counts once. It also joins "bait caster" and splits "tacklebox". The corrected query then runs through the ordinary search, so filters, sort and paging apply; a correction that finds nothing is dropped. The response's `correction` drives `SearchCorrectionNotice` ("Showing results for “reels”. Search instead for “reell”") on `/search`; that link adds `?exact=true` (`SearchFilters.exact`), which is not a filter (no chip, no count), survives "Clear All" and is dropped when a new query is typed. Changing the thresholds or the vocabulary means a new migration, not a TypeScript change.
- **Autocomplete** — Three sources: `search_suggestions` table (by popularity), listing title prefix matches, and category name matches. Debounced 200ms on client, min 2 chars. Max 8 suggestions, keyboard navigable.
- **Duplicate-as-draft** — Sellers can duplicate any owned listing (active, sold, archived) as a new draft via `POST /api/listings/[id]/duplicate`. All listing data is copied except photos, counts, timestamps, and search_vector. The new draft opens in the create wizard at Step 1 (photos) because `draftPhotos.length < 2`. Available from the dashboard three-dot menu and the listing detail page owner view.
- **Category-specific filters (facets)** — `config/facets.ts` is the one definition: per category, an ordered list of filter groups read from that category's attribute schema (`config/attributes.ts`), each a list of options (a `select`'s own options, or the free-text values listings actually hold), a numeric range cut into bands, or a yes/no switch; Brand (the `brand` column) is in every category and is the only group shown when no single category is in view. `config/__tests__/facets.test.ts` fails if a facet names an attribute or option the schema lacks, or if a schema attribute is neither a facet nor listed in `NOT_FACETED`: add a schema attribute, then decide which. Never define a facet for something sellers cannot enter.
  - **URL** — one param per group, named after the attribute, values comma-separated: `/category/reels?reel_type=spinning,baitcasting&gear_ratio=7-8&brand=Shimano`. Option values are slugs of the schema option, bands are ids (`6-7`, `10-plus`), a switch is `yes`, free text (brand, size, color) is the text itself. `services/facet-params.ts` parses them against the category in view (the page's, or the one ticked category on `/search`) and drops anything the definition does not have; only validated values reach `services/facet-query.ts`, which is the single place they become database filters (search, price histogram and the correction retry all go through `applyFilters`). `useSearchFilters({ category })` prunes a category's params when that category stops being the only one.
  - **Counts** — `GET /api/listings/facets` (`services/facet-counts-server.ts`) reads `brand, attributes` for the current results with no attribute filter and tallies in TypeScript, each group ignoring its own selection (`utils/facet-match.ts` restates the database rule; keep the two in step). Fetched only once the visitor heads for the filters. `utils/facet-groups.ts` turns definitions + counts into what the panel renders: options nothing matches are left out (a ticked one stays), empty groups are not shown, and `facetChips` words the chips ("Type: Spinning").
- **For You** — a visitor's "Just for you" picks never filter Browse; they order it. `sort=for_you` is the default order for a visitor with picks who is browsing without a query (`resultsQueryFilters(filters, category, { forYou })`, the same on the server prefetch and in `FilteredResults`, or the hydrated page is not found); a query still sorts by relevance, and an explicit sort always wins. `search-server.ts` reads the first `FOR_YOU_POOL` (400) results in their usual order, ranks them in TypeScript with personalization's `orderForViewer` (what fits the picks first, best fit first, stable; everything else after, in the order it came; nothing dropped), pages that, and continues past the pool in the usual order. The page carries `forYou: { matched, basis }`, which `FilteredResults` turns into the note above the grid and the "Everything Else" rule (`ResultsGrid picked`). A category the request is pinned to is left out of the ranking (it is true of every result). Picks are read on the server (`getViewerPreferences()`, the cookie is HttpOnly), never put in a query key, and such responses are `private, no-store`; the picker invalidates `['listings','search']` when picks change. A fuller profile can only sharpen the top of the list. It replaced "Match my profile" (2026-12-28), which applied the picks as AND-ed filters and emptied the page for anyone with more than a couple.
- **Near Me** — `sort=near` orders by the distance from the visitor's saved location to the middle of each listing's state: `utils/state-distance-order.ts` ranks the states in TypeScript from personalization's centroids (the same distance Home uses) and the SQL function `listings_by_state_order(state_order, search_query)` (migration `20261228000100`) orders and pages by that rank, then newest first. The location is read on the server (`getViewerLocation()`), never put in a query key, and such responses are `private, no-store`. With no saved location the server returns the default order and no `near` basis; the client asks for the location only from a press (`useNearMe`, which loads personalization's locate flow on demand so its map data stays out of the first-load bundle) and says which state it measured from.

## Related Features

- `src/features/context/` — Zustand store for member/shop identity switching; determines `member_id`/`shop_id` on listing creation
- `src/features/shops/` — Shop entity; `shop_id` FK on listings
- `src/features/members/` — Member profile; `member_id` FK on listings
- `src/features/products/` — Legacy product system being replaced by listings (see migration notes in ticket #20)

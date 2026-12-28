# Shops Feature

## Overview

Shops are business entities in Nessi's C2C marketplace, separate from member identity. A member can own or be a member of shops. This feature provides the data layer (types, services, hooks), validations, UI components, and pages for shop management.

## Architecture

- **types/shop.ts** — Database-derived types: `Shop` (from shops Row), `ShopInsert` (Insert minus system fields), `ShopUpdate` (Update minus system fields), `ShopMember` (from shop_members Row with joined `shop_roles` data), `ShopMemberInsert`
- **types/permissions.ts** — Permission model types: `ShopPermissionFeature` (6 feature domains), `ShopPermissionLevel` (`'full' | 'view' | 'none'`), `ShopPermissions` (Record mapping features to levels), `ShopRole` (typed `shop_roles` row with `ShopPermissions` instead of generic `Json`)
- **constants/roles.ts** — System role constants: `SYSTEM_ROLE_IDS` (deterministic UUIDs), `SYSTEM_ROLE_SLUGS`, `DEFAULT_ROLE_ID` (Contributor)
- **constants/limits.ts** — Membership limits: `MAX_SHOPS_PER_MEMBER = 5` (max shops a member can belong to, owned + member-of combined), `MAX_MEMBERS_PER_SHOP = 5` (max members + pending invites per shop)
- **utils/check-permission.ts** — Pure permission utility functions: `checkPermission` (returns level, defaults to `'none'`), `hasAccess` (true for `'full'` or `'view'`), `hasFullAccess` (true only for `'full'`), `meetsLevel` (true if user's level >= required level — used by `requireShopPermission` in `src/libs/shop-permissions.ts`)
- **utils/get-relative-time.ts** — `getRelativeTime(dateString)` — returns human-readable relative time ("just now", "2 days ago", etc.), used by PendingInvitesList for invite sent timestamps
- **utils/check-member-shop-limit.ts** — Reusable server-side utility: `checkMemberShopLimit(memberId: string)` returns `{ withinLimit: boolean; currentCount: number; maxCount: number }`. Uses admin client with head-only count query on `shop_members`. Does NOT import from `next/server` — designed for reuse by invite endpoints (#252, #253).
- **types/invite.ts** — `ShopInvite` (raw row from `shop_invites`), `ShopInviteWithInviter` (includes joined inviter name from `members`), `InvitePageData` (invite details for the accept page — no invitee email, includes `shopAvatarUrl`, `inviterName`, `roleName`)
- **validations/invite.ts** — `validateInviteInput({ email, roleId })` — validates email format, role validity, prevents Owner role invites
- **services/shop.ts** — Direct Supabase queries via browser client (RLS handles authorization)
- **services/shop-invites.ts** — Client-side service functions for invite CRUD (`getShopInvites`, `createShopInvite`, `resendShopInvite`, `revokeShopInvite`, `acceptShopInvite`) using `get`/`post`/`del` from `@/libs/fetch`
- **services/shop-ownership-transfer.ts** — Client-side service functions for ownership transfer flow (`initiateOwnershipTransfer`, `getOwnershipTransfer`, `cancelOwnershipTransfer`, `getOwnershipTransferByToken`, `acceptOwnershipTransfer`). Shop-scoped functions use `get`/`post`/`del` from `@/libs/fetch`; token-based functions use raw `fetch` (no `X-Nessi-Context`)
- **services/shop-server.ts** — Server-side Supabase queries via server client (for server components, e.g., public shop page)
- **hooks/use-shops.ts** — Tanstack Query hooks for data fetching and mutations
- **hooks/use-shop-invites.ts** — Tanstack Query hooks for invite operations (`useShopInvites`, `useCreateInvite`, `useResendInvite`, `useRevokeInvite`)
- **hooks/use-ownership-transfer.ts** — Tanstack Query hooks for ownership transfer operations (`useOwnershipTransfer`, `useOwnershipTransferByToken`, `useInitiateOwnershipTransfer`, `useCancelOwnershipTransfer`, `useAcceptOwnershipTransfer`)
- **validations/shop.ts** — Zod schemas: `createShopSchema` (name, slug, description) and `updateShopSchema` (partial, all fields optional)

## Service Functions

| Function                                      | Purpose                                                                                                                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getShop(id)`                                 | Fetch shop by ID, returns `Shop \| null`                                                                                                                                 |
| `getShopBySlug(slug)`                         | Fetch shop by URL slug (excludes soft-deleted), returns `Shop \| null`                                                                                                   |
| `getShopsByOwner(memberId)`                   | Fetch all shops owned by a member, returns `Shop[]`                                                                                                                      |
| `getShopsByMember(memberId)`                  | Fetch all shops a member belongs to (any role), returns `Shop[]`                                                                                                         |
| `createShop(data)`                            | Insert a new shop row, returns created `Shop`                                                                                                                            |
| `updateShop(id, data)`                        | Update allowed shop fields, returns updated `Shop`                                                                                                                       |
| `deleteShop(id)`                              | Calls `DELETE /api/shops/{id}` for server-side deletion with storage cleanup, returns `void`                                                                             |
| `updateShopSlug(shopId, slug)`                | Calls `POST /api/shops/slug` to atomically update the shop's slug via the slugs table, returns `void`                                                                    |
| `getMyShopRole(shopId)`                       | Fetch the current authenticated user's shop membership with joined `shop_roles` data, returns `ShopMember \| null`                                                       |
| `getShopMembers(shopId)`                      | Fetch all members of a shop with joined `shop_roles` data (name, slug, permissions), returns `ShopMember[]`                                                              |
| `removeShopMember(shopId, memberId)`          | Remove a member from a shop                                                                                                                                              |
| `transferOwnership(shopId, newOwnerId)`       | Initiate ownership transfer request (creates pending record, sends email). Legacy wrapper — prefer `initiateOwnershipTransfer()` from `shop-ownership-transfer.ts`       |
| `checkShopSlugAvailable(slug)`                | Slug uniqueness check against shared slugs table, returns `boolean`                                                                                                      |
| `updateMemberRole(shopId, memberId, roleId)`  | Update a shop member's role via `PATCH /api/shops/{shopId}/members/{memberId}/role`, returns `{ success, roleName }`                                                     |
| `getShopRoles(shopId)`                        | Fetch all roles for a shop (system + custom) via `GET /api/shops/{shopId}/roles`, returns `ShopRole[]`                                                                   |
| `getShopInvites(shopId)`                      | Fetch all invites for a shop via `GET /api/shops/{shopId}/invites`, returns `ShopInviteWithInviter[]`                                                                    |
| `createShopInvite(shopId, { email, roleId })` | Create an invite via `POST /api/shops/{shopId}/invites`, returns `ShopInvite`                                                                                            |
| `resendShopInvite(shopId, inviteId)`          | Resend invite via `POST /api/shops/{shopId}/invites/{inviteId}/resend`, returns `ShopInvite`                                                                             |
| `revokeShopInvite(shopId, inviteId)`          | Revoke invite via `DELETE /api/shops/{shopId}/invites/{inviteId}`, returns `{ success: true }`                                                                           |
| `acceptShopInvite(token)`                     | Accept an invite via `POST /api/invites/{token}/accept` (raw fetch, no auth header — uses cookie session), returns `{ success: true, shopId: string, shopName: string }` |

### Ownership Transfer Service Functions (`services/shop-ownership-transfer.ts`)

| Function                                        | Purpose                                                                                                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `initiateOwnershipTransfer(shopId, newOwnerId)` | Initiate transfer via `POST /api/shops/{shopId}/ownership`, returns `{ success: true }`. Returns 409 if pending transfer exists                                          |
| `getOwnershipTransfer(shopId)`                  | Fetch pending transfer via `GET /api/shops/{shopId}/ownership-transfer`, returns `OwnershipTransfer \| null`                                                             |
| `cancelOwnershipTransfer(shopId)`               | Cancel pending transfer via `DELETE /api/shops/{shopId}/ownership-transfer`, returns `{ success: true }`                                                                 |
| `getOwnershipTransferByToken(token)`            | Fetch transfer details via `GET /api/shops/ownership-transfer/{token}` (raw fetch, no `X-Nessi-Context`), returns `OwnershipTransferWithDetails`                         |
| `acceptOwnershipTransfer(token)`                | Accept transfer via `POST /api/shops/ownership-transfer/{token}/accept` (raw fetch, no `X-Nessi-Context`), returns `{ success: true, shopId: string, shopName: string }` |

### Server-side Service Functions (`services/shop-server.ts`)

| Function                    | Purpose                                                                        |
| --------------------------- | ------------------------------------------------------------------------------ |
| `getShopBySlugServer(slug)` | Server-side fetch shop by slug (for server components), returns `Shop \| null` |

`getShopOwnerProfileServer(ownerId)` (same file) returns the owner's public member profile for the
storefront's "Who Runs It" card: name, slug, avatar, bio, home state, years fishing and species.
`getShopOwnerServer` (name, slug and avatar only) is kept as it was and has no caller left.

## Hooks

| Hook                                 | Query Key                                                                      | Purpose                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useShop(id)`                        | `['shops', id]`                                                                | Fetch shop by ID                                                                                                                                                                                                                                                                                                                                |
| `useShopBySlug(slug)`                | `['shops', 'slug', slug]`                                                      | Fetch shop by slug                                                                                                                                                                                                                                                                                                                              |
| `useShopsByOwner(memberId)`          | `['shops', 'owner', memberId]`                                                 | Fetch all shops owned by a member                                                                                                                                                                                                                                                                                                               |
| `useShopsByMember(memberId)`         | `['shops', 'member', memberId]`                                                | Fetch all shops a member belongs to                                                                                                                                                                                                                                                                                                             |
| `useShopMembers(shopId)`             | `['shops', shopId, 'members']`                                                 | Fetch all members of a shop                                                                                                                                                                                                                                                                                                                     |
| `useShopPermissions(shopId)`         | `['shops', shopId, 'my-permissions']`                                          | Current user's permissions and role for a shop; returns `{ permissions, role, isLoading, isPending }` — `isPending = !!shopId && data === undefined && !isError` is true before the first response while `permissions` is still the all-`'none'` default, so gate fallible UI on `isPending`, never `isLoading` (hooks/use-shop-permissions.ts) |
| `useShopSlugCheck(slug)`             | `['shops', 'slug-check', slug]`                                                | Slug availability check (enabled when slug is non-empty)                                                                                                                                                                                                                                                                                        |
| `useCreateShop()`                    | mutation, invalidates `['shops']`                                              | Create a new shop                                                                                                                                                                                                                                                                                                                               |
| `useUpdateShop()`                    | mutation, invalidates `['shops']`                                              | Update shop fields                                                                                                                                                                                                                                                                                                                              |
| `useDeleteShop()`                    | mutation, invalidates `['shops']`                                              | Delete a shop via API route with storage cleanup                                                                                                                                                                                                                                                                                                |
| `useUpdateShopSlug()`                | mutation, invalidates `['shops']`                                              | Update a shop's slug via `POST /api/shops/slug`                                                                                                                                                                                                                                                                                                 |
| `useUpdateMemberRole()`              | mutation, invalidates `['shops', shopId, 'members']`                           | Update a member's role with optimistic cache update and rollback on error                                                                                                                                                                                                                                                                       |
| `useRemoveShopMember()`              | mutation, invalidates `['shops', shopId, 'members']`                           | Remove a member from a shop                                                                                                                                                                                                                                                                                                                     |
| `useTransferOwnership()`             | mutation, invalidates `['shops']`                                              | Legacy — initiates ownership transfer request (prefer `useInitiateOwnershipTransfer()`)                                                                                                                                                                                                                                                         |
| `useShopRoles(shopId)`               | `['shops', shopId, 'roles']`                                                   | Fetch all roles for a shop                                                                                                                                                                                                                                                                                                                      |
| `useShopInvites(shopId)`             | `['shops', shopId, 'invites']`                                                 | Fetch all invites for a shop with inviter names                                                                                                                                                                                                                                                                                                 |
| `useCreateInvite()`                  | mutation, invalidates `['shops', shopId, 'invites']`                           | Create a shop invite and send email                                                                                                                                                                                                                                                                                                             |
| `useResendInvite()`                  | mutation, invalidates `['shops', shopId, 'invites']`                           | Resend invite email with new token and reset expiry                                                                                                                                                                                                                                                                                             |
| `useRevokeInvite()`                  | mutation, invalidates `['shops', shopId, 'invites']`                           | Revoke a pending invite                                                                                                                                                                                                                                                                                                                         |
| `useAcceptInvite()`                  | mutation, invalidates `['shops', 'member', userId]` and `['shops']` on success | Accept an invite by token — used on the public invite page                                                                                                                                                                                                                                                                                      |
| `useOwnershipTransfer(shopId)`       | `['shops', shopId, 'ownership-transfer']`                                      | Fetch pending ownership transfer for a shop                                                                                                                                                                                                                                                                                                     |
| `useOwnershipTransferByToken(token)` | `['shops', 'ownership-transfer', token]`                                       | Fetch transfer details by token (transferee view)                                                                                                                                                                                                                                                                                               |
| `useInitiateOwnershipTransfer()`     | mutation, invalidates `['shops', shopId, 'ownership-transfer']`                | Initiate an ownership transfer request                                                                                                                                                                                                                                                                                                          |
| `useCancelOwnershipTransfer()`       | mutation, invalidates `['shops', shopId, 'ownership-transfer']`                | Cancel a pending ownership transfer                                                                                                                                                                                                                                                                                                             |
| `useAcceptOwnershipTransfer()`       | mutation, invalidates `['shops']`                                              | Accept an ownership transfer by token                                                                                                                                                                                                                                                                                                           |

## Components

| Component              | Location                                          | Purpose                                                                                                                                                                                                                                      |
| ---------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ShopCreationForm`     | `components/shop-creation-form/`                  | Multi-field form with slug auto-generation, availability check, and context switching on submit                                                                                                                                              |
| `ShopDetailsSection`   | `components/shop-settings/shop-details-section/`  | Two `SettingsSection` cards: "Photo and Banner" (AvatarUpload + HeroBannerUpload) and "Shop Details" (InlineEdit name, handle, description), plus the change-handle dialog                                                                   |
| `TransferAccept`       | `components/transfer-accept/`                     | Client component for `/shop/transfer/[token]` acceptance page — accept/decline buttons for pending transfers, expired state message                                                                                                          |
| `ShopDeletionSection`  | `components/shop-settings/shop-deletion-section/` | `SettingsSection tone="danger"` with the Delete shop button as its action, and the type-the-name confirmation dialog                                                                                                                         |
| `HeroBannerUpload`     | `components/hero-banner-upload/`                  | Hero banner image picker with crop UI (uses ImageCropper + Modal); uploads via POST /api/shops/hero-banner                                                                                                                                   |
| `ShopRouteGuard`       | `components/shop-route-guard/`                    | Guard for /dashboard/shop/settings and /roles. Never redirects: loading until mounted and permissions resolve (a hard load used to bounce the owner, SS-S4), then the page, or an explained state (switch to a shop / not part of your role) |
| `EditShopButton`       | `components/edit-shop-button/`                    | "Edit Shop" on the owner's public shop page: switches to the shop, then opens Shop settings                                                                                                                                                  |
| `Storefront`           | `components/storefront/`                          | The public shop page's whole body (see "Storefront"): brand header, in-page nav, collections, popular row, listings, About, Reviews, Buying, closing call, and the owner's checklist                                                         |
| `ListingAsIdentity`    | `components/listing-as-identity/`                 | "Listing as <shop>" line with a Switch button, shown by the create wizard on step 1 and Review in shop context                                                                                                                               |
| `PermissionMatrix`     | `components/permission-matrix/`                   | A role's access as a list at every width: one row per area (what it covers) with one mark, Full access / View only / No access. Read-only; takes `permissions`                                                                               |
| `RoleCard`             | `components/role-card/`                           | One role inside the "What Each Role Can Do" section: its one-line summary (`ROLE_SUMMARIES`) and its PermissionMatrix. No name, lock or "System" chip: the tab names the role                                                                |
| `RoleSelect`           | `components/role-select/`                         | Role choice as option cards (shared `RadioButton variant="cards"`), one per assignable role with its summary under the name; never offers Owner; exports `ROLE_SUMMARIES`                                                                    |
| `RolesPermissionsPage` | `components/roles-permissions-page/`              | Full page component for /dashboard/shop/roles — Members and invites first (owner), then a tab per role with its permission matrix                                                                                                            |
| `InviteAccept`         | `components/invite-accept/`                       | Client component, auth-gated accept UI for public invite page — uses `useAuth()` for post-login reactivity, maps API error codes to user-facing messages                                                                                     |
| `InviteMemberModal`    | `components/invite-member-modal/`                 | Dialog with the shared `Input` (email) + RoleSelect for creating shop invites, laid out by `DialogBody`. Owner-only, validates via `validateInviteInput`, handles 409 inline errors                                                          |
| `PendingInvitesList`   | `components/pending-invites-list/`                | The "Invitations" block inside the Members section: pending/expired/revoked invites with status Pills, relative timestamps, Copy link / Resend / Revoke (ConfirmationDialog). Renders nothing when there are no invites. Owner-only          |

## Pages

| Route                      | Description                                                                                                                                                                                                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/dashboard/shop/create`   | Shop creation page — renders `ShopCreationForm`                                                                                                                                                                                                                          |
| `/dashboard/shop/settings` | Shop settings page — shop details (name, slug, avatar, hero banner), subscription, and deletion. Owner sees all, Manager sees details read-only, Contributor redirected by ShopRouteGuard                                                                                |
| `/dashboard/shop/roles`    | Roles & Permissions page — system roles with permission matrices, member management with role dropdowns, ownership transfer, and "Add Custom Role" upsell (Owner-only)                                                                                                   |
| `/shop/[slug]`             | Public shop page, the storefront: a landing page for the seller's business. See "Storefront" below                                                                                                                                                                       |
| `/invite/[token]`          | Public invite acceptance page — server component using admin client to fetch invite data, renders `InviteAccept`. Unauthenticated users see a sign-in prompt. Invalid tokens → 404.                                                                                      |
| `/shop/transfer/[token]`   | Ownership transfer acceptance page — server component using admin client to fetch transfer data, validates user is intended recipient, renders `TransferAccept`. Auth required via proxy.ts guard. Invalid/wrong-user tokens → 404. Expired tokens show expired message. |

## Storefront (`/shop/[slug]`, phase 1: existing data only)

The public shop page is a landing page for the seller's business, built from what a shop already
has. No column, table or settings screen was added for it. `page.tsx` loads the data, writes the
metadata and the `Store` JSON-LD, and renders `Storefront` (`components/storefront/index.tsx`), a
plain component that takes loaded data as props so it can be tested without a server.

**Top to bottom.** A section renders only when its data exists, and the in-page nav lists only
the sections that rendered.

| Section                  | Component               | Renders when                                                             |
| ------------------------ | ----------------------- | ------------------------------------------------------------------------ |
| "Your Storefront"        | `StorefrontChecklist`   | The viewer is the owner AND something is missing. Never for a visitor    |
| Brand header + facts bar | `StorefrontBrand`       | Always. Each fact is omitted when empty (no rating without a review)     |
| In-page nav              | `StorefrontNav`         | Always (Shop, About, Reviews when there are reviews, Buying)             |
| Shop the collections     | `StorefrontCollections` | The shop stocks 2+ categories and has 4+ listings                        |
| Popular in this shop     | `StorefrontPopular`     | 6+ listings and 3+ of them watched                                       |
| All listings             | (in `Storefront`)       | Always: `ShopListingControls` + `ListingGrid`, or the empty line         |
| About                    | `StorefrontAbout`       | Always. No description: one generated sentence that only counts listings |
| Reviews                  | `ReviewsSection`        | The shop has at least one review                                         |
| Buying from this shop    | `StorefrontBuying`      | Always. The shop's own block only when its listings give it lines        |
| Closing call             | `StorefrontClosing`     | The viewer is not the owner                                              |

**Rules.**

- **Nothing is invented.** Every derived line comes from `components/storefront/derive.ts` (pure
  functions, tested): "Ships from" is the place most listings name, "Free shipping on 4 of 5
  items" counts `shipping_paid_by = 'seller'`, local pickup counts `local_pickup`. The shop has
  nowhere to write a policy, so the page states none. The three "Every Purchase on Nessi" points repeat
  Home's trust panel and `/buying` word for word and promise no refund; change all three together.
- **One preloaded image, and it is the hero**: the banner (`ShopHeroBanner`), else the lead of a
  three-photo mosaic of the shop's own listings, else (under three photographed listings) a
  forest panel with the shop's initials and the first grid card preloads instead. `data-lcp` is
  `shop-hero` in the first two cases. `Storefront` computes `heroPreloads`; keep the three in step.
- **Collections filter in place.** A tile links to `?category=<one>#shop-listings` through
  `serializeShopListingQuery`, the same URL state the grid's chips write. There is no shop
  parameter on `/search` or `/category/[slug]`, so the tiles never leave the shop.
- **The in-page nav** sticks at `top: var(--shell-top-inset)` on `--z-sticky` and marks the section
  being read with `aria-current="location"`. It must stay a direct child of the page container: a
  sticky element only travels inside its parent. Sections it targets carry
  `scroll-margin-top: calc(var(--min-touch-target) + var(--spacing-500))`.
- **Owner view.** The owner gets `EditShopButton` and Share in place of Follow and Message, no
  closing call, and the checklist (logo, banner, description, four listings). Only what is left
  gets a row, a hint and a button; what is done is one line of ticks under them, so the panel
  stays short above the owner's own shop. An item's title is a noun ("Banner") and its button
  carries the verb ("Add a Banner"), so the two never repeat. The buttons switch to the shop and
  then open Shop settings or the listing wizard, as `EditShopButton` does. The tagline is not on
  the checklist because Shop settings has no field for it.
- **`brand_colors` is not read.** The column is null for every shop and nothing writes or
  validates it. Do not paint text or buttons from an owner's free-form color: theming, when it
  comes, is a choice among curated palettes whose contrast was checked in advance.
- **The page column** (1360px at most, as on every route since 2026-12-28). A stored banner is
  at most 1800x600, so it is never enlarged; one uploaded before 2026-12-28 is 1200x400 and shows
  a little enlarged above 1280 until it is replaced. From xl the hero is 4:1, not 7:2, so it is 340px tall at 1440 and
  the first products still share the first screen with the name. The inventory grid is
  `ListingGrid wide` (four across, five from 1536) and reviews are three across from xl.
- **Looked at, 2026-12-28** (four shops, 390 to 1728px, guest and owner). What that pass set, so
  it is not undone by accident: the desktop hero is 7:2, not the banner's 3:1, so the first
  products share the first screen with the name; the tagline sits directly under the name and
  "Verified Shop" and "Ships from" share one line under it; the fact labels are one word each
  ("Items", "Joined") so all five fit one line on a 320px phone; the nav's last label is
  "Buying" for the same reason, and its current underline is drawn under the label only (the
  first label sits on the column's edge); every section head is `SectionHeader size="md"` and
  the shop's name is the page's only display type; the listing grid is pulled out by the card's
  own padding so photographs sit on the column's edges; a collection tile's frame states
  `width: 100%` (its height cap otherwise narrows it through the aspect ratio); the three
  buying points are `align-content: start` (a grid shares spare height among auto rows, which
  moved one heading); "Who Runs It" is a sunken well and the empty state has a hairline, because
  on the Paper ground a white card on a white panel has no edge; the closing call is a strip
  with a section-size title, and its Follow button shows no count.
- The popular row uses `ListingCard layout="shopRow"`, a `CARD_PHOTO_SIZES` entry added for it
  (three across the page column at desktop, 432px photographs at 1440, 1.4 across on a phone).

## Avatar Upload API

`POST /api/shops/avatar`

- Requires `requireShopPermission(request, 'shop_settings', 'full')` — validates via `X-Nessi-Context` header
- Accepts `file` (image) + `shopId` in `multipart/form-data`
- Validates MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/gif`), 5MB limit
- Processes with `sharp`: resizes to 200x200, converts to WebP at 80% quality
- Uses admin client for storage upload (bypasses RLS; ownership verified in handler)
- Stores at `shops/{shopId}/avatar.webp` in the `profile-assets` bucket
- Returns `{ url: string }`

## Hero Banner Upload API

`POST /api/shops/hero-banner`

- Requires `requireShopPermission(request, 'shop_settings', 'full')` — validates via `X-Nessi-Context` header
- Accepts `file` (image) + `shopId` in `multipart/form-data`
- Validates MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/gif`), 5MB limit
- Processes with `sharp`: resizes to max 1800x600 (fit inside, no upscale), converts to WebP at 85% quality. Stored at `shops/{shopId}/hero-banner.webp` in the `profile-assets` bucket via the admin client (shop ownership is verified in the handler, not by RLS).
- Uses admin client for storage upload (bypasses RLS; ownership verified in handler)
- Stores at `shops/{shopId}/hero-banner.webp` in the `profile-assets` bucket
- Returns `{ url: string }`

## Shop Deletion API

`DELETE /api/shops/[id]`

- Requires `requireShopPermission(request, 'shop_settings', 'full', { expectedShopId })` — Owner-only via permission bypass
- Returns 401 (no session), 403 (insufficient permissions), 404 (not found or already soft-deleted)
- Performs best-effort storage cleanup before soft delete:
  - Removes shop assets at `shops/{shopId}/avatar.webp` and hero banner from `profile-assets` bucket
  - Queries shop-owned products → `product_images`, removes files from `listing-images` bucket
- Storage cleanup failures are caught and logged but do not block the soft delete
- Soft-deletes the shop row (`deleted_at = now()`) using the admin client
- Uses `parseStoragePath` helper to extract storage paths from Supabase public URLs
- Pattern mirrors `src/app/api/auth/delete-account/route.ts` (account deletion with storage cleanup)
- Returns `{ success: true }` on 200

## Invite API

`POST /api/shops/[id]/invites` — Create invite

- Requires `requireShopPermission(request, 'members', 'full', { expectedShopId })` — Owner-only
- Accepts `{ email, roleId }` in request body
- Validates email format and role validity (no Owner role invites)
- Enforces 5-member cap (`shop_members` count + pending `shop_invites` count >= `MAX_MEMBERS_PER_SHOP`)
- Checks for duplicate pending invites and existing membership
- Inserts `shop_invites` row with 7-day expiry, sends invite email via Resend
- Email failure is logged but does not block the 201 response
- Returns 201 with invite data, 400 for validation errors, 409 for cap/duplicate/existing member

`GET /api/shops/[id]/invites` — List invites

- Requires `requireShopPermission(request, 'members', 'view', { expectedShopId })` — Owner and Manager
- Returns all invites with inviter names (joined on `members` via `invited_by` FK), ordered by `created_at` DESC

`POST /api/shops/[id]/invites/[inviteId]/resend` — Resend invite

- Requires `requireShopPermission(request, 'members', 'full', { expectedShopId })` — Owner-only
- Regenerates token and resets `expires_at` to 7 days from now
- Resends invite email with new token (invalidates old links)
- Returns 200 with updated invite, 404 if not found, 400 if not pending

`DELETE /api/shops/[id]/invites/[inviteId]` — Revoke invite

- Requires `requireShopPermission(request, 'members', 'full', { expectedShopId })` — Owner-only
- Sets invite status to `revoked`
- Returns 200 with `{ success: true }`, 404 if not found, 400 if not pending

`POST /api/invites/[token]/accept` — Accept invite

- Auth required — returns 401 if no session (note: route is under `/api/invites/`, not `/api/shops/`)
- No `X-Nessi-Context` header required
- Looks up invite by token via admin client (bypasses RLS for read)
- Returns 404 if token not found
- Returns 400 with `{ error, code }` for non-pending invites: `code: 'INVITE_EXPIRED'`, `'INVITE_REVOKED'`, or `'INVITE_ALREADY_ACCEPTED'`
- Enforces `MAX_MEMBERS_PER_SHOP` (409 `MEMBER_LIMIT_REACHED`) and `MAX_SHOPS_PER_MEMBER` (409 `SHOP_LIMIT_REACHED`)
- Returns 409 `ALREADY_MEMBER` if user is already a shop member
- On success: inserts `shop_members` row, sets invite `status = 'accepted'`, returns 200 `{ success: true, shopId, shopName }`

## Roles API

`GET /api/shops/[id]/roles`

- Requires `requireShopPermission(request, 'members', 'view', { expectedShopId })` — any member with at least view access to the members domain can fetch roles
- Returns system roles and shop-specific custom roles for the given shop
- Response: `ShopRole[]` JSON with `AUTH_CACHE_HEADERS`

## Member Role Assignment API

`PATCH /api/shops/[id]/members/[memberId]/role`

- Requires `requireShopPermission(request, 'members', 'full', { expectedShopId })` — Owner-only
- Accepts `{ roleId: string }` in request body
- Validates: roleId exists and belongs to shop (or is system role), cannot assign Owner role, cannot change Owner member's role
- Returns `{ success: true, roleName: string }` on 200
- Returns 400 for invalid roleId, assigning Owner role, or changing Owner's role
- Returns 403 for non-Owner callers
- Returns 401 for unauthenticated requests

## Ownership Transfer API

### Database

`shop_ownership_transfers` table stores transfer requests. Schema: `id` (uuid PK), `shop_id` (FK to shops ON DELETE CASCADE), `from_member_id` (FK to members ON DELETE CASCADE), `to_member_id` (FK to members ON DELETE CASCADE), `token` (uuid UNIQUE), `status` (text: 'pending', 'accepted', 'cancelled'), `created_at` (timestamptz), `expires_at` (timestamptz). Partial unique index on `(shop_id) WHERE status = 'pending'` enforces one pending transfer per shop. RLS: authenticated users can SELECT where they are from/to member.

### Flow

1. **Initiate**: Owner calls `POST /api/shops/{id}/ownership` with `{ newOwnerId }` → creates pending record, sends email with acceptance link to `{APP_URL}/shop/transfer/{token}`. Returns 409 if pending transfer already exists.
2. **View**: Any shop member can check for pending transfer via `GET /api/shops/{id}/ownership-transfer` → returns transfer record or 404.
3. **Cancel**: Owner cancels via `DELETE /api/shops/{id}/ownership-transfer` → sets status to 'cancelled'.
4. **Accept**: Transferee accepts via `POST /api/shops/ownership-transfer/{token}/accept` → atomic ownership swap: `shops.owner_id` updated, new owner promoted to Owner role, old owner demoted to Manager.
5. **Expiry**: Transfers expire after 7 days, checked at query time (`expires_at > now()`). No background job.

### Endpoints

`POST /api/shops/[id]/ownership` — Initiate transfer (refactored from instant swap)

- Requires `requireShopPermission(request, 'members', 'full', { expectedShopId })` — Owner-only
- Accepts `{ newOwnerId }`, validates new owner is a shop member
- Returns 409 if pending transfer already exists
- Sends ownership transfer email via Resend (failure logged, does not block response)
- Returns 200 `{ success: true }`

`GET /api/shops/[id]/ownership-transfer` — Fetch pending transfer

- Requires `requireShopPermission(request, 'members', 'view', { expectedShopId })`
- Returns pending, non-expired transfer or 404

`DELETE /api/shops/[id]/ownership-transfer` — Cancel pending transfer

- Requires `requireShopPermission(request, 'members', 'full', { expectedShopId })` — Owner-only
- Sets status to 'cancelled', returns 404 if none pending

`GET /api/shops/ownership-transfer/[token]` — Fetch transfer by token

- Auth via server Supabase client only — no `X-Nessi-Context` required
- Returns `OwnershipTransferWithDetails` (shop name, member names, expiry)
- Returns 401 (unauthenticated), 403 (wrong user), 410 (expired), 404 (invalid/non-pending)

`POST /api/shops/ownership-transfer/[token]/accept` — Accept transfer

- Auth via server Supabase client only — no `X-Nessi-Context` required
- Validates: token exists (404), pending (404), not expired (410), user is `to_member_id` (403)
- Performs atomic swap: `shops.owner_id`, new owner → Owner role, old owner → Manager role
- Returns 200 `{ success: true, shopId, shopName }`
- Uses `SYSTEM_ROLE_IDS` constants for role assignment

### Email Template

`src/features/email/templates/ownership-transfer.ts` — `ownershipTransferRequest({ shopName, ownerName, token })` returns `EmailTemplate`. CTA links to `{APP_URL}/shop/transfer/{token}`. Includes 7-day expiry notice and safe-to-ignore disclaimer.

## Shared Components Reused

- `InlineEdit` from `@/components/controls/inline-edit`
- `Modal` from `@/components/layout/modal`
- `AvatarUpload` from `@/components/controls/avatar-upload` — accepts configurable `uploadUrl` and `extraFormData` props
- `ImageCropper` from `@/components/controls/image-cropper` — used by `HeroBannerUpload` to let users crop the banner before upload
- `Button` from `@/components/controls/button`
- Toast context from `@/components/indicators/toast/context`

## Key Patterns

- **Direct Supabase access** — Most services use the browser client (`@/libs/supabase/client`) directly, with RLS policies enforcing authorization. Exceptions: `deleteShop()` calls the API route for server-side storage cleanup, and avatar uploads go through `POST /api/shops/avatar` for server-side image processing.
- **Standardized API authorization** — All shop API routes (except `POST /api/shops` for creation) use `requireShopPermission` from `src/libs/shop-permissions.ts` instead of manual `owner_id` checks. Routes with `shopId` in URL params pass `{ expectedShopId }` to prevent privilege escalation. Routes with `shopId` in the request body validate it matches `result.shopId` after the permission check.
- **Database-derived types** — `Shop` type comes from `Database['public']['Tables']['shops']['Row']` and `ShopMember` from `Database['public']['Tables']['shop_members']['Row']`, ensuring type safety with the schema.
- **System-managed fields** — `ShopInsert` and `ShopUpdate` omit fields managed by database triggers or system processes (id, created_at, updated_at, deleted_at).
- **Soft delete** — Shops are soft-deleted via the `deleted_at` column. Queries that list or fetch active shops filter `deleted_at IS NULL`.
- **Slug uniqueness** — Shop slugs are checked for uniqueness against the shared `slugs` table (not just the shops table), since slugs are a cross-entity namespace shared with member slugs. The `generateSlug` utility in `src/features/shared/utils/slug.ts` handles auto-generating a slug from a display name.
- **Avatar upload via API route** — Unlike standard shop CRUD (direct Supabase), avatar uploads go through `POST /api/shops/avatar` for server-side image processing with `sharp`.
- **Server-side deletion with storage cleanup** — Shop deletion uses `DELETE /api/shops/[id]` (server-side API route with admin client) to clean up storage objects before soft-deleting. The `deleteShop()` service function calls this API route via `fetch`. This parallels the account deletion pattern in `src/app/api/auth/delete-account/route.ts`.
- **Shop membership limit** — Members can belong to a maximum of 5 shops (owned + member-of combined). Enforced at the application layer via `checkMemberShopLimit` in `POST /api/shops` (returns 409 `SHOP_LIMIT_REACHED`). Invite creation (#252) and invite acceptance (#253) endpoints should also call this utility before adding a membership. The limit is defined in `constants/limits.ts` — no database-level constraint.
- **Deleted role fallback** — When a member's `role_id` references a deleted custom role (not found in the `useShopRoles` data), both the role badge and the `RoleSelect` option cards default to "Contributor" (`SYSTEM_ROLE_IDS.CONTRIBUTOR`). This avoids runtime errors and ensures graceful degradation without requiring a database migration.
- **PermissionMatrix is read-only** — The three system roles cannot be edited, so `PermissionMatrix` only shows a role's access (it took a `disabled` prop for a future custom-role editor that was never built; the prop did nothing and was removed on 2026-12-28). Shop dialogs that carry a field share `components/dialog-body/` (`DialogBody`: text, field, then the action row, with no padding of its own).

## Invite Auto-Accept (New User Registration)

When an unauthenticated user lands on `/invite/[token]`, the `InviteAccept` component shows both "Sign Up" and "Sign In" buttons. "Sign Up" navigates to `?register=true&invite={token}` and "Sign In" to `?login=true`, both of which the shell's `AuthQueryListener` (`src/features/shell/components/auth-query-listener/`) consumes.

### Flow

1. User clicks "Sign Up" on the invite page → URL gets `?register=true&invite={token}`
2. `AuthQueryListener` reads the params once auth has resolved, strips every auth param with `history.replaceState`, then acts: a guest gets `useAuthModalStore.getState().openRegister(token)`; an already-authenticated user is sent to `router.replace('/invite/{token}')` so the invite page handles acceptance
3. `inviteToken` lives in `useAuthModalStore` and is threaded `AuthModals` → `RegisterForm` → `OtpInput` (via props)
4. After `verifyOtp()` succeeds in `OtpInput`, if `inviteToken` is present, `acceptShopInvite(inviteToken)` is called
5. On accept success: `onInviteAccepted({ shopName })` fires → `AuthModals` shows the "You've joined {shopName}!" toast and `router.push('/dashboard')` (any pending post-login continuation is discarded — the invite flow owns the destination)
6. On accept failure: the error is silently caught in `OtpInput` — account creation is never blocked. `AuthModals` sees `inviteToken` with no accepted shop name and shows an error toast suggesting manual acceptance

### Key Design Decisions

- **URL query params** for token transport — no localStorage, no context providers
- **Invite token lives in `useAuthModalStore.inviteToken`** — cleared by `close()` and `reset()`, but deliberately **preserved** by `switchToLogin()`/`switchToRegister()`, so a register → login → register round trip inside the dialog does not silently drop the invite
- **Failure is never blocking** — all accept calls are wrapped in try/catch
- **`acceptShopInvite`** is reused from `services/shop-invites.ts` (same function used by the manual accept button)
- **Switching shops from the account page** — the "You own shops" links in the delete-account modal call `useContextSwitch().switchToShop(shop.id, shop.shop_name)` before navigating to `/dashboard/shop/settings`, so `ShopRouteGuard` no longer bounces them

## Invariants and permission enforcement (2026-12-03, migration `20261203000600`)

- **A live shop's owner always has an Owner membership row.** `AFTER INSERT` on `shops` adds it;
  a deferred constraint trigger refuses any commit that leaves `shops.owner_id` without one (so the
  owner cannot be removed; transfer first). Permission checks read `shop_members`, never `owner_id`.
- **Ownership Transfer** (`accept_ownership_transfer`) demotes every current Owner row to Manager
  before promoting (or adding) the recipient, so the one-owner index never trips. It raises
  `transfer_not_pending` / `transfer_expired` / `transfer_shop_gone`, which the accept route maps to
  words. Statuses: pending, accepted, cancelled, `declined` (`POST /api/shops/ownership-transfer/[token]/decline`),
  `expired` (marked on accept or when a new request is made). `GET /api/shops/[id]/ownership-transfer`
  answers `200 null` when none is pending.
- **403 codes.** `requireShopPermission` answers `{ error, code }` with `SHOP_CONTEXT_REQUIRED`,
  `SHOP_CONTEXT_MISMATCH`, `SHOP_ACCESS_REVOKED` (no membership) or `SHOP_PERMISSION_DENIED`. The
  client revokes the shop context only on `SHOP_ACCESS_REVOKED` (SS-B6: a Contributor was thrown
  out by the unread-count 403).
- **The matrix in SQL.** `shop_member_has_permission(shop, feature, level)` backs the shops
  UPDATE policy (Shop Settings: full), `orders_shop_staff_select` (Orders: view) and
  `offers_select_shop_staff` (Pricing: view). `hasShopPermission` / `canActAsOrderSeller` in
  `src/libs/shop-permissions.ts` are the server-side equivalents for objects that name their shop.
- **Shop sales.** `orders.shop_id` (from the listing). Sales in shop context lists the shop's
  orders; staff with Orders: full can ship; staff with Pricing: full answer offers to the shop.
  Payout still goes to the lister: see `docs/launch-checklist.md`.
- **Shop assets go through `@/libs/fetch`.** `uploadShopAvatar`, `uploadShopHeroBanner` and
  `removeShopMember` (services/shop.ts) send `X-Nessi-Context`; raw `fetch` to a
  `requireShopPermission` route is always a 403 (SS-B8).
- **Invites report the truth.** Create/resend answer `{ ...invite, emailSent, inviteUrl }` (and
  `notified` for an existing member, who also gets a `shop_invite` notification). When the email
  did not go, the modal hands the owner the link; pending rows have "Copy Link".
- **Nothing is sold.** No Premium plan, custom-role upsell or subscription section is shown; a shop
  is free.
- Tests: `__tests__/shops.db.test.ts` (uploads, removal, transfers, invariant) and
  `__tests__/permission-matrix.db.test.ts` (every route × Owner/Manager/Contributor of Ozark, Sales
  scoping, shop offers). Seeded: hank Owner, earl Manager, sam Contributor of Ozark Bait & Barrel.

## Handles and role access (2026-12-03, verify-seller #1/#3)

- **A deleted shop's handle is released.** Migration `20261203001000`: `shops.slug` is unique
  among live shops only (`shops_slug_live_key`), and soft-deleting a shop deletes its `slugs` row
  in a trigger, so the availability check (`check_slug_available`, the `slugs` table) and the
  insert can never disagree. A real conflict is `409 { code: 'SLUG_TAKEN' }`, shown on the
  handle field. `checkMemberShopLimit` counts live shops only. Members are hard-deleted, so their
  slugs cannot disagree.
- **`config/shop-route-access.ts`** is the one table of what each dashboard page needs from a
  shop role (`SHOP_ROUTE_RULES`, `canOpenInShop`, `noAccessSentence`). `ShopRouteGuard` explains
  any closed page with "Your role in <shop> doesn't include <area>. Ask the owner if you need
  it."; SideNav (`getShopNavItems`) and the account menu hide the same pages; the tab bar's Messages
  gates; hub tiles use `can()`. Test: `config/__tests__/shop-route-access.test.ts`.

## Shop Roles

Shop member roles are stored in the `shop_roles` table with a FK from `shop_members.role_id`. Three system roles are seeded with deterministic UUIDs:

| Role        | UUID                                   | Permissions                                                                       |
| ----------- | -------------------------------------- | --------------------------------------------------------------------------------- |
| Owner       | `11111111-1111-1111-1111-111111111101` | Full access to all 6 domains                                                      |
| Manager     | `11111111-1111-1111-1111-111111111102` | Full on listings/pricing/orders/messaging, view on shop_settings, none on members |
| Contributor | `11111111-1111-1111-1111-111111111103` | Full on listings only                                                             |

Use `SYSTEM_ROLE_IDS` from `constants/roles.ts` to reference these UUIDs in application code — never hardcode the UUID strings directly. Use `checkPermission`, `hasAccess`, `hasFullAccess`, and `meetsLevel` from `utils/check-permission.ts` to check a member's effective permission level for a feature — never hardcode permission logic for specific roles.

System roles have `shop_id IS NULL` and `is_system = true`. Future custom roles will have a `shop_id` FK to a specific shop. RLS allows all authenticated users to read system roles; custom roles are only visible to members of that shop.

## Server-Side Permission Middleware

API routes that require shop-level authorization use `requireShopPermission` from `src/libs/shop-permissions.ts`. This replaces manual `owner_id` checks with role-based permission checking.

### Usage Pattern

```ts
import { requireShopPermission } from '@/libs/shop-permissions';
import { NextResponse } from 'next/server';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: shopId } = await params;

  const result = await requireShopPermission(request, 'members', 'full', {
    expectedShopId: shopId,
  });
  if (result instanceof NextResponse) return result;

  const { user, shopId: contextShopId, member } = result;
  // ... route logic
}
```

### How It Works

1. Authenticates via server Supabase client (`getUser()`) — returns 401 if no session
2. Parses `X-Nessi-Context` header (format: `shop:{shopId}`) — returns 403 if missing/invalid
3. Validates `expectedShopId` matches the context header shopId (prevents privilege escalation) — returns 403 on mismatch
4. Queries `shop_members` joined with `shop_roles` via admin client (bypasses RLS)
5. Owner bypass: `is_system === true && slug === 'owner'` always passes
6. Permission check: uses `meetsLevel()` to compare user's level against required level

### Key Types

- `ShopPermissionResult` — success return: `{ user, shopId, member }` where `member` includes typed `shop_roles`
- `RequireShopPermissionOptions` — `{ expectedShopId?: string }` for URL param validation
- Return type is `Promise<NextResponse | ShopPermissionResult>` — use `instanceof NextResponse` to discriminate

### Important

- Always pass `{ expectedShopId: shopId }` when the route has a shop ID in the URL params — this prevents a caller from having context for Shop A but operating on Shop B
- The helper is stateless — no caching across requests
- Owner bypass uses the role's `is_system` + `slug` fields, NOT `shops.owner_id`

## Protected columns and owner-only actions (2026-12-03, `20261203000800` §5)

- Direct updates to `shops` through the Data API (staff with full Shop settings) change only the
  storefront (name, description, tagline, identity tags, colors, avatar, banner). The
  `guard_shops_protected_columns` trigger keeps `owner_id`, `slug`, `is_verified`, `is_featured`,
  `subscription_*`, `stripe_*`, counters, `status`, `deleted_at` and `created_at` for any direct
  member write; the API routes (service role) are unaffected. Members cannot insert or delete
  shops directly.
- Deleting a shop (`DELETE /api/shops/[id]`) and starting an ownership transfer
  (`POST /api/shops/[id]/ownership`) are the Owner's alone, whatever a custom role grants.
- `shop_members` has no member INSERT/UPDATE: people join by invite only.
  `POST /api/shops/[id]/members` answers 410 (`addShopMember` / `useAddShopMember` were removed;
  nothing used them). Leaving a shop, or the owner removing someone, still works.
- Shop listings are managed by current staff with Listings (`can_manage_listing()` in SQL,
  `canManageListing` in `src/libs/shop-permissions.ts`), whoever listed them.

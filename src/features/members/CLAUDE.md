# Members Feature

## Overview

Member profile management for Nessi's C2C marketplace users. Handles member data fetching, updates, slug generation, onboarding status, and a branching onboarding wizard (3 steps for buyers, 5 steps for sellers) that runs on first login. Members are identified by `first_name + last_name`.

## Architecture

- **types/member.ts** — Database-derived types: `Member` (from members Row), `MemberUpdateInput` (Update minus 11 system-managed fields), `OnboardingStatus`
- **types/onboarding.ts** — Onboarding form types (`OnboardingStep1Data`, `OnboardingIntentData`, `OnboardingFishingData`, `OnboardingSellerTypeData`, `OnboardingBioData`, `OnboardingFormData`), union types (`OnboardingIntent`, `OnboardingSellerType`), and option constants (`SPECIES_OPTIONS`, `TECHNIQUE_OPTIONS`, `US_STATES`)
- **types/seller.ts** — Seller precondition types: `SellerPreconditions` (canDisable, activeListingsCount, activeOrdersCount)
- **services/member.ts** — Direct Supabase queries via browser client (RLS handles authorization, no API routes needed)
- **services/member-server.ts** — Server-side Supabase queries via server client (for server components, e.g., public profile page)
- **validations/onboarding.ts** — Yup schemas for each wizard step (`step1Schema`, `intentSchema`, `fishingSchema`, `sellerTypeSchema`, `bioSchema`)
- **stores/onboarding-store.ts** — Zustand store managing wizard step state and collected form data
- **hooks/use-member.ts** — Tanstack Query hooks for data fetching and mutations

## Service Functions

| Function                     | Purpose                                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getMember(userId)`          | Fetch member by user ID, returns `Member \| null`                                                                                                 |
| `getMemberBySlug(slug)`      | Fetch member by URL slug (excludes soft-deleted), returns `Member \| null`                                                                        |
| `updateMember(userId, data)` | Update allowed member fields, returns updated `Member`                                                                                            |
| `checkSlugAvailable(slug)`   | Slug uniqueness check via `check_slug_available` RPC against `slugs` table, returns `boolean`                                                     |
| `generateSlug(name)`         | Convert name to URL-safe slug (pure function, no DB call)                                                                                         |
| `completeOnboarding(userId)` | Sets `onboarding_completed_at` to now via `updateMember`, returns `Member`                                                                        |
| `getSellerPreconditions()`   | Fetch seller precondition data via `/api/members/seller-preconditions`, returns `SellerPreconditions`                                             |
| `toggleSeller(isSeller)`     | Toggle seller status via `/api/members/toggle-seller`. When disabling, hides all member products (`is_visible = false`). Returns updated `Member` |

### Server-side Service Functions (`services/member-server.ts`)

| Function                      | Purpose                                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| `getMemberBySlugServer(slug)` | Server-side fetch member by slug (for server components), returns `Member \| null` |

## Hooks

| Hook                               | Query Key                                                                   | Purpose                                                                                            |
| ---------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `useMember(userId, enabled?)`      | `['members', userId]`                                                       | Fetch member by user ID                                                                            |
| `useMemberBySlug(slug, enabled?)`  | `['members', 'slug', slug]`                                                 | Fetch member by slug                                                                               |
| `useUpdateMember()`                | mutation, invalidates `['members']`                                         | Update member fields                                                                               |
| `useCompleteOnboarding()`          | mutation, invalidates `['members']`                                         | Mark onboarding complete by setting `onboarding_completed_at`                                      |
| `useSlugCheck(slug, enabled?)`     | `['slugs', 'check', slug]`                                                  | Slug availability check via slugs table RPC (enabled when slug >= 2 chars, 30s stale time)         |
| `useSellerPreconditions(enabled?)` | `['members', 'seller-preconditions']`                                       | Fetch seller precondition data (active listings/orders count). Only enabled when `enabled` is true |
| `useToggleSeller()`                | mutation, invalidates `['members']` + `['members', 'seller-preconditions']` | Toggle seller status with product visibility side effect                                           |

## Utilities

| Function                                 | File                   | Purpose                                    |
| ---------------------------------------- | ---------------------- | ------------------------------------------ |
| `formatMemberName(firstName, lastName)`  | `utils/format-name.ts` | Returns `"firstName lastName"` for display |
| `getMemberInitials(firstName, lastName)` | `utils/format-name.ts` | Returns uppercase initials (e.g. "KH")     |

## Onboarding Components

The wizard lives under `components/onboarding/` and supports a branching flow:

- **Buyer path (4 visual steps):** Display Name → Intent → Fishing Identity → Bio
- **Seller path (5 visual steps):** Display Name → Intent → Fishing Identity → Seller Type → Bio

Internal step numbering is 1-5; the buyer path skips step 4 (seller type). The progress indicator maps internal steps to visual positions.

| Component                | Purpose                                                                                                                                                                                                                                                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `onboarding-wizard/`     | Main container — reads auth state, guards against unauthenticated access, routes between steps with branching logic                                                                                                                                                                                                                        |
| `step-display-name/`     | Step 1 — avatar upload only (no name input, name comes from registration). The photo is saved to `members.avatar_url` the moment it uploads: the last step's save goes through `/api/members/profile` (it carries the bio), whose whitelist has no `avatar_url`, which is how the photo used to be lost (SB-S3)                            |
| `step-intent/`           | Step 2 — "How do you plan to use Nessi?" with buyer/seller selection cards (`role="radiogroup"`)                                                                                                                                                                                                                                           |
| `step-fishing-identity/` | Step 3 — species and technique `PillSelector` multi-selects + home state dropdown (all optional)                                                                                                                                                                                                                                           |
| `step-seller-type/`      | Step 4 (seller path only) — "How do you want to sell?" with free/shop selection cards. Shop has "set up after" note                                                                                                                                                                                                                        |
| `step-bio/`              | Step 5 — bio textarea (280 char max), conditionally sets `is_seller = true` for seller+free path, calls completeOnboarding, then hands off by `utils/onboarding-next-step.ts` (free seller → new listing, shop → shop setup, buyer → search) with a "Welcome to Nessi" toast                                                               |
| _(step progress)_        | Rendered by the shared `Stepper` at `src/components/layout/stepper/` — the private `progress-indicator/` was deleted in Phase 0. `onboarding-wizard` passes `totalSteps` unlabeled steps and keeps its own `computeVisualStep` mapping for the buyer path, and passes `ariaLabel="Onboarding progress"` so the nav landmark keeps its name |

### AvatarUpload (`src/components/controls/avatar-upload/`)

Reusable avatar component used in Step 1. Accepts a `name` prop (not `displayName`). Shows camera icon placeholder when no image is set. On file pick it POSTs to `/api/members/avatar` and calls `onUpload(url)` with the returned public URL.

## Avatar Upload API

`POST /api/members/avatar` — server-side avatar upload route.

- Requires an authenticated session (401 if not logged in)
- Accepts `multipart/form-data` with a `file` field (JPEG, PNG, WebP, or GIF, max 5 MB)
- Uses `sharp` to resize to 200x200 cover crop and re-encodes as WebP at 80% quality
- Stores under `members/{userId}/avatar.webp` in the `profile-assets` Supabase Storage bucket with `upsert: true`
- Returns `{ url: string }` — the public URL of the uploaded avatar

## Account Components

The account page (`/dashboard/account`) displays and edits member data via collapsible card sections. Components live under `components/account/`.

| Component           | Purpose                                                                                                                                                                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| `personal-info/`    | Display name inline-edit with uniqueness check, avatar upload, bio textarea (280 char)                                                                                                                                                                                                             |
| `fishing-identity/` | Species/technique pill selectors, home state dropdown, years fishing inline-edit                                                                                                                                                                                                                   |
| `notifications/`    | 4 email switches for `notification_preferences.email`, each described by the emails it gates: Messages and offers (`community_messages`), Orders (`order_updates`), Price drops (`listing_activity`), News from Nessi (`marketing`, no emails yet). No browser switch: nothing requests permission |     |
| `seller-settings/`  | `is_seller` toggle with real precondition validation — disables toggle when active listings exist, shows dynamic count message, hides products on toggle-off via `useToggleSeller`                                                                                                                 |
| `linked-accounts/`  | Stripe Connect placeholder (disabled "Connect" button) — ready for future integration                                                                                                                                                                                                              |

### MemberCompleteness (`components/member-completeness/`)

Progress bar computing completeness from 5 fields (20% each): `avatar_url`, `bio`, `primary_species`, `primary_technique`, `home_state`. Hidden at 100%.

### StartSellingCta (`components/start-selling-cta/`)

Full-width CTA card shown on the dashboard when `is_seller === false`. Displays a currency icon, headline ("Start selling your gear"), value proposition text, and a "Start selling" button. Accepts `onStartSelling: () => void` callback prop to trigger the seller onboarding modal.

### SellerOnboardingModal (`components/seller-onboarding-modal/`)

2-step modal for post-onboarding seller opt-in. Step 1: terms/info with checkbox acceptance. Step 2: seller type choice (free profile vs shop) using a keyboard-navigable radiogroup card pattern. Choosing "free" calls `useUpdateMember` to set `is_seller: true` with a success toast. Choosing "shop" signals the parent to redirect to `/dashboard/shop/create`. Props: `isOpen`, `onClose`, `userId`, `onComplete(path: 'free' | 'shop')`.

### Trust & Identity Components

All three had their DS pass in Phase 0. **None has a production consumer** — they render only in
`/dev/components`, and wiring them into the member profile is SP7's. Their deliberate departures from
the DS are recorded in `docs/design/v1/components/exceptions.md`; read it before "aligning" them.

| Component           | Location                         | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VerificationBadge` | `components/verification-badge/` | Pill badge: Trusted Seller, Tournament Angler, Verified Maker, etc. Five variants. The `orange` and `neutral` ones are DS **tinted chips** (pale fill, dark ink of the same hue, plus a 1.5px inset edge so a pale chip on a sand ground still reads as a chip); the other three stay saturated fills with white text. **There is no tooltip.** The DS specifies "tap opens tooltip explaining how badge was earned" and the component has no prop to carry one — see exceptions O-5.                                                         |
| `TrustStatRow`      | `components/trust-stat-row/`     | Seller summary: avatar + name + rating + message button + 3-stat row (response time, joined, sales). The vertical rules are the **shared `Divider`'s `vertical` variant**, not two hand-rolled rules. The half star is real clipped geometry — an empty star with a 50%-wide overflow-hidden clip of a filled star over it — so "half" is told apart by shape rather than by a paler tint. Full and half stars share the star role `--fill-accent-strong` (accent-700, the same ink `RatingDisplay` reads); the empty star is `--fill-track`. |
| `OfferUi`           | `components/offer-ui/`           | Offer lifecycle: pending (3 buttons), floor warning (70% minimum), accepted (checkout CTA). Countdown timer. The offer amount no longer renders in `--color-accent-500`, which clears 4.5:1 on no surface in this palette.                                                                                                                                                                                                                                                                                                                    |

## State Management

The onboarding wizard uses a Zustand store (`stores/onboarding-store.ts`) to hold step data across renders without lifting state to a parent.

- Created with `create<OnboardingState>()` and wrapped with `createSelectors` from `@/libs/create-selectors`
- Access individual slices via auto-generated selectors: `useOnboardingStore.use.currentStep()`, `useOnboardingStore.use.intentData()`, etc.
- **State fields:** `intentData` (intent: buyer/seller/null), `fishingData`, `sellerTypeData` (sellerType: free/shop/null), `bioData`, `avatarUrl`, `totalSteps`, `currentStep`
- **Branching logic:** `nextStep()` skips step 4 when `intent === 'buyer'`. `prevStep()` reverses the skip. `totalSteps` is computed from intent (4 for buyer, 5 for seller).
- **Seller type clearing:** Setting intent to `'buyer'` automatically clears `sellerTypeData`
- Actions: `nextStep()`, `prevStep()`, `goToStep(n)`, `setIntentData()`, `setFishingData()`, `setSellerTypeData()`, `setBioData()`, `setAvatarUrl()`, `reset()`
- `reset()` is called after `completeOnboarding` succeeds to clear state

## Key Patterns

- **Direct Supabase access** — Services use the browser client (`@/libs/supabase/client`) directly, not API routes. RLS policies enforce that users can only read any member but only update their own.
- **Database-derived types** — `Member` type comes from `Database['public']['Tables']['members']['Row']`, ensuring type safety with the schema.
- **System-managed fields** — `MemberUpdateInput` omits 11 fields (id, timestamps, Stripe fields, reputation stats, activity stats) that are managed by database triggers or admin operations.
- **Onboarding integration** — The `checkOnboardingComplete()` function in `src/features/auth/services/onboarding.ts` queries this feature's members table for `onboarding_completed_at`.
- **Slug generation** — Member URLs use slugs (e.g., `/user/john-doe-4829`). The auto-create trigger generates slugs on signup; `generateSlug` is available for client-side preview.
- **Avatar storage** — Avatars live in the `profile-assets` bucket at `members/{userId}/avatar.webp` (shop avatars and hero banners share that bucket under `shops/{shopId}/`), one file per user, upserted on each upload. There is no `avatars` bucket. Storage RLS checks the `members/{uid}/*` prefix, so the member route uses the user's JWT rather than the admin client.
- **No display_name** — Members are identified by `first_name + last_name`. The `display_name` column was removed. Custom display names are a shop-only feature.

# Appendix A — Interface contract

Source of truth: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md`. Where the spec leaves a name, file location, prop or default unstated, **this document fixes it and is binding for all eight plan-writers**. Items the spec does not name are marked **[contract addition]** — they exist only to keep the eight steps consistent; do not rename or relocate them.

Conventions used below: hooks are **named exports** (`export function useX`), components are **default exports** (`export default function X`), Zustand stores are **default exports** wrapped in `createSelectors` (mirrors `src/features/context/stores/context-store.ts`), pure config/constants are **named exports**. Types the repo already defines are referenced by import path, never redefined.

---

## 1. Global Constraints (quoted verbatim)

**Mobile-first**

- Root `CLAUDE.md`: "**Mobile-first is mandatory.** Nessi is a consumer marketplace — the majority of users browse, buy, and list gear on their phones. All styles must be written for the smallest screen first, then progressively enhanced with `@include breakpoint()` for larger viewports. Never write `max-width` media queries or desktop-first styles that get overridden downward."
- `src/styles/CLAUDE.md`: "**Base styles = mobile styles.** The un-media-queried CSS is what phones see. No exceptions." / "**Never use `max-width` media queries.**" / "**Never use `@media (max-width: ...)` directly.** Always use `@include breakpoint()`"
- Spec §11.5: "Breakpoints are xs 320 / sm 375 / md 768 / lg 1024 / xl 1280 via `@include breakpoint()` only; `lg` is "desktop" for chrome decisions." (Actual mixin values in `src/styles/mixins/breakpoints.scss`: `xs: 320px, sm: 375px, md: 768px, lg: 1024px, xl: 1280px`. `src/styles/CLAUDE.md` currently lists wrong values (sm 480 / xl 1200) and `--space-*` tokens that do not exist — step 1 corrects it.)
- Spec §8: reduced motion blocks are "wrapped in `@media (prefers-reduced-motion: reduce)` blocks (precedent: `create-wizard.module.scss`) — the one permitted raw media query."

**Naming / component shape**

- Root `CLAUDE.md`: "All file and folder names use **kebab-case**, enforced by `eslint-plugin-check-file`" … "**Exports:** React components use PascalCase (`export default function LoginForm`), hooks use camelCase with `use` prefix (`export function useAllProducts`)"
- Spec §3: "Every component is a folder with `index.tsx` + `{name}.module.scss` + `__tests__/index.test.tsx`, kebab-case, tokens only, `@use '@/styles/mixins/breakpoints' as *;`, mobile-first. Mounted checks use the `useSyncExternalStore` idiom (react-hooks v7 forbids `setState` in effects). Icons from `react-icons/hi`; chrome text is DM Sans (serif only for the wordmark asset). Vendor prefixes are never written by hand"

**Tokens only**

- `src/styles/CLAUDE.md`: "**Do not hardcode colors, spacing, font sizes, or shadows.** Always use the corresponding token. If a new value is needed, add it to the appropriate variables file first."
- Real token families (`src/styles/variables/*.scss`): `--spacing-50…1200`, `--font-size-100…1500`, `--font-weight-300…700`, `--line-height-100…500`, `--letter-spacing-100…500`, `--radius-100…800` + `--radius-circle`, `--shadow-100…500` + `--shadow-sell` + `--shadow-focus-*`, `--duration-100…500`, `--easing-out|in|spring|linear`, `--z-100…1200`, `--height-nav-top` (56px), `--height-nav-bottom` (60px), `--height-purchase-bar` (80px), `--min-touch-target` (44px), `--surface-page|raised|overlay|sunken|nav`.
- Spec §11.4: "Page `--surface-page`; cards, tiles, lists, sheets `--surface-raised`; modals, menus, dropdowns, inputs, slide panels `--surface-overlay`; inset wells `--surface-sunken`; green bar `--surface-nav`; glass pill `--surface-nav-pill`. `--color-white` only for the toggle knob."
- Spec §11.3: "Never hardcode 56/60/64px — use `--height-nav-top`, `--height-nav-bottom`, `--height-purchase-bar`."
- Spec §11.12: "No hand-written vendor prefixes (stylelint `property-no-vendor-prefix`; autoprefixer handles them); SVG colours via CSS properties (`style={{ stroke }}` or a class), never `var()` in presentation attributes."

**Accessibility (WCAG 2.1 AA)**

- Root `CLAUDE.md`: "**All form inputs** must have: `aria-required` on required fields, `aria-describedby` linking to error messages, `aria-invalid` on error state, correct `autocomplete` attribute" / "**All buttons** must have: `aria-busy` when in loading state, `aria-label` when icon-only" / "**All modals** must have: `aria-labelledby` or `aria-label`, focus trap (Tab cycles within modal), focus restoration on close" / "**All notifications** must have: `role="status"` or `role="alert"` with `aria-live`, decorative icons use `aria-hidden="true"`" / "**All interactive elements** must have: visible focus indicator (`:focus-visible`), minimum 44x44px tap target on mobile" / "**Screen reader text** — use the `.sr-only` global class"
- Spec §11.11: "Icon-only controls have `aria-label`; active nav items `aria-current="page"`; gated actions are `<button aria-haspopup="dialog">`, not links that `preventDefault`; 44px targets; `:focus-visible` never removed; modal dialogs trap Tab, non-modal popovers close on focusout instead; every dialog closes on Escape and restores focus; closed sheets are `inert`; motion wrapped in `prefers-reduced-motion: reduce`; text contrast ≥ 4.5:1 and indicator contrast ≥ 3:1 **measured on the actual surface**"
- Spec §8 landmarks: "exactly one `banner`, one `main` (shell-owned, `#main-content`, `tabIndex={-1}`), one exposed `Primary` navigation per viewport, `Dashboard` navigation at lg, `search` on both search forms, `dialog`s."

**No `<main>` in pages / no `router.back()`**

- Spec §11.2: "The shell owns `banner`, the single `main#main-content`, both `navigation`s, dialogs and the skip target. Pages render a `<div>` root and exactly one `<h1>`; **never render `<main>`** (axe `landmark-no-duplicate-main` runs in the smoke). Never add `'use client'` to a `layout.tsx`. Detail chrome comes from the registry, not from ad-hoc headers"
- Spec §6: "Back targets are explicit registry routes, never `router.back()` (wizards and server-redirected pages may have no history)"; §11.1: "the page must then offer its own explicit exit route (never `router.back()`)". (`edit-wizard/index.tsx:131` is the only `router.back()` in `src` — removed in step 5.)

**Tanstack / Zustand / data**

- Root `CLAUDE.md`: "**Server state (data fetching):** Tanstack Query … All data fetching should use `useQuery`/`useMutation` hooks, not `useEffect` + `useState`. Query hooks live in `features/{domain}/hooks/`." / "**Client state (UI/app state):** Zustand for cross-component client state … Stores live in `features/{domain}/stores/`. Use the `createSelectors` utility from `src/libs/create-selectors.ts` for auto-generated typed selectors (`useStore.use.propertyName()`)."
- Spec §7: "all services go through `@/libs/fetch` (context header + 403 revocation); no `refetchInterval`; `staleTime` 60s default; hydration-sensitive markup behind `useIsMounted()` (extracted to `src/features/shared/hooks/use-is-mounted.ts`); badges render `—` while loading so tests can distinguish states; any new context-dependent hook must include `contextKey` in its key."
- Spec §11.9: "Tanstack hooks with `enabled: !!user?.id`; … every hook that can 403 in shop context takes an `enabled` derived from `useShopPermissions().isPending` + `hasAccess` — write the expression down next to the call. When you change a query key, grep for every `setQueryData`/`getQueryData` that targets it and move them with it (prefix `setQueriesData` when several entries share a shape)."
- Spec §5: "Rule for implementers: every hook call in `useHubSummary` appears in this table with its `enabled` expression; a hook not in the table is not called from the hub."
- Spec §11.10: "Anything reading auth, the context store or storage renders behind `useIsMounted()` with a fixed-size placeholder; choose breakpoint markup with CSS, never with `window.innerWidth` in render; `useMediaQuery` is for event handlers only."

**Auth gating**

- Spec §11.7: "In-app entries call `useAuthModalStore.getState().openLogin({ continueWith })` / `openRegister(undefined, { continueWith })` or `useShellStore.getState().openGate(reason, opener, continueWith)` — **always pass where the user was going** (`{kind:'href', href}` or `{kind:'sell'}`) … never push guests to `/dashboard/*`, never show a toast as the gate, never link to `/auth/login` or `/register`. … any new post-redirect param must be handled (toast + strip) in `AuthQueryListener`, never left in the URL."

**Insets (spec §2 + §11.3)**

```scss
:root {
  --shell-bottom-inset: 0px;
  --shell-bottom-safe: env(safe-area-inset-bottom, 0px);
}
body.hasBottomBar {
  --shell-bottom-inset: calc(
    var(--height-nav-bottom) + var(--spacing-400) + var(--spacing-300) +
      env(safe-area-inset-bottom, 0px)
  );
  --shell-bottom-safe: 0px;
  @include breakpoint(lg) {
    --shell-bottom-inset: 0px;
    --shell-bottom-safe: env(safe-area-inset-bottom, 0px);
  }
}
:root {
  --shell-top-inset: 0px;
}
body.hasTopBar {
  --shell-top-inset: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px));
}
@include breakpoint(lg) {
  body:not(.hasTopBarDesktop) {
    --shell-top-inset: 0px;
  }
  body.hasTopBarDesktop {
    --shell-top-inset: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px));
  }
}
```

- "Content that must clear the pill uses `padding-bottom: var(--shell-bottom-inset)` (0 at lg and on opt-out routes). Fixed/sticky bottom elements use `bottom: var(--shell-bottom-inset); padding-bottom: calc(<own padding> + var(--shell-bottom-safe))` … before merging, run `grep -rl -E 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -ln 'bottom: 0'` and make sure every hit pads. Measured shells read `#shell-bottom-probe.offsetHeight`. Anything offset from the top uses `--shell-top-inset` … the TopBar itself uses its private height."
- "**The TopBar's own height never reads `--shell-top-inset`** … it uses a private `--top-bar-height: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px))`."
- `.content { padding-bottom: var(--shell-bottom-inset) }` is the only in-flow consumer; probe: `#shell-bottom-probe { position: fixed; bottom: 0; left: 0; width: 1px; height: var(--shell-bottom-inset); visibility: hidden; pointer-events: none; }`

**Z-tier table (spec §2; numeric tokens only)**

| Tier                                                                          | Token (value)                      | Consumers after SP1                                                                                                                    |
| ----------------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| page sticky bars (purchase, cart, wizard footer, compose, onboarding footers) | raw ≤ 100, untouched               | lifted by `bottom: var(--shell-bottom-inset)`                                                                                          |
| TopBar (sticky)                                                               | `--z-400` (100)                    | new                                                                                                                                    |
| filter strip                                                                  | `--z-500` (150)                    | reserved for SP2                                                                                                                       |
| BottomTabBar                                                                  | `--z-600` (300)                    | new                                                                                                                                    |
| sheet scrim / panel                                                           | `--z-700` / `--z-800` (400 / 410)  | `BottomSheet`, `NavGateSheet`, `ContextSheet`, `SearchOverlay`, `FilterPanel` mobile overlay, account popover, `DesktopSearchDropdown` |
| modal scrim / panel                                                           | `--z-900` / `--z-1000` (500 / 510) | `Modal`, `SlidePanel`, create/edit wizard `.savingOverlay`                                                                             |
| toast                                                                         | `--z-1100` (600)                   | `Toast`                                                                                                                                |
| tooltip                                                                       | `--z-1200` (700)                   | `Tooltip` (was `--z-600`)                                                                                                              |
| lightboxes                                                                    | raw 9999                           | untouched until SP3                                                                                                                    |

**CI gates** (spec §9): "one PR each to `main`; CI green: lint, stylelint, typecheck, format:check, test:run, build" → `pnpm lint`, `pnpm lint:styles`, `pnpm typecheck`, `pnpm format:check`, `pnpm test:run`, `pnpm build`. "**CI format gate** covers `docs/**/*.md` and every CLAUDE.md; every doc change must be Prettier-clean." Prettier: `singleQuote`, `trailingComma: all`, `printWidth: 100`. "No step depends on a schema change or a new endpoint; each is a single revert."

**Testing** (spec §10): "Vitest + happy-dom, `cleanup()` + `vi.clearAllMocks()` in `beforeEach`, `fireEvent` (no user-event installed), `/// <reference types="@testing-library/jest-dom" />`, tests in `__tests__/index.test.tsx`, mock `@/features/auth/context` with a `vi.hoisted` state object, mock `next/navigation` (`usePathname`, `useRouter`, `useSearchParams`), mock services (not hooks you own) behind a fresh `QueryClient({ retry: false })`, drive the real `useContextStore` with `setState`/`reset()`, mock `@/libs/supabase/realtime.subscribeToTable`, create `#modal-root` before rendering sheets/modals." `vitest.setup.mts` already mocks `next/image` → `<img>` and `next/link` → `<a>` globally.

---

## 2. File map by step

Legend: **C** created · **M** modified · **D** deleted. Every component folder = `index.tsx` + `{name}.module.scss` + `__tests__/index.test.tsx` unless noted "no scss".

### Step 1 — Foundations (no visible layout change)

**C**

- `src/features/shared/hooks/use-is-mounted.ts` + `src/features/shared/hooks/__tests__/use-is-mounted.test.tsx`
- `src/features/shared/hooks/use-media-query.ts` + `src/features/shared/hooks/__tests__/use-media-query.test.tsx`
- `src/features/shared/hooks/__tests__/use-available-height.test.tsx`
- `src/features/shared/constants/dom-ids.ts` **[contract addition]**
- `src/features/notifications/constants.ts`
- `src/features/notifications/hooks/__tests__/use-notifications.test.tsx`, `use-mark-notification-read.test.tsx`, `use-mark-all-notifications-read.test.tsx` (no notification hook tests exist today — create them)
- `src/features/shops/hooks/__tests__/use-shop-permissions.test.tsx`
- `src/features/listings/hooks/__tests__/use-recent-searches.test.tsx`
- `src/components/layout/modal/__tests__/index.test.tsx`
- `src/components/layout/slide-panel/__tests__/index.test.tsx`
- `src/features/cart/components/cart-icon/__tests__/index.test.tsx`
- `src/components/controls/button/__tests__/index.test.tsx` (no Button suite exists today — create it)

**M**

- `src/styles/variables/colors.scss` (`--surface-nav-pill: rgb(237 224 203 / 82%)`)
- `src/styles/variables/z-index.scss` (comment tier table only; values unchanged)
- `src/styles/globals.scss` (`--shell-bottom-inset`, `--shell-bottom-safe`, `--shell-top-inset`, `--shell-pill-clearance`, `body.hasBottomBar/.hasTopBar/.hasTopBarDesktop`) — no global `.skipLink`; `AppShell` owns the skip link as a module class (step 4)
- `src/styles/CLAUDE.md` (breakpoints, `--spacing-*`, z tiers)
- `src/app/(frontend)/layout.tsx` (`export { metadata } from './metadata'`; `export const viewport`)
- `src/components/layout/modal/index.tsx`, `modal.module.scss`
- `src/components/layout/bottom-sheet/index.tsx`, `bottom-sheet.module.scss`, `__tests__/index.test.tsx`
- `src/components/layout/slide-panel/index.tsx` (uses `useMediaQuery`), `slide-panel.module.scss`
- `src/components/layout/page-header/index.tsx`, `page-header.module.scss`, `__tests__/index.test.tsx`
- `src/components/controls/avatar/index.tsx`, `avatar.module.scss`, `__tests__/index.test.tsx`
- `src/components/controls/button/index.tsx` (`ref` prop + event-passing `onClick`)
- `src/components/controls/tooltip/tooltip.module.scss` (`--z-1200`)
- `src/components/indicators/toast/toast.module.scss`
- `src/components/indicators/inline-banner/index.tsx`, `__tests__/index.test.tsx`
- `src/features/dashboard/components/kpi-stat-tile/index.tsx`, `kpi-stat-tile.module.scss`, `__tests__/index.test.tsx`
- `src/features/dashboard/components/quick-action-card/index.tsx`, `quick-action-card.module.scss`, `__tests__/index.test.tsx`
- `src/features/dashboard/components/shop-upgrade-prompt/shop-upgrade-prompt.module.scss`
- `src/features/dashboard/components/sparkline/index.tsx`, `__tests__/index.test.tsx`
- `src/features/cart/components/cart-icon/index.tsx`, `cart-icon.module.scss`
- `src/features/shops/hooks/use-shop-permissions.ts`
- `src/features/orders/hooks/use-seller-orders.ts`, `src/features/orders/hooks/use-orders.ts`
- `src/features/watchlist/hooks/use-watchlist.ts`
- `src/features/follows/hooks/use-following.ts`
- `src/features/listings/hooks/use-listings.ts` (`useSellerListings`)
- `src/features/notifications/hooks/use-notifications.ts`, `use-mark-notification-read.ts`, `use-mark-all-notifications-read.ts`
- `src/features/shared/hooks/use-available-height.ts`
- `src/features/listings/hooks/use-recent-searches.ts`
- `src/features/listings/components/search-overlay/search-overlay.module.scss` (z tokens only)
- `src/features/listings/components/filter-panel/filter-panel.module.scss` (z token)
- `src/features/listings/components/desktop-search-dropdown/desktop-search-dropdown.module.scss` (z token)
- `src/features/listings/components/create-wizard/create-wizard.module.scss` (`.footer` safe padding; `.savingOverlay` → `--z-900`)
- `src/features/listings/components/edit-wizard/edit-wizard.module.scss` (same)
- `src/app/(frontend)/listing/[id]/listing-detail.module.scss` (`.stickyBar`: inset + safe padding)
- `src/app/(frontend)/cart/cart-page.module.scss` (`.stickyBar`: inset + safe padding)
- `src/features/members/components/onboarding/step-display-name/step-display-name.module.scss`, `step-intent/step-intent.module.scss`, `step-seller-type/step-seller-type.module.scss`, `step-fishing-identity/step-fishing-identity.module.scss` (safe padding)
- `src/features/messaging/components/compose-bar/compose-bar.module.scss` (safe padding)

### Step 2 — Extract session/auth

**C**

- `src/features/shell/CLAUDE.md` (stub; rewritten in step 8)
- `src/features/shell/types.ts` **[contract addition]**
- `src/features/shell/constants.ts` **[contract addition]**
- `src/features/shell/config/routes.ts` + `src/features/shell/config/__tests__/routes.test.ts`
- `src/features/shell/stores/auth-modal-store.ts` + `src/features/shell/stores/__tests__/auth-modal-store.test.ts`
- `src/features/shell/stores/shell-store.ts` + `src/features/shell/stores/__tests__/shell-store.test.ts`
- `src/features/shell/utils/sanitize-return-to.ts` + `src/features/shell/utils/__tests__/sanitize-return-to.test.ts` **[contract addition]**
- `src/features/shell/hooks/use-logout.ts` + `src/features/shell/hooks/__tests__/use-logout.test.tsx`
- `src/features/shell/components/session-effects/index.tsx` (no scss) + `__tests__/index.test.tsx`
- `src/features/shell/components/auth-query-listener/index.tsx` (no scss) + `__tests__/index.test.tsx`
- `src/features/shell/components/auth-modals/index.tsx` + `auth-modals.module.scss` + `__tests__/index.test.tsx`

**M**

- `src/app/(frontend)/layout.tsx` (mount `SessionEffects`, `<Suspense fallback={null}><AuthQueryListener/></Suspense>`, `AuthModals`; remove `<div>Loading...</div>` fallback)
- `src/components/navigation/navbar/index.tsx` (drop `useSearchParams`, modals, `useCartMerge`, `useRecentlyViewedMerge`, `useRealtimeUnreadCount`, `useOnlineStatus`, `handleLogout`; login button → `openLogin()`; logout → `useLogout()`; `SearchOverlay` driven by `useShellStore` `searchOverlayOpen/openSearch/closeSearch`)
- `src/features/notifications/components/notification-bell/index.tsx` (remove its `useRealtimeNotifications` call)
- `src/app/(frontend)/dashboard/account/page.tsx` (`useLogout()` / `useLogout('/?account_deleted=true')`)
- `src/proxy.ts` + `src/__tests__/proxy.test.ts`

### Step 3 — Browse landing + dead links + search keyboard

**C**

- `src/features/listings/constants/search.ts` (`SEARCH_OVERLAY_INPUT_ID`)
- `src/features/listings/components/browse-landing/` (folder)
- `src/features/shell/components/search-pill/` (folder) **[contract addition — moved here from step 7 because BrowseLanding renders it]**
- `src/features/listings/components/recent-searches/__tests__/index.test.tsx`
- `src/features/listings/components/search-quick-categories/__tests__/index.test.tsx`
- `src/features/listings/components/search-overlay/__tests__/index.test.tsx`
- `src/app/(frontend)/search/__tests__/page.test.tsx`

**M**

- `src/app/(frontend)/search/page.tsx`
- `src/app/(frontend)/dashboard/orders/orders-page.tsx` (`/listings` → `/search`)
- `src/app/(frontend)/dashboard/watchlist/watchlist-page.tsx` (`/listings` → `/search`)
- `src/app/(frontend)/sell/page.tsx` (`/register` → `/?register=true`, interim)
- `src/app/(frontend)/cart/cart-page.tsx` (`/auth/login` link → `<Button onClick={() => openLogin()}>`)
- `src/features/messaging/components/message-button/index.tsx` (guest branch → `openLogin()`)
- `src/features/follows/components/follow-button/index.tsx` (guest branch → `openLogin()`)
- `src/features/listings/components/recent-searches/index.tsx` (`onClick` + `onMouseDown preventDefault`)
- `src/features/listings/components/search-quick-categories/index.tsx` (same)
- `src/features/listings/components/search-overlay/index.tsx`, `search-overlay.module.scss` (input id/label/combobox, `role="search"`, 44px clear)

### Step 4 — Bottom bar under the old navbar

**C**

- `src/components/navigation/bottom-tab-bar/` (folder)
- `src/components/navigation/tab-bar-item/` (folder)
- `src/components/navigation/sell-fab/` (folder)
- `src/features/shell/hooks/use-shell-config.ts` + `__tests__/use-shell-config.test.tsx`
- `src/features/shell/hooks/use-tab-items.ts` + `__tests__/use-tab-items.test.tsx`
- `src/features/shell/hooks/use-shell-badges.ts` + `__tests__/use-shell-badges.test.tsx`
- `src/features/shell/hooks/use-sell-entry.ts` + `__tests__/use-sell-entry.test.tsx`
- `src/features/shell/hooks/use-keyboard-open.ts` + `__tests__/use-keyboard-open.test.tsx`
- `src/features/shell/components/nav-gate-sheet/` (folder)
- `src/features/shell/components/sell-entry-controller/index.tsx` (no scss) + `__tests__/index.test.tsx`
- `src/features/shell/components/sell-cta/index.tsx` (no scss) + `__tests__/index.test.tsx`
- `src/features/shell/components/app-shell/` (folder)

**M**

- `src/app/(frontend)/layout.tsx` (renders `<AppShell>{children}</AppShell>`; `SessionEffects/AuthQueryListener/AuthModals/OnboardingBanner/Navbar` move inside AppShell)
- `src/components/navigation/navbar/index.tsx` (remove dead "Sell Your Gear" button and its `<SearchOverlay>`; AppShell renders the overlay)
- `src/app/(frontend)/sell/page.tsx` (`<SellCta />` replaces the link)
- `<main>` → `<div>` (class preserved): `src/app/(frontend)/page.tsx`, `src/app/(frontend)/search/search-results.tsx`, `src/app/(frontend)/dashboard/layout.tsx`, `src/app/(frontend)/dashboard/account/page.tsx`, `src/app/(frontend)/onboarding/page.tsx`, `src/features/listings/components/create-wizard/index.tsx`, `src/features/listings/components/edit-wizard/index.tsx`

### Step 5 — Dashboard shell

**C**

- `src/app/(frontend)/dashboard/notifications/page.tsx`
- `src/app/(frontend)/dashboard/notifications/notifications-page.tsx`, `notifications-page.module.scss`
- `src/app/(frontend)/dashboard/notifications/__tests__/notifications-page.test.tsx`
- `src/components/navigation/side-nav/__tests__/index.test.tsx`
- `src/features/listings/components/edit-wizard/__tests__/index.test.tsx`

**M**

- `src/app/(frontend)/dashboard/dashboard.module.scss` (document scroll; lg row; md rail kept)
- `src/components/navigation/side-nav/index.tsx`, `side-nav.module.scss`
- `src/features/listings/components/edit-wizard/index.tsx` (`handleCancel` → `router.push('/dashboard/listings')`)

### Step 6 — Account hub

**C**

- `src/features/dashboard/constants.ts` **[contract addition]**
- `src/features/dashboard/utils/derive-hub-stats.ts` + `src/features/dashboard/utils/__tests__/derive-hub-stats.test.ts`
- `src/features/dashboard/hooks/use-hub-summary.ts` + `src/features/dashboard/hooks/__tests__/use-hub-summary.test.tsx`
- `src/features/dashboard/components/account-hub/`, `hub-header/`, `hub-kpi-grid/`, `hub-quick-actions/`, `hub-sales-card/`, `hub-activity/`, `hub-skeleton/` (folders)
- `src/features/shell/hooks/use-context-switch.ts` + `__tests__/use-context-switch.test.tsx`
- `src/features/shell/components/context-switcher/` (folder)
- `src/features/shell/components/context-sheet/` (folder)

**M**

- `src/app/(frontend)/dashboard/page.tsx` (thin `'use client'` wrapper rendering `<AccountHub />`)
- `src/app/(frontend)/dashboard/dashboard.module.scss` (remove `.page/.header/.title/.contextHint/.ctaGrid/.sellerSection/.sellerHeading/.shopPlaceholder`)
- `src/features/shell/components/app-shell/index.tsx` (mount `<ContextSheet />`)
- `src/app/(frontend)/listing/[id]/listing-detail.tsx` (two "Switch" `Button outline`s → `openContextSheet()`)
- `src/app/(frontend)/dashboard/account/page.tsx` ("You own shops" links call `useContextSwitch().switchToShop(shop.id, shop.shop_name)` before navigating)

### Step 7 — TopBar swap

**C**

- `src/components/navigation/top-bar/` (folder)
- `src/components/navigation/primary-nav/` (folder) **[contract addition — the lg `<nav aria-label="Primary">` row]**
- `src/features/shell/components/site-search/` (folder)
- `src/features/shell/components/account-trigger/` (folder)
- `src/features/shell/components/account-menu/` (folder)
- `src/features/shell/hooks/use-shell-identity.ts` + `__tests__/use-shell-identity.test.tsx`

**M**

- `src/features/shell/components/app-shell/index.tsx`, `app-shell.module.scss` (render `TopBar` instead of `Navbar`)
- `src/components/navigation/onboarding-banner/index.tsx`, `onboarding-banner.module.scss` (sessionStorage via uSES; warning tokens)
- `src/components/navigation/side-nav/index.tsx`, `side-nav.module.scss` (lg-only, sticky under `--shell-top-inset`)
- `src/app/(frontend)/dashboard/dashboard.module.scss` (row layout moves from md to lg if not already)
- `src/app/(frontend)/listing/[id]/listing-detail.module.scss:56`, `src/features/listings/components/filter-panel/filter-panel.module.scss:11`, `src/app/(frontend)/dashboard/account/account.module.scss:240`, `src/app/(frontend)/dashboard/orders/orders-page.module.scss:50`, `src/app/(frontend)/cart/cart-page.module.scss:59` (sticky `top: calc(var(--shell-top-inset) + var(--spacing-400|600))`)
- `src/app/(frontend)/onboarding/onboarding.module.scss` (`min-height: calc(100dvh - var(--shell-top-inset))`)
- `src/features/listings/components/search-overlay/search-overlay.module.scss` (`background: var(--surface-overlay)`)
- `src/features/listings/components/desktop-search-dropdown/desktop-search-dropdown.module.scss` (`background: var(--surface-overlay)`)
- `src/components/controls/index.ts` (remove the `Dropdown, DropdownItem, DropdownTitle, DropdownDivider` line)

**D**

- `src/components/navigation/navbar/` (`index.tsx`, `navbar.module.scss`)
- `src/components/navigation/notification-bar/` (`index.tsx`, `notification-bar.module.scss`)
- `src/features/notifications/components/notification-bell/` (`index.tsx`, `notification-bell.module.scss`)
- `src/features/notifications/components/notification-panel/` (`index.tsx`, `notification-panel.module.scss`)
- `src/components/controls/dropdown/` (`index.tsx`, `dropdown.module.scss`)

### Step 8 — Docs + showcase

**M**

- `src/app/(frontend)/dev/components/page.tsx`, `components.module.scss` (§02 renders real `TopBar` ×3, `BottomTabBar` + `SellFab`, `NavGateSheet` trigger, `AccountTrigger` states, hub tiles with fixtures; static SVG nav mock deleted)
- `src/features/shell/CLAUDE.md` (full rewrite)
- `CLAUDE.md` (Routing / Authentication sections)
- `src/features/context/CLAUDE.md`, `src/features/notifications/CLAUDE.md`, `src/features/dashboard/CLAUDE.md`, `src/features/auth/CLAUDE.md`, `src/features/cart/CLAUDE.md`, `src/features/recently-viewed/CLAUDE.md`, `src/features/shops/CLAUDE.md`
- `.claude/agents/ui-tester/AGENT.md`
- `docs/launch-checklist.md`

---

## 3. TypeScript contract

### 3.1 `src/features/shared/constants/dom-ids.ts` **[contract addition, step 1]**

```ts
export const MAIN_CONTENT_ID = 'main-content';
export const SHELL_BOTTOM_PROBE_ID = 'shell-bottom-probe';
export const MODAL_ROOT_ID = 'modal-root';
```

### 3.2 Shared hooks (step 1)

```ts
// src/features/shared/hooks/use-is-mounted.ts
export function useIsMounted(): boolean;
// useSyncExternalStore(() => () => {}, () => true, () => false) — the Navbar/SideNav idiom, extracted.

// src/features/shared/hooks/use-media-query.ts
export const LG_MEDIA_QUERY = '(min-width: 1024px)';
export function useMediaQuery(query: string): boolean;
// useSyncExternalStore over window.matchMedia(query) 'change'; server snapshot false.
// Extracted from slide-panel's local helper; slide-panel imports it. Event handlers / logic only — never to choose markup.

// src/features/shared/hooks/use-available-height.ts  (signature unchanged)
export function useAvailableHeight<T extends HTMLElement = HTMLDivElement>(): {
  ref: React.RefObject<T | null>;
  height: string; // '100dvh' initially, then `${window.innerHeight - top - probe}px`
};
// probe = document.getElementById(SHELL_BOTTOM_PROBE_ID)?.offsetHeight ?? 0
// re-measures on window 'resize' and on a MutationObserver({ attributes: true, attributeFilter: ['class'] }) on document.body
```

### 3.3 `src/features/listings/hooks/use-recent-searches.ts` (rewritten, step 1)

```ts
export const RECENT_SEARCHES_STORAGE_KEY = 'nessi-recent-searches'; // unchanged key
export const RECENT_SEARCHES_EVENT = 'nessi:recent-searches'; // window CustomEvent fired after every write
export const MAX_RECENT_SEARCHES = 5;
export function useRecentSearches(): {
  recentSearches: string[]; // referentially stable between writes (module-level { raw, parsed } cache)
  addRecentSearch: (term: string) => void;
  removeRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;
};
// useSyncExternalStore; subscribe = window 'storage' + RECENT_SEARCHES_EVENT; server snapshot = frozen empty array constant.
```

### 3.4 `src/features/notifications/constants.ts` (step 1)

```ts
export const NOTIFICATIONS_PAGE_SIZE = 20;
export const NOTIFICATIONS_MAX = 100; // api/notifications/route.ts cap
export const NOTIFICATIONS_LIST_KEY_PREFIX = ['notifications', 'list'] as const; // [contract addition]
export function notificationsListKey(limit: number): readonly ['notifications', 'list', number]; // [contract addition] clamps limit to NOTIFICATIONS_MAX
export const NOTIFICATIONS_UNREAD_KEY = ['notifications', 'unread-count'] as const; // [contract addition]
```

### 3.5 Changed data hooks (step 1) — keys and `enabled`

```ts
// src/features/shops/hooks/use-shop-permissions.ts
export function useShopPermissions(shopId: string): {
  permissions: ShopPermissions; // import type { ShopPermissions } from '@/features/shops/types/permissions'
  role: string | null;
  isLoading: boolean; // unchanged (TanStack isLoading)
  isPending: boolean; // NEW: !!shopId && data === undefined && !isError
};

// src/features/orders/hooks/use-seller-orders.ts   key ['orders','seller',status]  → OrderWithListing[]
export function useSellerOrders(
  status?: string,
  enabled?: boolean /* = true */,
): UseQueryResult<OrderWithListing[]>;
// src/features/orders/hooks/use-orders.ts          key ['orders']                  → OrderWithListing[]
export function useOrders(enabled?: boolean /* = true */): UseQueryResult<OrderWithListing[]>;
// src/features/watchlist/hooks/use-watchlist.ts    key ['watchlist']               → WatchedListing[]
export function useWatchlist(enabled?: boolean /* = true */): UseQueryResult<WatchedListing[]>;
// src/features/follows/hooks/use-following.ts      key ['follows','following',targetType] → FollowingItem[]
export function useFollowing(
  targetType?: FollowTargetType,
  enabled?: boolean /* = true */,
): UseQueryResult<FollowingItem[]>;
// src/features/listings/hooks/use-listings.ts      key ['listings','seller',contextKey,status] → ListingWithPhotos[]
export function useSellerListings(
  status?: string,
  enabled?: boolean /* = true */,
): UseQueryResult<ListingWithPhotos[]>;
// src/features/notifications/hooks/use-notifications.ts
export function useNotifications(
  limit?: number /* = NOTIFICATIONS_PAGE_SIZE */,
  enabled?: boolean /* = true */,
): UseQueryResult<NotificationsResponse>;
// key: notificationsListKey(limit) → ['notifications','list', min(limit, NOTIFICATIONS_MAX)]; queryFn getNotifications(clampedLimit)
// options: placeholderData: keepPreviousData (imported from '@tanstack/react-query'; added in step 5 alongside the
// /dashboard/notifications page — signature, key and queryFn stay exactly as step 1 wrote them). Because the limit is
// part of the key, the page's growing limit (20 → 40 → … → 100) would otherwise blank the list on every "Load more";
// keepPreviousData keeps the current list visible while the next page loads. The hub's fixed-limit call
// useNotifications(NOTIFICATIONS_PAGE_SIZE, enabled) never changes key, so it is unaffected.

// Unchanged signatures, listed because the shell/hub call them:
// useUnreadCount(enabled = true)                → ['messages','unread-count'] → { count: number }   (messaging/hooks/use-unread-count.ts)
// useUnreadNotificationCount(enabled = true)    → ['notifications','unread-count'] → { count: number }
// useMember(userId: string, enabled = true)     → ['members', userId] → Member | null
// useShop(id: string, enabled = true)           → ['shops', id] → Shop | null
// useShopsByMember(memberId: string, enabled = true) → ['shops','member',memberId] → Shop[]
// useShopMembers(shopId: string, enabled = true) → ['shops', shopId, 'members'] → ShopMember[]
// useShopInvites(shopId: string | undefined)    → ['shops', shopId, 'invites'] → ShopInviteWithInviter[]  (enabled = !!shopId)
// useOwnershipTransfer(shopId: string | undefined) → ['shops', shopId, 'ownership-transfer'] → OwnershipTransfer | null (enabled = !!shopId)
// useSellerBalance(enabled = true)              → ['stripe','balance'] → SellerBalance { available: number; pending: number }
// useCartBadgeCount(): number                   (cart/hooks/use-cart.ts, guest-safe)
// useRealtimeUnreadCount(userId: string | null, enabled = true), useRealtimeNotifications(userId: string | null, enabled = true), useOnlineStatus(enabled = true), useCartMerge(), useRecentlyViewedMerge()

// Mark-read hooks (step 1): snapshot with getQueriesData<NotificationsResponse>({ queryKey: NOTIFICATIONS_LIST_KEY_PREFIX }),
// write with setQueriesData<NotificationsResponse>({ queryKey: NOTIFICATIONS_LIST_KEY_PREFIX }, updater), roll back each [key, data] pair,
// cancelQueries/invalidateQueries stay on ['notifications'] prefix; unread-count key untouched.
```

Type import paths: `Member` → `@/features/members/types/member`; `Shop`, `ShopMember`, `OwnershipTransfer` → `@/features/shops/types/shop`; `ShopPermissions`, `ShopPermissionFeature` → `@/features/shops/types/permissions`; `ShopInviteWithInviter` → `@/features/shops/types/invite`; `OrderWithListing`, `OrderStatus` → `@/features/orders/types/order`; `SellerBalance` → `@/features/orders/types/payout`; `Listing`, `ListingWithPhotos`, `ListingCategory` → `@/features/listings/types/listing`; `WatchedListing` → `@/features/watchlist/types/watcher`; `FollowingItem`, `FollowTargetType` → `@/features/follows/types/follow`; `Notification`, `NotificationsResponse` → `@/features/notifications/types/notification`; `ActiveContext` → `@/features/context/stores/context-store`; `hasAccess` → `@/features/shops/utils/check-permission`; `formatMemberName` → `@/features/members/utils/format-name`; `LISTING_CATEGORIES` → `@/features/listings/constants/category`; `useToast` → `@/components/indicators/toast/context` (`showToast({ message, description, type: 'success' | 'error', subtitle?, duration? })` — `description` is required).

### 3.6 Changed primitives (step 1)

```ts
// src/components/controls/avatar/index.tsx
interface AvatarProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  name: string;
  imageUrl?: string;
  isShop?: boolean;
  colorSeed?: string;
  isOnline?: boolean;
  hasDot?: boolean; // NEW: 10px --color-accent-500 dot, border 2px solid var(--surface-page), top:-2px right:-2px (-3px with isShop); <span aria-hidden="true" className={styles.dot} />
  dotLabel?: string; // NEW: when !decorative && hasDot, aria-label = `${name}, ${dotLabel}`; ignored when decorative
  decorative?: boolean; // NEW: drops role="img"/aria-label, sets aria-hidden="true"; the <Image alt> becomes ''
}
// .onlineDot border → var(--surface-overlay)

// src/components/layout/bottom-sheet/index.tsx
interface BottomSheetProps {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  cta?: { label: string; onClick: () => void };
  children: React.ReactNode;
  className?: string;
  initialFocusRef?: React.RefObject<HTMLElement | null>; // NEW: focused on open instead of the container
}
// role="dialog" panel gets inert={!isOpen}; closed panel visibility:hidden (transition: transform var(--duration-300), visibility 0s var(--duration-300));
// header gains <button type="button" aria-label="Close" className={styles.closeButton}> (44×44, HiOutlineX); children stay mounted;
// background var(--surface-raised); scrim --z-700, panel --z-800; footer padding-bottom: calc(var(--spacing-400) + var(--shell-bottom-safe))

// src/components/layout/modal/index.tsx
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  returnFocusTo?: HTMLElement | null; // NEW: on close focus returnFocusTo ?? triggerRef.current
}
// body overflow reset to '' on close/unmount; overlay --z-900, content --z-1000; background var(--surface-overlay);
// max-width: min(384px, calc(100vw - var(--spacing-600))); max-height: calc(100dvh - 2 * var(--spacing-400)); overflow-y:auto; padding-bottom adds var(--shell-bottom-safe)

// src/components/layout/page-header/index.tsx
interface PageHeaderProps {
  title?: string;
  onBack?: () => void; // now optional
  backHref?: string; // NEW: renders <Link href> instead of <button>; exactly one of onBack/backHref should be given
  backLabel?: string; // NEW: aria-label of the back control, default 'Go back'
  titleAs?: 'h1' | 'p'; // NEW, default 'h1'
  as?: 'header' | 'div'; // NEW, default 'header'
  actions?: React.ReactNode;
  className?: string;
}

// src/components/indicators/inline-banner/index.tsx
interface InlineBannerProps {
  variant: 'warning' | 'error' | 'info' | 'success';
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  className?: string;
  announce?: 'assertive' | 'polite' | 'none'; // NEW; default: error|warning → 'assertive' (role="alert"), info|success → 'polite' (role="status"); 'none' → no role, no aria-live
}

// src/features/dashboard/components/kpi-stat-tile/index.tsx
export interface KpiTrend {
  direction: 'up' | 'down' | 'flat';
  value: string;
  period: string;
}
interface KpiStatTileProps {
  label: string;
  value: string;
  trend?: KpiTrend; // now optional → no trend row
  isLoading?: boolean; // NEW: aria-busy="true", value renders '—', skeleton class
  className?: string;
}
// SCSS: .label/.trendPeriod --color-neutral-700; .trendFlat --color-neutral-700; .trendDown --color-warning-700; .trendUp stays --color-success-500

// src/features/dashboard/components/quick-action-card/index.tsx
interface QuickActionCardProps {
  icon: React.ReactNode;
  label: string;
  href: string;
  badge?: number;
  subtitle?: string;
  className?: string;
  badgeLabel?: string; // NEW: sr-only <span id> referenced by aria-describedby on the <Link>; visible badge aria-hidden
  badgeLoading?: boolean; // NEW: reserves the badge slot with <span className={styles.badge} aria-hidden="true">—</span>
  // and sets aria-busy="true" on the card <Link>; no badge number and no sr-only badge text while true
  // (aria-describedby then carries the subtitle only). False/omitted → current numeric-badge behaviour.
}
// SCSS: .subtitle --color-neutral-700; .badge color --color-neutral-900 on --color-accent-500;
// .card[aria-busy='true'] .badge → background --surface-sunken, color --color-neutral-700 (reserved slot, not a count)

// src/features/dashboard/components/sparkline/index.tsx
interface SparklineProps {
  data: number[];
  color?: string; // default 'var(--color-primary-400)'; applied via style={{ stroke: color }} / style={{ fill: color }}
  width?: number;
  height?: number;
  className?: string;
}
// svg keeps aria-hidden="true", loses role="img"

// src/components/controls/button/index.tsx (re-exported as `Button` from '@/components/controls')
type ButtonProps = {
  children: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void; // WIDENED from () => void; every existing caller still compiles
  ref?: React.Ref<HTMLButtonElement>; // NEW: React 19 ref-as-prop (no forwardRef) applied to the native <button>
  type?: 'button' | 'submit';
  style?: 'primary' | 'secondary' | 'dark' | 'light' | 'danger';
  fullWidth?: boolean;
  round?: boolean;
  outline?: boolean;
  marginBottom?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  loader?: React.ReactNode;
  ariaLabel?: string;
};
// Consumers: NavGateSheet passes ref={firstButtonRef} so BottomSheet's initialFocusRef lands on the first action (step 4);
// SellCta reads event.currentTarget for the auth modal's returnFocusTo (step 4). No visual or runtime change otherwise.

// src/features/cart/components/cart-icon/index.tsx
interface CartIconProps {
  tone?: 'dark' | 'light' /* default 'dark' */;
  className?: string;
}
// 'light' → styles.light: icon --color-white @ .85 opacity, focus ring 2px solid var(--surface-page)

// src/components/layout/slide-panel/index.tsx — props unchanged; uses useMediaQuery(LG_MEDIA_QUERY); --z-900/--z-1000; --surface-overlay
```

### 3.7 `src/features/shell/types.ts` **[contract addition, step 2]**

```ts
export type TabId = 'home' | 'browse' | 'inbox' | 'saved';
export type NavGateReason =
  | 'inbox-guest'
  | 'saved-guest'
  | 'sell-guest'
  | 'inbox-no-permission'
  | 'sell-no-permission';
export type GuestGateReason = Extract<NavGateReason, 'inbox-guest' | 'saved-guest' | 'sell-guest'>;
export type Continuation = { kind: 'href'; href: string } | { kind: 'sell' };
export interface GateState {
  reason: NavGateReason;
  returnFocusTo: HTMLElement | null;
  continueWith: Continuation | null;
}
export type TopBarVariant = 'brand' | 'detail' | 'minimal' | 'none';
export type TopBarDesktopVariant = 'brand' | 'minimal' | 'none';
```

`routes.ts` re-exports `TabId`; both stores re-export `NavGateReason`, `Continuation`, `GateState` so `import type { Continuation } from '@/features/shell/stores/auth-modal-store'` also compiles.

### 3.8 `src/features/shell/constants.ts` **[contract addition, step 2]**

```ts
export const BODY_CLASS_BOTTOM_BAR = 'hasBottomBar';
export const BODY_CLASS_TOP_BAR = 'hasTopBar';
export const BODY_CLASS_TOP_BAR_DESKTOP = 'hasTopBarDesktop';
export const ACCOUNT_TRIGGER_ID = 'shell-account-trigger';
export const ACCOUNT_MENU_ID = 'shell-account-menu';
export const KEYBOARD_CLOSE_DEBOUNCE_MS = 150;
export const KEYBOARD_VIEWPORT_RATIO = 0.75; // visualViewport.height < innerHeight * ratio ⇒ keyboard open
```

### 3.9 `src/features/shell/config/routes.ts` (step 2 — complete, including `DASHBOARD_TITLES`)

```ts
import type { IconType } from 'react-icons';
import type {
  TabId,
  GuestGateReason,
  TopBarVariant,
  TopBarDesktopVariant,
} from '@/features/shell/types';
export type { TabId };

export interface TabDef {
  id: TabId;
  label: 'Home' | 'Browse' | 'Inbox' | 'Saved';
  href: '/' | '/search' | '/dashboard/messages' | '/dashboard/watchlist';
  icon: IconType; // HiOutlineHome | HiOutlineSearch | HiOutlineChatAlt2 | HiOutlineHeart
  activeIcon: IconType; // HiHome | HiSearch | HiChatAlt2 | HiHeart
  isActive: (pathname: string) => boolean;
  auth: 'public' | 'member';
  gateReason?: Extract<GuestGateReason, 'inbox-guest' | 'saved-guest'>;
}
export const TABS: readonly TabDef[]; // order: home, browse, inbox, saved
// isActive: home  → pathname === '/'
//           browse→ pathname.startsWith('/search') || pathname.startsWith('/category/')
//           inbox → pathname.startsWith('/dashboard/messages')
//           saved → pathname.startsWith('/dashboard/watchlist') || pathname.startsWith('/dashboard/following')

export type RouteMatch =
  | { exact: string }
  | { prefix: string }
  | { test: (pathname: string) => boolean };

export interface ShellConfig {
  activeTab: TabId | null;
  bottomBar: boolean; // pill below lg; never rendered at lg
  topBar: TopBarVariant; // below lg
  topBarDesktop: TopBarDesktopVariant; // lg and up
  detailTitle?: string;
  backHref?: string;
  backLabel?: string;
}
export interface ShellRoute {
  match: RouteMatch;
  specificity: number; // exact rows 100, test rows 90, '/shop/transfer/' 30, other prefixes 20, '/dashboard/' 10
  config: Partial<ShellConfig>; // merged over DEFAULT_SHELL_CONFIG
  note?: string; // required on every row that hides the pill or a top bar (DS deviation)
}
export const DEFAULT_SHELL_CONFIG: ShellConfig; // { activeTab: null, bottomBar: true, topBar: 'brand', topBarDesktop: 'brand' }
export const SHELL_ROUTES: readonly ShellRoute[];
export const DASHBOARD_TITLES: Record<string, string>;
export function getDashboardTitle(pathname: string): string; // longest matching key of DASHBOARD_TITLES; fallback 'Account'
export function getShellConfig(pathname: string): ShellConfig;
// 1. normalise: strip trailing '/' (except '/'); 2. rows whose match hits; 3. highest specificity (tie → first in array);
// 4. { ...DEFAULT_SHELL_CONFIG, ...row.config }; 5. if topBar === 'detail': detailTitle ??= getDashboardTitle(p); backHref ??= '/dashboard'; backLabel ??= 'Back to account'.
```

`DASHBOARD_TITLES` (exact strings):

```ts
{
  '/dashboard': 'Account',
  '/dashboard/messages': 'Inbox',
  '/dashboard/watchlist': 'Saved',
  '/dashboard/following': 'Following',
  '/dashboard/notifications': 'Notifications',
  '/dashboard/account': 'Account settings',
  '/dashboard/account/blocked-members': 'Blocked members',
  '/dashboard/orders': 'Orders',
  '/dashboard/sales': 'Sales',
  '/dashboard/listings': 'Listings',
  '/dashboard/payouts': 'Payouts',
  '/dashboard/shop/create': 'Create a shop',
  '/dashboard/shop/settings': 'Shop settings',
  '/dashboard/shop/roles': 'Roles & permissions',
}
```

`SHELL_ROUTES` rows (match → config):

| match                                         | spec. | activeTab | bottomBar | topBar   | topBarDesktop | detail                                                               |
| --------------------------------------------- | ----- | --------- | --------- | -------- | ------------- | -------------------------------------------------------------------- |
| `exact '/'`                                   | 100   | home      | true      | brand    | brand         |                                                                      |
| `prefix '/search'`                            | 20    | browse    | true      | brand    | brand         |                                                                      |
| `prefix '/category/'`                         | 20    | browse    | true      | brand    | brand         |                                                                      |
| `exact '/sell'`                               | 100   | null      | true      | brand    | brand         |                                                                      |
| `prefix '/member/'`                           | 20    | null      | true      | brand    | brand         |                                                                      |
| `prefix '/shop/transfer/'`                    | 30    | null      | **false** | minimal  | minimal       | note                                                                 |
| `prefix '/shop/'`                             | 20    | null      | true      | brand    | brand         |                                                                      |
| `prefix '/listing/'`                          | 20    | null      | true      | brand    | brand         |                                                                      |
| `exact '/cart'`                               | 100   | null      | true      | brand    | brand         |                                                                      |
| `exact '/dashboard'`                          | 100   | null      | true      | detail   | brand         | 'Account' → '/' , 'Back to home'                                     |
| `exact '/dashboard/messages'`                 | 100   | inbox     | true      | detail   | brand         | 'Inbox' → '/dashboard'                                               |
| `test /^\/dashboard\/messages\/[^/]+$/`       | 90    | inbox     | **false** | **none** | brand         | note                                                                 |
| `exact '/dashboard/watchlist'`                | 100   | saved     | true      | detail   | brand         | 'Saved'                                                              |
| `exact '/dashboard/following'`                | 100   | saved     | true      | detail   | brand         | 'Following'                                                          |
| `exact '/dashboard/notifications'`            | 100   | null      | true      | detail   | brand         | 'Notifications'                                                      |
| `exact '/dashboard/account'`                  | 100   | null      | true      | detail   | brand         | 'Account settings'                                                   |
| `exact '/dashboard/account/blocked-members'`  | 100   | null      | true      | detail   | brand         | 'Blocked members' → '/dashboard/account', 'Back to account settings' |
| `exact '/dashboard/listings/new'`             | 100   | null      | **false** | **none** | **none**      | note                                                                 |
| `test /^\/dashboard\/listings\/[^/]+\/edit$/` | 90    | null      | **false** | **none** | **none**      | note                                                                 |
| `prefix '/dashboard/'`                        | 10    | null      | true      | detail   | brand         | title from `getDashboardTitle`                                       |
| `exact '/onboarding'`                         | 100   | null      | **false** | minimal  | minimal       | note                                                                 |
| `prefix '/auth/'`                             | 20    | null      | **false** | minimal  | minimal       | note                                                                 |
| `prefix '/invite/'`                           | 20    | null      | **false** | minimal  | minimal       | note                                                                 |

### 3.10 `src/features/shell/utils/sanitize-return-to.ts` **[contract addition, step 2]**

```ts
/** Same-origin path check used by AuthQueryListener. Input is the already-decoded searchParams value. */
export function sanitizeReturnTo(raw: string | null | undefined): string | null;
// returns raw when: typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('\\') && !/^[a-z][a-z0-9+.-]*:/i.test(raw) && !raw.includes('://')
// otherwise null. '/dashboard/orders?x=1' ✔ · '//evil.com' ✘ · 'https://evil.com' ✘ · '/\\evil.com' ✘ · '' ✘
```

### 3.11 `src/features/shell/stores/auth-modal-store.ts` (step 2)

```ts
import type { Continuation } from '@/features/shell/types';
export type { Continuation };
export type AuthModalKind = 'login' | 'register';
export interface AuthModalOpenOptions {
  returnFocusTo?: HTMLElement | null;
  continueWith?: Continuation | null;
}
export interface AuthModalState {
  modal: AuthModalKind | null;
  inviteToken: string | null;
  returnFocusTo: HTMLElement | null;
  continueWith: Continuation | null;
  openLogin: (opts?: AuthModalOpenOptions) => void; // modal 'login'; inviteToken null; returnFocusTo/continueWith = opts ?? null (latest gate wins)
  openRegister: (inviteToken?: string | null, opts?: AuthModalOpenOptions) => void; // modal 'register'
  switchToLogin: () => void; // [contract addition] modal 'login', inviteToken null, KEEPS returnFocusTo + continueWith
  switchToRegister: () => void; // [contract addition] modal 'register', KEEPS returnFocusTo + continueWith
  close: () => void; // modal null, inviteToken null, returnFocusTo null, continueWith null
  takeContinuation: () => Continuation | null; // returns current continueWith and sets it to null (exactly once)
  reset: () => void; // same as close()
}
const useAuthModalStore: UseBoundStore<StoreApi<AuthModalState>> & {
  use: { [K in keyof AuthModalState]: () => AuthModalState[K] };
};
export default useAuthModalStore; // create<AuthModalState>()(…) wrapped in createSelectors; NOT persisted
```

### 3.12 `src/features/shell/stores/shell-store.ts` (step 2)

```ts
import type { NavGateReason, Continuation, GateState } from '@/features/shell/types';
export type { NavGateReason, Continuation, GateState };
export interface ShellState {
  searchOverlayOpen: boolean;
  accountMenuOpen: boolean;
  contextSheetOpen: boolean;
  sellerOnboardingOpen: boolean;   // [contract addition] the one hoisted SellerOnboardingModal
  gate: GateState | null;
  pendingSell: boolean;
  keyboardOpen: boolean;           // mirror only; source of truth is useKeyboardOpen()
  signingOut: boolean;
  openSearch: () => void; closeSearch: () => void;
  openAccountMenu: () => void; closeAccountMenu: () => void; toggleAccountMenu: () => void;
  openContextSheet: () => void; closeContextSheet: () => void;
  openSellerOnboarding: () => void; closeSellerOnboarding: () => void;   // [contract addition]
  openGate: (reason: NavGateReason, opener?: HTMLElement | null, continueWith?: Continuation | null) => void;
  // openGate: if reason is a guest reason AND typeof window !== 'undefined' AND window.matchMedia(LG_MEDIA_QUERY).matches
  //           → useAuthModalStore.getState().openLogin({ returnFocusTo: opener ?? null, continueWith: continueWith ?? null }) and gate stays null;
  //           else gate = { reason, returnFocusTo: opener ?? null, continueWith: continueWith ?? null }
  closeGate: () => void;
  setPendingSell: (value: boolean) => void;
  setKeyboardOpen: (value: boolean) => void;
  setSigningOut: (value: boolean) => void;
  reset: () => void;               // all booleans false, gate null (does not touch auth-modal-store)
}
export const selectAnyShellOverlayOpen: (s: ShellState) => boolean;
// = s.searchOverlayOpen || s.contextSheetOpen || s.accountMenuOpen || s.sellerOnboardingOpen || s.gate !== null
const useShellStore: /* createSelectors-wrapped store */;
export default useShellStore; // NOT persisted
```

### 3.13 Shell hooks

```ts
// src/features/shell/hooks/use-shell-config.ts (step 4)
export function useShellConfig(): ShellConfig; // getShellConfig(usePathname() ?? '/')

// src/features/shell/hooks/use-logout.ts (step 2)
export function useLogout(redirectTo?: string /* = '/' */): () => Promise<void>;
// order: useShellStore.getState().setSigningOut(true) → useContextStore.getState().reset() → await logout() (features/auth/services/auth) → window.location.href = redirectTo
// on logout() throw: setSigningOut(false), swallow (Navbar precedent)

// src/features/shell/hooks/use-keyboard-open.ts (step 4)
export function useKeyboardOpen(): boolean;
// useSyncExternalStore; true on document focusin of a text-like field (input not in [checkbox,radio,range,button,submit,reset,file,color], textarea, [contenteditable]) that is not inside [data-shell-bottom-bar];
// false KEYBOARD_CLOSE_DEBOUNCE_MS after focusout; visualViewport 'resize' fallback: height < innerHeight * KEYBOARD_VIEWPORT_RATIO ⇒ true. Server snapshot false.

// src/features/shell/hooks/use-shell-badges.ts (step 4)
export interface ShellBadges {
  inboxDot: boolean;
  inboxCount: number;
  accountDot: boolean;
  accountCount: number; /* [contract addition] */
}
export function useShellBadges(): ShellBadges;
// useUnreadCount(enabled = mounted && isAuthenticated && (isMemberCtx || (!permissions.isPending && hasAccess(permissions,'messaging'))))
// useUnreadNotificationCount(enabled = mounted && isAuthenticated); counts default 0; dots = count > 0

// src/features/shell/hooks/use-tab-items.ts (step 4)
export function useTabItems(): TabItem[]; // TabItem from '@/components/navigation/tab-bar-item'
// per TABS: isActive = tab.isActive(pathname); loading (!mounted || authLoading) → plain link, no gate, no busy;
// guest + auth 'member' → gate = (e) => useShellStore.getState().openGate(tab.gateReason!, e.currentTarget, { kind: 'href', href: tab.href });
// shop ctx + inbox: permissions.isPending → busy: true; hasAccess(permissions,'messaging') → link; else gate('inbox-no-permission', e.currentTarget, null);
// inbox dot = badges.inboxDot, dotLabel = `${badges.inboxCount} unread`

// src/features/shell/hooks/use-sell-entry.ts (step 4)
export interface SellEntry {
  onSell: (opener?: HTMLElement | null) => void;
  busy: boolean;
}
export function useSellEntry(): SellEntry;
// busy = !mounted || authLoading || (isAuthenticated && memberLoading) || (isShopCtx && permissions.isPending)
// onSell: busy → no-op; guest → openGate('sell-guest', opener, { kind: 'sell' });
//   shop ctx → hasAccess(permissions,'listings') ? router.push('/dashboard/listings/new') : openGate('sell-no-permission', opener, null);
//   member.is_seller === false → useShellStore.getState().openSellerOnboarding(); member seller → router.push('/dashboard/listings/new')

// src/features/shell/hooks/use-context-switch.ts (step 6)
export function useContextSwitch(): {
  activeContext: ActiveContext;
  switchToShop: (shopId: string, shopName?: string | null) => void; // no-op if already that shop; toast { type:'success', message:`Now acting as ${shopName}`, description:'Your context has been switched.' }
  switchToMember: () => void; // no-op if already member; toast `Now acting as ${formatMemberName(member.first_name, member.last_name)}`
};
// never navigates; query invalidation is SessionEffects' subscription, not here

// src/features/shell/hooks/use-shell-identity.ts (step 7)
export interface ShellIdentity {
  displayName: string; // shop_name in shop ctx, else formatMemberName(member.first_name, member.last_name); '' while !isReady
  avatarUrl: string | null; // shop.avatar_url | member.avatar_url
  isShop: boolean;
  colorSeed: string; // shop.id | user.id | ''
  isReady: boolean; // mounted && !authLoading && (guest || member resolved) && (!isShopCtx || shop resolved)
  memberName: string | null; // [contract addition] always the member's name (popover "Logged in as …")
  shopName: string | null; // [contract addition] active shop name or null
}
export function useShellIdentity(): ShellIdentity;
```

### 3.14 Presentational navigation components — `src/components/navigation/*` (no data hooks, no `@/features/*` imports except `react-icons`/`next/link`)

```ts
// tab-bar-item/index.tsx (step 4)
import type { IconType } from 'react-icons';
export interface TabItem {
  // do NOT confuse with `TabItem` exported by '@/components/controls' (Tabs control)
  id: string; // TabId value
  label: string;
  href: string;
  icon: IconType;
  activeIcon: IconType;
  isActive: boolean;
  busy?: boolean;
  dot?: boolean;
  dotLabel?: string;
  gate?: (event: React.MouseEvent<HTMLButtonElement>) => void;
}
export interface TabBarItemProps {
  item: TabItem;
  variant?: 'bar' | 'row'; /* default 'bar'; 'row' = lg text row [contract addition] */
}
export default function TabBarItem(props: TabBarItemProps): JSX.Element;
// gate undefined → <Link href aria-current={isActive ? 'page' : undefined} aria-busy={busy || undefined} aria-label={label + (dot ? `, ${dotLabel}` : '')}>
// gate defined  → <button type="button" aria-haspopup="dialog" onClick={gate} …same aria-label>
// visible 9px label aria-hidden; dot <span aria-hidden className={styles.dot}/>; icon = isActive ? activeIcon : icon, 22px

// bottom-tab-bar/index.tsx (step 4)
export interface BottomTabBarProps {
  items: TabItem[];
  sell: React.ReactNode;
  hidden?: boolean;
  inert?: boolean;
  className?: string;
}
export default function BottomTabBar(props: BottomTabBarProps): JSX.Element;
// <nav aria-label="Primary" data-shell-bottom-bar hidden={hidden} inert={inert}><ul> items[0..1], <li className={styles.sellSlot}>{sell}</li>, items[2..] </ul></nav>
// module: &[hidden] { display: none } ; display:none at breakpoint(lg)

// sell-fab/index.tsx (step 4)
export interface SellFabProps {
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  busy?: boolean;
  variant?: 'fab' | 'pill' /* default 'fab' */;
  className?: string;
}
export default function SellFab(props: SellFabProps): JSX.Element;
// fab: <button type="button" aria-label="Sell your gear" aria-busy={busy || undefined}> HiPlus 24px; pill: visible label "Sell"

// primary-nav/index.tsx (step 7) [contract addition]
export interface PrimaryNavProps {
  items: TabItem[];
  sell: React.ReactNode;
  className?: string;
}
export default function PrimaryNav(props: PrimaryNavProps): JSX.Element;
// <nav aria-label="Primary"><ul> TabBarItem variant="row" ×4 + sell </ul></nav>; display:none below lg (so exactly one Primary nav is exposed per viewport)

// top-bar/index.tsx (step 7)
export interface TopBarDetail {
  title: string;
  backHref: string;
  backLabel: string;
}
export interface TopBarProps {
  variant: 'brand' | 'detail' | 'minimal' | 'none'; // below lg ('none' hides the header below lg via CSS)
  desktopVariant?: 'brand' | 'minimal' | 'none'; // lg+; default 'brand' [contract addition — needed because registry rows differ per breakpoint]
  brand: React.ReactNode; // <Link href="/" aria-label="Nessi — Home"><LogoFull aria-hidden="true"/></Link>, supplied by AppShell
  search?: React.ReactNode; // SearchPill (below md) + SiteSearch (md+) — CSS-toggled by the slot
  primaryNav?: React.ReactNode; // <PrimaryNav …/> (lg+)
  actions?: React.ReactNode; // <CartIcon tone="light"/> + <AccountTrigger/>
  detail?: TopBarDetail; // required when variant === 'detail'
  className?: string;
}
export default function TopBar(props: TopBarProps): JSX.Element;
// <header role="banner" className={styles.header}> ; detail row = <PageHeader as="div" titleAs="p" backHref backLabel title className={styles.detail}/> ; never a nested <header>
// AppShell renders TopBar only when !(variant === 'none' && desktopVariant === 'none')
```

### 3.15 Shell components — `src/features/shell/components/*`

```ts
// app-shell/index.tsx (step 4; 'use client')
export interface AppShellProps {
  children: React.ReactNode;
}
export default function AppShell({ children }: AppShellProps): JSX.Element;
// order: skip link (<a href={`#${MAIN_CONTENT_ID}`} className={styles.skipLink}>Skip to content</a>) · header (Navbar until step 7, then <TopBar variant={config.topBar} desktopVariant={config.topBarDesktop} …/>)
//        · <OnboardingBanner/> · <SessionEffects/> · <Suspense fallback={null}><AuthQueryListener/></Suspense>
//        · <main id={MAIN_CONTENT_ID} tabIndex={-1} className={styles.content}>{children}</main>
//        · <BottomTabBar items={useTabItems()} sell={<SellFab onClick={(e) => onSell(e.currentTarget)} busy={busy}/>} hidden={keyboardOpen || !config.bottomBar} inert={anyOverlayOpen}/>
//        · <div id={SHELL_BOTTOM_PROBE_ID} aria-hidden="true" className={styles.probe}/> · <AuthModals/> · <SellEntryController/> · <ContextSheet/> (step 6) · <SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch}/>
// effect: document.body.classList.toggle(BODY_CLASS_BOTTOM_BAR, config.bottomBar); toggle(BODY_CLASS_TOP_BAR, config.topBar !== 'none'); toggle(BODY_CLASS_TOP_BAR_DESKTOP, config.topBarDesktop !== 'none')
// effect: useShellStore.getState().setKeyboardOpen(keyboardOpen)

// session-effects/index.tsx (step 2) — returns null
export default function SessionEffects(): null;
// mounts useCartMerge(), useRecentlyViewedMerge(), useRealtimeUnreadCount(user?.id ?? null, isAuthenticated), useRealtimeNotifications(user?.id ?? null, isAuthenticated), useOnlineStatus(isAuthenticated)
// useEffect(() => useContextStore.subscribe((s, prev) => { if (s.activeContext !== prev.activeContext) { qc.invalidateQueries({queryKey:['messages']}); qc.invalidateQueries({queryKey:['orders']}); } }), [qc])
// sign-out watcher (prevUserRef): user → null: setPendingSell(false); useAuthModalStore.getState().reset();
//   if (!useShellStore.getState().signingOut && pathname.startsWith('/dashboard')) { useContextStore.getState().reset(); router.replace('/'); showToast({ type:'success', message:"You've been signed out", description:'Sign in again to get back to your account.' }) }
//   null → user: setSigningOut(false)

// auth-query-listener/index.tsx (step 2) — the ONLY useSearchParams consumer; returns null
export default function AuthQueryListener(): null;
// handled params: login, register, invite, verified, auth_error, account_deleted, returnTo (see §4)

// auth-modals/index.tsx (step 2)
export default function AuthModals(): JSX.Element;
// <Modal isOpen={modal==='login'} onClose={close} ariaLabelledBy="login-title" returnFocusTo={returnFocusTo}> header: <h2 id="login-title">Log In</h2> + <Button style="dark" round outline onClick={switchToRegister}>Register</Button>; <LoginForm onSuccess={handleLoginSuccess} onClose={close}/>
// <Modal isOpen={modal==='register'} … ariaLabelledBy="register-title"> <h2 id="register-title">Create Your Account</h2> <RegisterForm onSuccess={handleRegisterSuccess} onSwitchToLogin={switchToLogin} inviteToken={inviteToken ?? undefined} onInviteAccepted={…}/>
// handleLoginSuccess: const c = takeContinuation(); close(); href → router.push(c.href); sell → useShellStore.getState().setPendingSell(true)
//   take BEFORE close: close() sets continueWith: null, so closing first makes takeContinuation() always return null and silently drops every continuation
// handleRegisterSuccess: invite branches verbatim from Navbar (toasts + router.push('/dashboard'), continuation discarded); else toast 'Welcome to Nessi!' / 'Your account is ready.' then same continuation logic
//   the accepted shop name lives in a useRef, NOT useState: OtpInput calls onInviteAccepted() and onSuccess() in one synchronous stretch (otp-input/index.tsx:56,62), so a state update is not visible to handleRegisterSuccess and the invite branch would never run

// search-pill/index.tsx (step 3) [contract addition location]
export interface SearchPillProps {
  tone?: 'light' | 'dark' /* 'light' = on the green bar; default 'dark' (parchment) */;
  className?: string;
}
export default function SearchPill(props: SearchPillProps): JSX.Element;
// <button type="button" aria-label="Search" className=…> HiSearch + placeholder text "Search gear, brands, species…"
// onClick: flushSync(() => useShellStore.getState().openSearch()); document.getElementById(SEARCH_OVERLAY_INPUT_ID)?.focus()

// site-search/index.tsx (step 7) — md+ combobox form, behaviour verbatim from Navbar L278–350
export interface SiteSearchProps {
  className?: string;
}
export default function SiteSearch(props: SiteSearchProps): JSX.Element;
// <form role="search" aria-label="Site search"> input id="site-search" role="combobox" aria-expanded aria-controls="desktop-search-suggestions" …; renders DesktopSearchDropdown

// account-trigger/index.tsx (step 7)
export default function AccountTrigger(): JSX.Element;
// !isReady → <span aria-hidden className={styles.placeholder}/> (40px)
// guest → <button type="button" aria-label="Sign in" className={styles.guest} onClick={() => openLogin({ returnFocusTo: e.currentTarget })}>
// member → <Link href="/dashboard" className={styles.belowLg} aria-label={accountDot ? 'Account, new notifications' : 'Account'}><Avatar size="md" decorative hasDot={accountDot} isShop={isShop} …/></Link>
//        + <button id={ACCOUNT_TRIGGER_ID} className={styles.lgUp} aria-haspopup="dialog" aria-expanded={accountMenuOpen} aria-controls={ACCOUNT_MENU_ID} aria-label=… onClick={toggleAccountMenu}> same Avatar </button>
//        + <AccountMenu/> (rendered by the trigger so it sits inside the sticky header)

// account-menu/index.tsx (step 7) — lg+ only, non-modal
export default function AccountMenu(): JSX.Element | null;
// null when !accountMenuOpen; <div role="dialog" aria-label="Account" id={ACCOUNT_MENU_ID}> (no aria-modal, no Tab trap)
// closes on Escape (focus → #ACCOUNT_TRIGGER_ID), focusout whose relatedTarget is outside the dialog, click-outside, and when isAuthenticated flips false
// contents in order: identity block · <ContextSwitcher onSwitched={closeAccountMenu}/> (shops.length > 0) · links (see §4 "Account menu items") · footer <Button onClick={logout}>Log out</Button>

// context-switcher/index.tsx (step 6)
export interface ContextSwitcherProps {
  className?: string;
  onSwitched?: () => void;
}
export default function ContextSwitcher(props: ContextSwitcherProps): JSX.Element;
// <ul role="listbox" aria-label="Act as"> <li role="option" aria-selected tabIndex={roving}> member row + every shop from useShopsByMember(user.id, !!user); ArrowUp/Down/Home/End move focus only; Enter/Space/click select via useContextSwitch(); Avatar decorative + name

// context-sheet/index.tsx (step 6)
export default function ContextSheet(): JSX.Element;
// <BottomSheet title="Act as" isOpen={contextSheetOpen} onClose={closeContextSheet} cta={{ label: 'Done', onClick: closeContextSheet }}><ContextSwitcher/></BottomSheet>

// nav-gate-sheet/index.tsx (step 4)
export default function NavGateSheet(): JSX.Element;
// <BottomSheet isOpen={gate !== null} onClose={closeGate} initialFocusRef={firstButtonRef} title={GATE_TITLES[reason]}>
// titles: inbox-guest 'Sign in to see your messages' · saved-guest 'Sign in to see your saved gear' · sell-guest 'Sign in to sell your gear'
//         inbox-no-permission `Your role can't view messages for ${shopName}` · sell-no-permission `Your role can't create listings for ${shopName}`
// guest: <Button>Sign in</Button> <Button outline>Create an account</Button> <button className={styles.textLink}>Keep browsing</button>; sell-guest adds <Link href="/sell">How selling works</Link>
//   Sign in / Create an account: const { returnFocusTo, continueWith } = gate; closeGate(); requestAnimationFrame(() => openLogin({ returnFocusTo, continueWith }) | openRegister(undefined, { returnFocusTo, continueWith }))
// no-permission: <Button>Switch to my profile</Button> → useContextSwitch().switchToMember(); inbox → router.push('/dashboard/messages'); sell → useShellStore.getState().setPendingSell(true) [contract decision]; <Button outline>Stay in {shop}</Button> → closeGate()

// sell-entry-controller/index.tsx (step 4) — returns the sheet + modal
export default function SellEntryController(): JSX.Element;
// <NavGateSheet/> + (user ? <SellerOnboardingModal isOpen={sellerOnboardingOpen} onClose={closeSellerOnboarding} userId={user.id} onComplete={(path) => { closeSellerOnboarding(); router.push(path === 'shop' ? '/dashboard/shop/create' : '/dashboard/listings/new'); }}/> : null)
// pendingSell effect: when pendingSell && isAuthenticated && !memberLoading && (!isShopCtx || !permissions.isPending) → setPendingSell(false); onSell(null)

// sell-cta/index.tsx (step 4; 'use client', rendered by the Server Component sell/page.tsx)
export default function SellCta(): JSX.Element;
// <Button style="primary" loading={busy} onClick={handle}>Get started</Button>
// guest → useAuthModalStore.getState().openRegister(undefined, { returnFocusTo: e.currentTarget, continueWith: { kind: 'sell' } }); otherwise useSellEntry().onSell(e.currentTarget)
```

### 3.16 `src/features/listings/constants/search.ts` (step 3)

```ts
export const SEARCH_OVERLAY_INPUT_ID = 'search-overlay-input';
```

`search-overlay/index.tsx` input: `id={SEARCH_OVERLAY_INPUT_ID}`, sr-only `<label htmlFor={SEARCH_OVERLAY_INPUT_ID}>Search fishing gear</label>`, `role="combobox"`, `aria-expanded={showSuggestions}`; `<form role="search" aria-label="Site search">`; clear button 44×44. Props unchanged: `{ isOpen: boolean; onClose: () => void }`.

### 3.17 `src/features/listings/components/browse-landing/index.tsx` (step 3)

```ts
export default function BrowseLanding(): JSX.Element;
// <div className={styles.root}> <h1>Browse</h1> <SearchPill/> <RecentSearches searches onSelect={(t) => { addRecentSearch(t); router.push(`/search?q=${encodeURIComponent(t)}`) }} onRemove onClearAll/>
// <ul className={styles.grid}> 10 × <li><Link href={`/category/${c.value}`}><Icon aria-hidden/>{c.label}</Link></li> from LISTING_CATEGORIES </ul> </div>  — no <main>
```

`src/app/(frontend)/search/page.tsx`: `FILTER_KEYS = ['category','condition','price_min','price_max','location_state','free_shipping','species','listing_type']`; `if (q.length === 1) redirect('/search')`; `if (!q && !hasFilters) return <BrowseLanding />`; else `<Suspense><SearchResults /></Suspense>`.

### 3.18 Notifications page (step 5)

```ts
// src/app/(frontend)/dashboard/notifications/page.tsx (server)
export const metadata: Metadata = { title: 'Notifications' };
export default function Page(): JSX.Element; // <NotificationsPage />
// notifications-page.tsx ('use client')
export default function NotificationsPage(): JSX.Element;
// const [limit, setLimit] = useState(NOTIFICATIONS_PAGE_SIZE); useNotifications(limit, isAuthenticated)
// Load more: setLimit((l) => Math.min(l + NOTIFICATIONS_PAGE_SIZE, NOTIFICATIONS_MAX)); shown while data.total > data.notifications.length && limit < NOTIFICATIONS_MAX; aria-busy={isFetching}
// cap line: 'Showing your latest 100 notifications'; empty: 'All caught up'; 'Mark all as read' → useMarkAllNotificationsRead(); rows = NotificationItem; error → ErrorState variant="banner" action Retry
```

### 3.19 Dashboard hub (step 6)

```ts
// src/features/dashboard/constants.ts [contract addition]
export const SHOP_UPGRADE_DISMISSED_KEY = 'nessi-shop-upgrade-dismissed-until'; // localStorage, epoch ms
export const SHOP_UPGRADE_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
export const SHOP_UPGRADE_MIN_ACTIVE_LISTINGS = 3;
export const SHOP_UPGRADE_MIN_SALES = 1;
export const HUB_ACTIVITY_LIMIT = 5;
export const HUB_SPARKLINE_WEEKS = 8;

// src/features/dashboard/utils/derive-hub-stats.ts (pure)
export interface HubStats {
  activeListings: number; // status === 'active'
  draftListings: number; // status === 'draft'
  totalViews: number; // Σ view_count
  totalWatchers: number; // Σ watcher_count
  toShip: number; // sellerOrders status === 'paid'
  pendingEscrowCents: number; // Σ (amount_cents − nessi_fee_cents) where escrow_status === 'held'
  salesThisMonth: number; // sellerOrders created_at in current calendar month (local time of `now`)
  salesLastMonth: number;
  salesTrend: KpiTrend | null; // { direction, value: '+12%' | '−8%' | '0%', period: 'vs last month' }; null when both months are 0
  salesCount: number; // sellerOrders.length
  weeklyOrders: number[]; // HUB_SPARKLINE_WEEKS buckets, oldest → newest, bucket = 7-day windows ending at `now`
  ordersLast8Weeks: number;
  ordersThisWeek: number;
  nonEmptyWeeks: number; // sales card shows when >= 2
  buyerActiveOrders: number; // buyerOrders status in paid|shipped|delivered|verification
  awaitingConfirmation: number; // buyerOrders status in delivered|verification && !buyer_accepted_at
}
export interface DeriveHubStatsInput {
  listings?: Listing[];
  sellerOrders?: OrderWithListing[];
  buyerOrders?: OrderWithListing[];
  now?: Date;
}
export function deriveHubStats(input: DeriveHubStatsInput): HubStats;
export function isShopUpgradeSnoozed(now?: Date): boolean; // reads SHOP_UPGRADE_DISMISSED_KEY (try/catch)
export function snoozeShopUpgrade(now?: Date): void;

// src/features/dashboard/hooks/use-hub-summary.ts
export interface HubSummary {
  mounted: boolean;
  isAuthenticated: boolean;
  authLoading: boolean;
  isMemberCtx: boolean;
  isShopCtx: boolean;
  permsReady: boolean;
  can: (feature: ShopPermissionFeature) => boolean; // isShopCtx && permsReady && hasAccess(permissions, feature)
  isSeller: boolean;
  hasShops: boolean; // hasShops = shopsLoading || shops.length > 0
  user: User | null; // @supabase/supabase-js
  member: Member | null | undefined;
  memberLoading: boolean;
  shops: Shop[];
  shopsLoading: boolean;
  shop: Shop | null | undefined; // active shop (shop ctx)
  permissions: ShopPermissions;
  listings: UseQueryResult<ListingWithPhotos[]>; // useSellerListings(undefined, isMemberCtx ? isSeller : can('listings'))
  sellerOrders: UseQueryResult<OrderWithListing[]>; // useSellerOrders(undefined, isMemberCtx && isSeller)
  orders: UseQueryResult<OrderWithListing[]>; // useOrders(isMemberCtx)
  watchlist: UseQueryResult<WatchedListing[]>; // useWatchlist(isMemberCtx)
  following: UseQueryResult<FollowingItem[]>; // useFollowing(undefined, isMemberCtx)
  unreadMessages: UseQueryResult<{ count: number }>; // useUnreadCount(isMemberCtx || can('messaging'))
  unreadNotifications: UseQueryResult<{ count: number }>; // useUnreadNotificationCount(isAuthenticated)
  notifications: UseQueryResult<NotificationsResponse>; // useNotifications(NOTIFICATIONS_PAGE_SIZE, isAuthenticated)
  balance: UseQueryResult<SellerBalance>; // useSellerBalance(isMemberCtx && isSeller && !!member?.is_stripe_connected)
  invites: UseQueryResult<ShopInviteWithInviter[]>; // useShopInvites(can('members') ? shopId : undefined)
  ownershipTransfer: UseQueryResult<OwnershipTransfer | null>; // useOwnershipTransfer(can('members') ? shopId : undefined)
  shopMembers: UseQueryResult<ShopMember[]>; // useShopMembers(shopId, can('members'))
  stats: HubStats; // deriveHubStats({ listings: listings.data, sellerOrders: sellerOrders.data, buyerOrders: orders.data })
  showShopUpgrade: boolean; // isSeller && !hasShops && (stats.activeListings >= 3 || stats.salesCount >= 1) && !isShopUpgradeSnoozed()
}
export function useHubSummary(): HubSummary;
// also calls useMember(user?.id ?? '', !!user), useShopsByMember(user?.id ?? '', !!user), useShop(shopId, isShopCtx), useShopPermissions(shopId). No other hooks.

// components (all default exports)
export interface HubKpiTile {
  id: string;
  label: string;
  value: string;
  trend?: KpiTrend;
  isLoading?: boolean;
}
export interface HubQuickAction {
  id: string;
  icon: React.ReactNode;
  label: string;
  href: string;
  badge?: number;
  badgeLabel?: string;
  subtitle?: string;
  highlighted?: boolean;
}
// account-hub/index.tsx:      export default function AccountHub(): JSX.Element   — <div className={styles.root}> root; owns the page <h1> via HubHeader; calls useHubSummary() once
// hub-header/index.tsx:       props { summary: HubSummary; onSwitch: () => void }  — <h1>Welcome back, {name}</h1> | <h1>{shop_name}</h1>; 'View profile' → /member/{member.slug}; 'View shop page' → /shop/{shop.slug}; SettingsRow type="nav" label={`Acting as ${name}`} value="Switch" onClick={onSwitch} when shops.length > 0
// hub-kpi-grid/index.tsx:     props { tiles: HubKpiTile[]; note?: string }        — 2×2 base, 4-up at md; note = 'Shop sales reporting is coming — your personal sales are under your member profile'
// hub-quick-actions/index.tsx: props { actions: HubQuickAction[] }                 — renders QuickActionCard per action
// hub-sales-card/index.tsx:   props { weeklyOrders: number[]; ordersLast8Weeks: number; ordersThisWeek: number } — Sparkline + sr-only `${n} orders in the last 8 weeks, ${m} this week`
// hub-activity/index.tsx:     props { notifications: Notification[]; isLoading: boolean; isError: boolean; onRetry: () => void } — latest HUB_ACTIVITY_LIMIT NotificationItem rows; 'See all' → /dashboard/notifications; empty 'No activity yet'
// hub-skeleton/index.tsx:     props {}                                            — <section aria-busy="true"><p role="status" className="sr-only">Loading your dashboard</p> …</section>
```

Hub quick-action ids/hrefs (member ctx): `messages` `/dashboard/messages` (badge unreadMessages) · `notifications` `/dashboard/notifications` (badge unreadNotifications) · `orders` `/dashboard/orders` (badge buyerActiveOrders; subtitle `${n} awaiting your confirmation`) · `saved` `/dashboard/watchlist` (subtitle `${n} items`) · `following` `/dashboard/following` (subtitle `${n} sellers`) · `listings` `/dashboard/listings` (seller; badge draftListings) · `sales` `/dashboard/sales` (seller; badge toShip) · `payouts` `/dashboard/payouts` (seller ∧ stripe ∧ member ctx; subtitle available balance) · `account` `/dashboard/account`. Shop ctx: `messages` (can messaging) · `notifications` (always) · `listings` (can listings) · `roles` `/dashboard/shop/roles` (can members; badge pending invites) · `shop-settings` `/dashboard/shop/settings` (can shop_settings) · `team` `/dashboard/shop/settings` (can members; subtitle `${n} of 5 members`) — **no `sales` action in shop ctx**.

### 3.20 SideNav (step 5 / 7) — `src/components/navigation/side-nav/index.tsx`, no props

`<nav aria-label="Dashboard">`; `aria-current="page"` on the longest-prefix match (`/dashboard` exact only); member list adds `{ href: '/dashboard/notifications', label: 'Notifications', icon: HiOutlineBell }` (after Messages) and `{ href: '/dashboard/payouts', label: 'Payouts', icon: HiOutlineCash }` (seller, after Sales); shop list adds Notifications (no `requiredFeature`). Step 7: root `display: none` below lg; `position: sticky; top: var(--shell-top-inset); height: calc(100dvh - var(--shell-top-inset)); overflow-y: auto; background: var(--surface-page)`.

### 3.21 `src/proxy.ts` (step 2)

```ts
if (!user && (pathname.startsWith('/dashboard') || pathname.startsWith('/shop/transfer'))) {
  const url = new URL('/', request.url);
  url.searchParams.set('login', 'true');
  url.searchParams.set('returnTo', request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(url);
}
// guest /dashboard/orders?x=1 → '/?login=true&returnTo=%2Fdashboard%2Forders%3Fx%3D1'
// proxy.test.ts makeRequest gains `search: ''` on nextUrl and asserts redirectArg.searchParams.get('returnTo')
```

### 3.22 Root layout (step 1 → 4)

```ts
// src/app/(frontend)/layout.tsx (stays a Server Component)
export { metadata } from './metadata';
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1e4a40',
};
// step 4 body: <Providers><AppShell>{children}</AppShell><div id="modal-root" /></Providers><Analytics/><SpeedInsights/>
```

---

## 4. Shared names

**CSS custom properties**: `--shell-bottom-inset` (0px default; pill clearance), `--shell-bottom-safe` (env(safe-area-inset-bottom) or 0px under the pill), `--shell-top-inset` (0px default; route-aware TopBar offset), `--shell-pill-clearance` (internal helper on `:root` — pill height + 16px offset + 12px breathing room, kept as its own token so Prettier never wraps the `calc`; consumers use `--shell-bottom-inset`, never this), `--surface-nav-pill: rgb(237 224 203 / 82%)` (colors.scss), `--top-bar-height: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px))` (private to `top-bar.module.scss`). Widths (`heights.scss`): `--width-sidebar-rail` (64px), `--width-sidebar` (240px), `--width-menu` (320px), `--width-phone-frame` (375px), `--width-modal` (384px), `--width-pill-max` (440px), `--width-panel` (480px), `--width-search-dropdown` (560px), `--width-prose` (600px), `--width-sheet` (640px), `--width-column` (720px), `--width-page-max` (1200px). Sizes (`heights.scss`): `--size-fab` (48px), `--size-icon-sm` (16px), `--size-icon-md` (22px), `--size-icon-lg` (24px), `--size-dot` (8px), `--size-dot-lg` (10px), `--size-grabber-width` (36px). `--focus-ring-offset: 2px` (shadows.scss). `--blur-glass: 20px` (animations.scss; translucent bottom bar backdrop). `--font-size-750: 16px` (typography.scss; between `700`/`800`).

**Body classes** (global, toggled only by `AppShell`): `hasBottomBar` (config.bottomBar), `hasTopBar` (config.topBar !== 'none'), `hasTopBarDesktop` (config.topBarDesktop !== 'none'). Absent in SSR HTML. `hasBottomBar` stays while the bar is `hidden` for the keyboard.

**Element ids**: `main-content` (shell `<main tabIndex={-1}>`, skip-link target), `shell-bottom-probe` (fixed 1px probe; `useAvailableHeight` reads `offsetHeight`), `modal-root` (portal target), `search-overlay-input` (`SEARCH_OVERLAY_INPUT_ID`), `site-search` (desktop combobox input), `desktop-search-suggestions` / `search-overlay-suggestions` (listbox ids, unchanged), `shell-account-trigger`, `shell-account-menu`, `login-title`, `register-title`.

**Data attributes**: `data-shell-bottom-bar` on the `BottomTabBar` `<nav>` (keyboard heuristic ignores focus inside it).

**Storage keys**: `localStorage['nessi-context']` (Zustand persist), `localStorage['nessi-recent-searches']`, `localStorage['nessi_cart']`, `localStorage['nessi-shop-upgrade-dismissed-until']`, `sessionStorage['nessi-onboarding-dismissed']` (OnboardingBanner takes over NotificationBar's key). Window events: `nessi:recent-searches`, `nessi:context-revoked`, `nessi_cart_change`.

**Query keys touched**: `['messages','unread-count']` · `['messages','threads']` · `['messages']` (prefix, invalidated on context change) · `['notifications','unread-count']` · `['notifications','list', limit]` (new; prefix `['notifications','list']` for `setQueriesData`) · `['notifications']` (prefix, realtime + settle invalidation) · `['orders']` / `['orders','seller',status]` (prefix `['orders']` invalidated on context change) · `['listings','seller',contextKey,status]` · `['watchlist']` · `['follows','following',targetType]` · `['members',id]` · `['shops',id]` · `['shops','member',id]` · `['shops',id,'my-permissions']` · `['shops',id,'invites']` · `['shops',id,'ownership-transfer']` · `['shops',id,'members']` · `['stripe','balance']` · `['cart',uid]` / `['cart-count',uid]` · `['recently-viewed',uid]` · `['autocomplete',q]`. Realtime channels: `realtime-unread-<uid>`, `realtime-notifications-<uid>` — `SessionEffects` is the only subscriber after step 2.

**AuthQueryListener URL contract** (all stripped in one `history.replaceState`, after `!isLoading`):

| param                                | guest                                                                                                                                   | authenticated                                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `login=true`                         | `openLogin({ continueWith })`                                                                                                           | strip only; if valid `returnTo` → `router.replace(returnTo)`                                   |
| `register=true` (+ `invite=<token>`) | `openRegister(invite ?? undefined, { continueWith })`                                                                                   | bare: strip; with invite: `router.replace(`/invite/${encodeURIComponent(invite)}`)`            |
| `verified=true`                      | toast success `{ message: 'Email verified', description: 'Sign in to get started.' }` + `openLogin()`                                   | toast success `{ message: 'Email verified', description: 'Your email address is confirmed.' }` |
| `auth_error=true`                    | toast error `{ message: "We couldn't confirm your email", description: 'Request a new link from the sign-in dialog.' }` + `openLogin()` | same toast, no dialog                                                                          |
| `account_deleted=true`               | toast success `{ message: 'Your account has been deleted', description: "We're sorry to see you go." }`                                 | same                                                                                           |
| `returnTo=<path>`                    | `continueWith = sanitizeReturnTo(v) ? { kind: 'href', href } : null`                                                                    | `router.replace(href)` when valid (with or without `login=true`)                               |

Sanitiser rule: accept iff the decoded value starts with `/`, does not start with `//`, contains no `\`, contains no `://` and does not match `/^[a-z][a-z0-9+.-]*:/i`; failures are dropped silently. Each param fires at most once per navigation: the effect reads the live `window.location` and bails if none of the seven params is present there.

**Other exact copy**: sign-out toast `"You've been signed out"`; context switch `"Now acting as {name}"` / `'Your context has been switched.'`; register success `'Welcome to Nessi!'` / `'Your account is ready.'`; back labels `'Back to home'`, `'Back to account'`, `'Back to account settings'`; skip link `'Skip to content'`; logo link `aria-label="Nessi — Home"`; FAB `aria-label="Sell your gear"`; search pill `aria-label="Search"`, placeholder `'Search gear, brands, species…'`; guest avatar `aria-label="Sign in"`; account link `'Account'` / `'Account, new notifications'`; bottom sheet close `aria-label="Close"`; hub loading `'Loading your dashboard'`; notifications cap `'Showing your latest 100 notifications'`, empty `'All caught up'`; activity empty `'No activity yet'`.

**Account menu items (lg popover, in order)**: identity block (Avatar decorative, `displayName`, shop ctx: `Acting as {shop} · Logged in as {member}`) · `ContextSwitcher` (shops.length > 0) · Account hub `/dashboard` · Notifications `/dashboard/notifications` ("New" pill when `accountDot`) · Messages `/dashboard/messages` · Orders `/dashboard/orders` · Saved `/dashboard/watchlist` · Following `/dashboard/following` · Listings `/dashboard/listings` + Sales `/dashboard/sales` (member seller, or shop ctx `can('listings')`) · Payouts `/dashboard/payouts` (seller, member ctx) · Shop settings `/dashboard/shop/settings` (shop ctx `can('shop_settings')`) + Roles `/dashboard/shop/roles` (shop ctx `can('members')`) · Create a shop `/dashboard/shop/create` (`!hasShops`) · Account settings `/dashboard/account` · footer `Button` Log out (`useLogout()`).

**Playwright viewports**: 375×812 (primary mobile; inset/pill/purchase-bar/onboarding-footer assertions), 1280×800 (desktop: nav row, popover, no wizard TopBar gap), 320×568 (no horizontal scroll, 44px targets), 768×1024 (tablet — steps 5–6 rail reachability), 375×667 (chrome-budget note only). Smoke routes use `/listing/[id]` (not `/item/[id]`).

**Test helper idioms** (copy verbatim from the named files):

- Component test skeleton — `src/components/layout/bottom-sheet/__tests__/index.test.tsx`: `/// <reference types="@testing-library/jest-dom" />`, `beforeEach(() => { cleanup(); vi.clearAllMocks(); if (!document.getElementById('modal-root')) { const el = document.createElement('div'); el.id = 'modal-root'; document.body.appendChild(el); } })`.
- Auth + service + QueryClient — `src/features/watchlist/hooks/__tests__/use-watch-status.test.tsx`: `const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }))`; `vi.mock('@/features/auth/context', () => ({ useAuth: () => ({ user: authState.user, isAuthenticated: !!authState.user, isLoading: authState.isLoading }) }))`; services mocked with `vi.hoisted(() => vi.fn())`; wrapper `new QueryClient({ defaultOptions: { queries: { retry: false } } })`; assert `fetchStatus === 'idle'` for gated queries.
- `next/navigation`: `const nav = vi.hoisted(() => ({ pathname: '/', push: vi.fn(), replace: vi.fn(), params: new URLSearchParams() })); vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname, useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }), useSearchParams: () => nav.params }))`.
- Stores: import the real `useContextStore` / `useShellStore` / `useAuthModalStore`; `beforeEach(() => { useContextStore.getState().reset(); useShellStore.getState().reset(); useAuthModalStore.getState().reset(); })`; drive with `useShellStore.setState({ gate: {...} })`.
- Realtime: `const subscribeToTable = vi.hoisted(() => vi.fn(() => () => {})); vi.mock('@/libs/supabase/realtime', () => ({ subscribeToTable }))`.
- Toast: `const showToast = vi.hoisted(() => vi.fn()); vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }))`.
- `matchMedia` is not implemented in happy-dom by default: stub with `vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))` in `beforeEach` of any test touching `useMediaQuery`, `openGate`, `SlidePanel`.
- `next/image`/`next/link` are globally mocked in `vitest.setup.mts` (Link → `<a>` keeps `href`, so `getByRole('link', { name })` works).

---

## 5. Cross-step dependencies (what each step consumes from earlier steps — exact names)

- **Step 1** consumes nothing new. Exposes: `useIsMounted`, `useMediaQuery`/`LG_MEDIA_QUERY`, `useAvailableHeight` (probe-aware), `MAIN_CONTENT_ID`/`SHELL_BOTTOM_PROBE_ID`/`MODAL_ROOT_ID`, `NOTIFICATIONS_PAGE_SIZE`/`NOTIFICATIONS_MAX`/`notificationsListKey`/`NOTIFICATIONS_LIST_KEY_PREFIX`, `useShopPermissions().isPending`, `enabled` params on `useSellerOrders/useOrders/useWatchlist/useFollowing/useSellerListings/useNotifications`, `useRecentSearches` (uSES), `Avatar hasDot/dotLabel/decorative`, `BottomSheet initialFocusRef` + Close button + `inert`, `Modal returnFocusTo`, `PageHeader backHref/backLabel/titleAs/as`, `InlineBanner announce`, `KpiStatTile trend?/isLoading` + `KpiTrend`, `QuickActionCard badgeLabel`/`badgeLoading`, `Sparkline` style colour, `CartIcon tone`, `Button ref` + event-passing `onClick`, the three `--shell-*` tokens (+ the `--shell-pill-clearance` helper) + `body.has*` rules + `--surface-nav-pill`, z-tokens on all listed primitives, `viewport`/`metadata` exports. Step 1 does **not** ship a global `.skipLink` — step 4's `AppShell` owns it as a module class.
- **Step 2** consumes: `useIsMounted` (AuthModals/SessionEffects gating), `LG_MEDIA_QUERY` (`openGate` short-circuit), `MODAL_ROOT_ID`/`Modal returnFocusTo` (AuthModals), `useMediaQuery` (none directly). Exposes: `features/shell/types`, `features/shell/constants`, `routes.ts` (`TABS`, `SHELL_ROUTES`, `getShellConfig`, `DASHBOARD_TITLES`, `getDashboardTitle`, `DEFAULT_SHELL_CONFIG`), `useAuthModalStore`, `useShellStore` (+ `selectAnyShellOverlayOpen`), `sanitizeReturnTo`, `useLogout`, `SessionEffects`, `AuthQueryListener`, `AuthModals`, Navbar's overlay on `useShellStore.searchOverlayOpen`, proxy `returnTo`.
- **Step 3** consumes: `useAuthModalStore.getState().openLogin()` (cart page, MessageButton, FollowButton), `useShellStore.getState().openSearch()` + Navbar-rendered `SearchOverlay` (SearchPill), `useRecentSearches` (BrowseLanding + overlay share one list), `LISTING_CATEGORIES`. Exposes: `SEARCH_OVERLAY_INPUT_ID`, `SearchPill`, `BrowseLanding`, keyboard-activatable `RecentSearches`/`SearchQuickCategories`, labelled overlay input, relaxed `/search` page.
- **Step 4** consumes: `getShellConfig`/`TABS` (useShellConfig, useTabItems), `useShellStore` (`openGate`, `gate`, `closeGate`, `pendingSell`, `setPendingSell`, `sellerOnboardingOpen`, `openSellerOnboarding`, `closeSellerOnboarding`, `searchOverlayOpen`, `closeSearch`, `setKeyboardOpen`, `selectAnyShellOverlayOpen`), `useAuthModalStore` (`openLogin`, `openRegister`, `AuthModals`), `SessionEffects`, `AuthQueryListener`, `useShopPermissions().isPending` + `hasAccess`, `useUnreadCount(enabled)`, `useUnreadNotificationCount(enabled)`, `useIsMounted`, `BottomSheet initialFocusRef`/`inert`, `MAIN_CONTENT_ID`/`SHELL_BOTTOM_PROBE_ID`, body-class constants, `Button` `ref` + event-passing `onClick` (step 1 Task 1.15), `--shell-bottom-inset` consumers on listing/cart sticky bars (now lifted), `SellerOnboardingModal` (`isOpen/onClose/userId/onComplete`), `SEARCH_OVERLAY_INPUT_ID` (not directly). Exposes: `TabItem`, `TabBarItem`, `BottomTabBar`, `SellFab`, `NavGateSheet`, `SellEntryController`, `SellCta`, `AppShell`, `useShellConfig`, `useTabItems`, `useShellBadges`, `useSellEntry`, `useKeyboardOpen`, the single `<main#main-content>`, and the skip link as `app-shell.module.scss`'s own `.skipLink` (there is no global one).
- **Step 5** consumes: `DASHBOARD_TITLES`/`getShellConfig` rows for `/dashboard/notifications` (already registered in step 2), `useNotifications(limit, enabled)` + `notificationsListKey` + `NOTIFICATIONS_PAGE_SIZE/MAX`, prefix-aware `useMarkAllNotificationsRead`/`useMarkNotificationRead`, `NotificationItem`, `ErrorState`, `--shell-top-inset` (dashboardLayout lg min-height), `AppShell`'s document-scroll assumption (`.mainContent` loses its own scroll). Exposes: `/dashboard/notifications` page, SideNav `aria-label="Dashboard"` + Notifications/Payouts items, EditWizard explicit exit.
- **Step 6** consumes: `useShellStore.getState().openContextSheet()`/`contextSheetOpen`/`closeContextSheet` (ContextSheet, hub header, listing-detail buttons), `useShellStore.getState().openSellerOnboarding()` (StartSellingCta), `useSellEntry` ("Create your first listing"), `useLogout` (hub Log out), `useHubSummary` inputs: `useSellerListings(undefined, enabled)`, `useSellerOrders(undefined, enabled)`, `useOrders(enabled)`, `useWatchlist(enabled)`, `useFollowing(undefined, enabled)`, `useUnreadCount(enabled)`, `useUnreadNotificationCount(enabled)`, `useNotifications(NOTIFICATIONS_PAGE_SIZE, enabled)`, `useSellerBalance(enabled)`, `useShopInvites(id | undefined)`, `useOwnershipTransfer(id | undefined)`, `useShopMembers(id, enabled)`, `useShopPermissions().isPending`; primitives `KpiStatTile trend?/isLoading`, `QuickActionCard badgeLabel`/`badgeLoading`, `Sparkline`, `ShopUpgradePrompt`, `InlineBanner announce="none"`, `Avatar decorative`, `BottomSheet` Close button + `cta`, `SettingsRow type="nav"`, `MemberCompleteness`, `RecentlyViewedStrip`, `CreateShopCta`, `StartSellingCta`, `HUB_*`/`SHOP_UPGRADE_*` constants, `useIsMounted`. Exposes: `AccountHub`, `useHubSummary`, `deriveHubStats`, `ContextSwitcher`, `ContextSheet`, `useContextSwitch`, `HubKpiTile`/`HubQuickAction` types.
- **Step 7** consumes: `getShellConfig().topBar/topBarDesktop/detailTitle/backHref/backLabel` (TopBar variant + detail), `useTabItems` (PrimaryNav row), `SellFab variant="pill"` + `useSellEntry`, `useShellBadges().accountDot`, `useShellIdentity`, `useShellStore` (`accountMenuOpen`, `toggleAccountMenu`, `closeAccountMenu`, `openSearch`), `useAuthModalStore.openLogin` (guest avatar), `useLogout` (popover), `ContextSwitcher` (popover), `SearchPill` + `SEARCH_OVERLAY_INPUT_ID`, `useRecentSearches`/`useAutocomplete`/`DesktopSearchDropdown` (SiteSearch), `CartIcon tone="light"`, `Avatar decorative/hasDot`, `PageHeader as="div" titleAs="p" backHref backLabel` (detail row), `ACCOUNT_TRIGGER_ID`/`ACCOUNT_MENU_ID`, `--shell-top-inset` (SideNav, five sticky columns, onboarding), `--top-bar-height` (private), `LG_MEDIA_QUERY` (none in render), `SessionEffects` (nothing left in Navbar to remove but the file). Exposes: `TopBar`, `PrimaryNav`, `SiteSearch`, `AccountTrigger`, `AccountMenu`, `useShellIdentity`, deletions of navbar/notification-bar/notification-bell/notification-panel/dropdown.
- **Step 8** consumes every public component/prop above for the showcase (`TopBar` ×3 variants with a fixture `brand`, `BottomTabBar` with fixture `TabItem[]` + `<SellFab onClick={() => {}}/>`, `AccountTrigger` states via mocked store/auth are NOT possible in a page — render `Avatar` + static wrappers or drive `useShellStore.setState`, `NavGateSheet` via `useShellStore.getState().openGate('inbox-guest')`, `KpiStatTile`/`QuickActionCard`/`Sparkline`/`ShopUpgradePrompt` with fixtures) and the final names for every CLAUDE.md (`SessionEffects`, `AuthQueryListener`, `useAuthModalStore`, `useShellStore`, `AppShell`, `routes.ts`, `['notifications','list',limit]`, `/?login=true&returnTo=`, `ContextRevocationListener` mounted in `Providers`).

# Step 1: Foundations, no visible layout change

Part of `../2026-09-02-redesign-sp1-navigation-shell.md` (read its Global Constraints and Execution rules first; the interface contract is `contract.md` in this folder). Spec: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` §9 step 1.

Lands every SP1 prerequisite behind unchanged UI: shell inset tokens + body-class rules + z-tier table in globals (the skip link is _not_ global — `AppShell` owns it as a module class in step 4), `useIsMounted`/`useMediaQuery`/probe-aware `useAvailableHeight`, uSES `useRecentSearches`, `useShopPermissions.isPending`, `enabled` params on six data hooks with the new `['notifications','list',limit]` key and prefix-based mark-read updaters, and the primitive extensions (Modal `returnFocusTo`, BottomSheet `inert`/Close/`initialFocusRef`, PageHeader `backHref/titleAs/as`, Avatar `hasDot/decorative`, KpiStatTile `trend?/isLoading`, QuickActionCard `badgeLabel`/`badgeLoading`, InlineBanner `announce`, Sparkline CSS colour, CartIcon `tone`, Button `ref` + event-passing `onClick`). Task 1.14 ships `viewport`/`metadata` exports together with `--shell-bottom-safe` padding on every grep hit and the z-token migration; Task 1.15 closes the step with the two additive Button props step 4 needs. Every task is additive or backward compatible (new optional props/params, unchanged keys except notifications, whose only consumer is the bell panel that the prefix updaters still match), so the app builds and all tests pass after each commit. All code blocks below were executed against the repo toolchain (vitest 4 + happy-dom, tsc strict, repo ESLint, stylelint, Prettier) before being written here.

**Produces:** src/features/shared/constants/dom-ids.ts: MAIN_CONTENT_ID = 'main-content', SHELL_BOTTOM_PROBE_ID = 'shell-bottom-probe', MODAL_ROOT_ID = 'modal-root'; src/features/shared/hooks/use-is-mounted.ts: useIsMounted(): boolean (useSyncExternalStore; server snapshot false); src/features/shared/hooks/use-media-query.ts: LG_MEDIA_QUERY = '(min-width: 1024px)', useMediaQuery(query: string): boolean (server snapshot false); src/features/shared/hooks/use-available-height.ts: useAvailableHeight<T>() → { ref, height } subtracting #shell-bottom-probe.offsetHeight, re-measuring on resize and body.class mutations; src/features/listings/hooks/use-recent-searches.ts: RECENT_SEARCHES_STORAGE_KEY = 'nessi-recent-searches', RECENT_SEARCHES_EVENT = 'nessi:recent-searches', MAX_RECENT_SEARCHES = 5, useRecentSearches() on useSyncExternalStore with a referentially stable recentSearches; src/features/shops/hooks/use-shop-permissions.ts: useShopPermissions(shopId) → { permissions, role, isLoading, isPending } where isPending = !!shopId && data === undefined && !isError; Trailing enabled = true parameter on useSellerOrders(status?, enabled), useOrders(enabled), useWatchlist(enabled), useFollowing(targetType?, enabled), useSellerListings(status?, enabled) — query keys unchanged; src/features/notifications/constants.ts: NOTIFICATIONS_PAGE_SIZE = 20, NOTIFICATIONS_MAX = 100, NOTIFICATIONS_LIST_KEY_PREFIX = ['notifications','list'] as const, NOTIFICATIONS_UNREAD_KEY = ['notifications','unread-count'] as const, notificationsListKey(limit): readonly ['notifications','list',number] (clamped); src/features/notifications/hooks/use-notifications.ts: useNotifications(limit = NOTIFICATIONS_PAGE_SIZE, enabled = true) keyed notificationsListKey(clampedLimit), queryFn getNotifications(clampedLimit); src/features/notifications/hooks/use-mark-all-notifications-read.ts and use-mark-notification-read.ts: unchanged signatures; optimistic setQueriesData on NOTIFICATIONS_LIST_KEY_PREFIX, getQueriesData snapshot, per-[key,data] rollback, cancel/invalidate on ['notifications'] prefix; src/components/layout/modal/index.tsx: ModalProps gains returnFocusTo?: HTMLElement | null; body overflow restored to '' on close/unmount; overlay --z-900 / content --z-1000; --surface-overlay; mobile fit (max-width min(var(--width-modal), calc(100vw - var(--spacing-600))), max-height, overflow-y auto, --shell-bottom-safe padding); src/components/layout/bottom-sheet/index.tsx: BottomSheetProps gains initialFocusRef?: React.RefObject<HTMLElement | null>; header <button aria-label="Close">; dialog inert={!isOpen}; closed panel visibility:hidden; children stay mounted; scrim --z-700 / panel --z-800; --surface-raised; footer pads --shell-bottom-safe; src/components/layout/slide-panel/index.tsx: uses useMediaQuery(LG_MEDIA_QUERY) + MODAL_ROOT_ID; overlay --z-900 / panel --z-1000; --surface-overlay; pads --shell-bottom-safe (props unchanged); src/components/layout/page-header/index.tsx: PageHeaderProps { title?, onBack?, backHref?, backLabel? = 'Go back', titleAs? = 'h1' | 'p', as? = 'header' | 'div', actions?, className? }; backHref renders <Link>; height uses --height-nav-top; src/components/controls/avatar/index.tsx: AvatarProps gains hasDot?, dotLabel?, decorative? (decorative → no role/aria-label, aria-hidden="true", img alt=''); .dot var(--size-dot-lg) --color-accent-500 with --surface-page border; .onlineDot border --surface-overlay; src/components/indicators/inline-banner/index.tsx: InlineBannerProps.announce?: 'assertive' | 'polite' | 'none' (default error|warning → alert/assertive, info|success → status/polite; 'none' → no role, no aria-live); src/features/dashboard/components/kpi-stat-tile/index.tsx: export interface KpiTrend { direction: 'up' | 'down' | 'flat'; value: string; period: string }; KpiStatTileProps { label; value; trend?: KpiTrend; isLoading?: boolean; className? } (isLoading → aria-busy="true", value '—', .loading skeleton); contrast: .label/.trendPeriod/.trendFlat --color-neutral-700, .trendDown --color-warning-700; src/features/dashboard/components/quick-action-card/index.tsx: QuickActionCardProps gains badgeLabel?: string and badgeLoading?: boolean; link named by aria-labelledby (label) and described via aria-describedby (subtitle and/or sr-only badge text, default `${n} items`); visible badge aria-hidden; badgeLoading renders a reserved `<span className={styles.badge} aria-hidden="true">—</span>` slot with aria-busy="true" on the link (no number, no sr-only badge text) and `.card[aria-busy='true'] .badge` neutralises the pill; .subtitle --color-neutral-700, .badge text --color-neutral-900; src/features/dashboard/components/sparkline/index.tsx: default color = 'var(--color-primary-400)' applied via style={{ stroke }} / style={{ fill }}; svg aria-hidden="true" with no role; src/features/dashboard/components/shop-upgrade-prompt/shop-upgrade-prompt.module.scss: .pill text --color-neutral-900, .btnUpgrade background --surface-raised; src/features/cart/components/cart-icon/index.tsx: CartIconProps { tone?: 'dark' | 'light' (default 'dark'); className?: string }; 'light' adds styles.light (white icon @ .85, focus ring --surface-page); src/components/controls/button/index.tsx: ButtonProps gains ref?: React.Ref<HTMLButtonElement> (React 19 ref-as-prop, applied to the native <button>) and widens onClick? to (event: React.MouseEvent<HTMLButtonElement>) => void (backward compatible with every existing () => void caller); src/styles/variables/colors.scss: --surface-nav-pill: rgb(237 224 203 / 82%); src/styles/globals.scss: --shell-bottom-inset, --shell-bottom-safe, --shell-top-inset, --shell-pill-clearance on :root; body.hasBottomBar / body.hasTopBar / body.hasTopBarDesktop rules (lg overrides via @include breakpoint(lg)); no global .skipLink class (AppShell owns it as a module class in step 4 Task 4.11); src/styles/variables/z-index.scss: tier comment table (values unchanged); z tokens applied: Tooltip --z-1200, Toast --z-1100, Modal/SlidePanel/wizard .savingOverlay --z-900/--z-1000, BottomSheet/SearchOverlay/FilterPanel mobile overlay --z-700/--z-800, DesktopSearchDropdown --z-800; Every position: fixed|sticky; bottom: 0 element pads with --shell-bottom-safe (listing-detail and cart .stickyBar also use bottom: var(--shell-bottom-inset)); toast overlay uses bottom: var(--shell-bottom-inset) and prefers-reduced-motion block; src/app/(frontend)/layout.tsx: export { metadata } from './metadata'; export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#1e4a40' }; src/styles/CLAUDE.md: corrected breakpoints (xs 320 / sm 375 / md 768 / lg 1024 / xl 1280), real --spacing-\* scale, z-index tier table, shell insets section; Tests created: use-is-mounted, use-media-query, use-available-height, use-recent-searches (.tsx), use-shop-permissions, use-orders (+useSellerOrders), use-seller-listings, use-notifications, use-mark-all-notifications-read, use-mark-notification-read, modal, slide-panel, cart-icon, button; extended: bottom-sheet, page-header, avatar, inline-banner, sparkline, kpi-stat-tile, quick-action-card

**Consumes:** src/styles/variables/_.scss tokens (--height-nav-top, --height-nav-bottom, --spacing-_, --z-_, --surface-_, --radius-\*, --duration-300, --easing-out, --min-touch-target); src/styles/mixins/breakpoints.scss breakpoint(); src/app/(frontend)/metadata.ts metadata; @/features/shops/services/shop getMyShopRole; @/features/orders/services/order getOrders, getSellerOrders; @/features/watchlist/services/watchlist getWatchedListings; @/features/follows/services/follow getFollowing; @/features/listings/services/listing getSellerListings; @/features/notifications/services/notifications getNotifications, markAsRead, markAllAsRead; @/features/notifications/types/notification Notification, NotificationsResponse; @/features/context/stores/context-store useContextStore; @/features/cart/hooks/use-cart useCartBadgeCount; @/features/shops/types/permissions ShopPermissions; vitest.setup.mts global next/image and next/link mocks

---

# Step 1 — Foundations (no visible layout change)

Branch: `git checkout -b feat/sp1-step-1-foundations` from `main`. One PR at the end. Every task leaves lint, stylelint, typecheck, format:check, test:run and build green.

Conventions used in every test: `/// <reference types="@testing-library/jest-dom" />`, `cleanup()` + `vi.clearAllMocks()` (or `mockReset()` on hoisted fns) in `beforeEach`, `fireEvent`, hook tests behind `new QueryClient({ defaultOptions: { queries: { retry: false } } })`, services mocked with `vi.hoisted(() => vi.fn())`, `#modal-root` created before rendering sheets/modals. Note: this repo does not set `globals: true`, so RTL never auto-unmounts — always call `cleanup()` in `beforeEach`, including hook tests (a mounted hook from a previous test otherwise refetches when a store resets).

---

### Task 1.1: Shell inset tokens, z-tier table, DOM-id constants, styles guide

**Files:**

- Modify: `src/styles/variables/colors.scss:92` (insert after `--surface-nav`)
- Modify: `src/styles/variables/z-index.scss:1-3` (header comment only; values unchanged)
- Modify: `src/styles/globals.scss` (append after line 50)
- Modify: `src/styles/CLAUDE.md:1-105` (full rewrite)
- Create: `src/features/shared/constants/dom-ids.ts`

**Interfaces:**

- Consumes: existing tokens `--height-nav-bottom`, `--height-nav-top`, `--spacing-300/400`, `--z-1200`, `--surface-overlay`, `--radius-300`; mixin `breakpoint(lg)`.
- Produces: CSS custom properties `--shell-bottom-inset`, `--shell-bottom-safe`, `--shell-top-inset`, `--shell-pill-clearance` (helper so no line exceeds Prettier's width — stylelint `scss/operator-no-newline-after` rejects Prettier's wrapped `calc`), `--surface-nav-pill`; global classes `body.hasBottomBar/.hasTopBar/.hasTopBarDesktop` (no global `.skipLink` — `AppShell` owns it as a module class in step 4 Task 4.11); TS exports `MAIN_CONTENT_ID = 'main-content'`, `SHELL_BOTTOM_PROBE_ID = 'shell-bottom-probe'`, `MODAL_ROOT_ID = 'modal-root'`.

- [ ] **Step 1: Write the verification probe (style/doc task — no unit test)**

Run before changing anything and record the baseline:

```bash
grep -c "shell-bottom-inset\|shell-bottom-safe\|shell-top-inset" src/styles/globals.scss   # expected: 0
grep -c "surface-nav-pill" src/styles/variables/colors.scss                                 # expected: 0
```

- [ ] **Step 2: Add the surface token**

`src/styles/variables/colors.scss` — after line 92 (`--surface-nav: var(--color-primary-500);`) add:

```scss
--surface-nav-pill: rgb(
  237 224 203 / 82%
); // glass pill: surface-300 at 82%; backdrop-filter adds the blur
```

- [ ] **Step 3: Add the z-tier comment table**

Replace `src/styles/variables/z-index.scss:1-3` with:

```scss
////////////////////
/// Z-Index — Design System v1
////////////////////
/// Tier table (SP1 navigation shell). Numeric tokens only — never raw z-index values in modules.
/// page sticky bars (purchase, cart, wizard footer, compose, onboarding footers) — raw <= 100 (untouched;
///   lifted above the pill by `bottom: var(--shell-bottom-inset)`)
/// TopBar (sticky) ............................ --z-400  (100)
/// filter strip (reserved for SP2) ............ --z-500  (150)
/// BottomTabBar ............................... --z-600  (300)
/// sheet scrim / panel ........................ --z-700 / --z-800  (400 / 410)
///   BottomSheet, NavGateSheet, ContextSheet, SearchOverlay, FilterPanel mobile overlay,
///   account popover, DesktopSearchDropdown
/// modal scrim / panel ........................ --z-900 / --z-1000 (500 / 510)
///   Modal, SlidePanel, create/edit wizard .savingOverlay
/// toast ...................................... --z-1100 (600)
/// tooltip .................................... --z-1200 (700)
/// lightboxes ................................. raw 9999 (untouched until SP3; a toast under an open
///   lightbox renders behind it — documented exception)
////////////////////
```

- [ ] **Step 4: Add insets and body-class rules to globals**

Append to `src/styles/globals.scss` after line 50 (end of `.sr-only`):

```scss
// Shell insets — toggled by AppShell through body classes from step 4; until then the :root defaults hold
:root {
  // distance a fixed element must sit above the viewport bottom to clear the pill
  --shell-bottom-inset: 0px;

  // safe-area padding a bottom-anchored element adds itself (0 when the pill already covers it)
  --shell-bottom-safe: env(safe-area-inset-bottom, 0px);

  // route-aware TopBar offset for sticky / top-anchored content (the TopBar never reads this)
  --shell-top-inset: 0px;

  // pill height + its 16px bottom offset + 12px breathing room (kept short so Prettier never wraps it)
  --shell-pill-clearance: calc(var(--height-nav-bottom) + var(--spacing-400) + var(--spacing-300));
}

body.hasBottomBar {
  --shell-bottom-inset: calc(var(--shell-pill-clearance) + env(safe-area-inset-bottom, 0px));
  --shell-bottom-safe: 0px;

  @include breakpoint(lg) {
    --shell-bottom-inset: 0px;
    --shell-bottom-safe: env(safe-area-inset-bottom, 0px);
  }
}

body.hasTopBar {
  --shell-top-inset: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px));
}

@include breakpoint(lg) {
  // same specificity as body.hasTopBar, later in source — wins at lg
  body:not(.hasTopBarDesktop) {
    --shell-top-inset: 0px;
  }

  body.hasTopBarDesktop {
    --shell-top-inset: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px));
  }
}
```

(No global skip-link rule: `AppShell` owns the skip link as its own module class `.skipLink` in step 4 Task 4.11.)

- [ ] **Step 5: Create the DOM-id constants**

`src/features/shared/constants/dom-ids.ts`:

```ts
/** Element ids shared between the shell, hooks and tests. Keep in sync with the markup that renders them. */
export const MAIN_CONTENT_ID = 'main-content';
export const SHELL_BOTTOM_PROBE_ID = 'shell-bottom-probe';
export const MODAL_ROOT_ID = 'modal-root';
```

- [ ] **Step 6: Rewrite `src/styles/CLAUDE.md`** (replace the whole file; then run Prettier on it)

````markdown
# Styles

## Mobile-First Approach

Nessi is a consumer marketplace where the majority of traffic comes from mobile devices. **Every component must be styled mobile-first** — write base styles for the smallest viewport, then layer on enhancements at wider breakpoints.

### Rules

1. **Base styles = mobile styles.** The un-media-queried CSS is what phones see (design at 375px, verify at 320px). No exceptions.
2. **Scale up with `@include breakpoint()`.** Use the project's `min-width` mixin to add tablet/desktop overrides:

   ```scss
   @use '@/styles/mixins/breakpoints' as *;

   .card {
     padding: var(--spacing-400);
     flex-direction: column;

     @include breakpoint(md) {
       padding: var(--spacing-600);
       flex-direction: row;
     }
   }
   ```
````

3. **Never use `max-width` media queries.** They indicate desktop-first thinking. If you find yourself writing one, refactor: make the mobile layout the default, then override upward.
4. **Never use `@media (min-width: ...)` directly.** Always use `@include breakpoint()`. The values live in `mixins/breakpoints.scss`:
   - `xs` — 320px (smallest supported phone)
   - `sm` — 375px (the design baseline)
   - `md` — 768px (tablets)
   - `lg` — 1024px (desktop — the app shell's "desktop" breakpoint for every chrome decision)
   - `xl` — 1280px (wide desktops)
5. **The one permitted raw media query is `@media (prefers-reduced-motion: reduce)`.** Wrap every transition and animation you add in one (precedent: `create-wizard.module.scss`).
6. **Test the narrowest case first.** When writing or reviewing styles, start at 320px and work upward.

### Common Patterns

**Stacked-to-horizontal layouts:**

```scss
.container {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-300);

  @include breakpoint(md) {
    flex-direction: row;
    gap: var(--spacing-400);
  }
}
```

**Single-to-multi-column grids:**

```scss
.grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--spacing-300);

  @include breakpoint(md) {
    grid-template-columns: repeat(2, 1fr);
  }

  @include breakpoint(lg) {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

**Touch-friendly tap targets:** interactive elements are at least 44×44px on mobile (`--min-touch-target`). Use padding, not text length, to reach it.

**Typography scales automatically.** `--font-size-1200`–`--font-size-1500` grow at `md` (`variables/typography.scss`). Use the `--font-size-*` custom properties — never raw `font-size` values.

**Spacing uses the numeric scale.** Use `--spacing-*` tokens (`--spacing-50` = 2px … `--spacing-1200` = 160px, plus `--spacing-page-sm|md|lg`) for all padding, margins and gaps. Gutters: `--spacing-400` mobile → `--spacing-600` at md → `--spacing-700` at lg; section gap `--spacing-700`; card padding `--spacing-400`.

### What to Avoid

- **Fixed widths** (`width: 800px`) — use `max-width` with percentage or viewport-relative fallbacks.
- **Hover-only interactions** — touch devices have no hover. Pair `:hover` with `:focus-visible`.
- **Overflow hidden without thought** — small screens clip content easily.
- **Desktop-first refactoring** — if existing code uses `max-width` queries, refactor it to mobile-first when you touch that file.
- **Hand-written vendor prefixes** — stylelint's `property-no-vendor-prefix` rejects them; Next's autoprefixer emits `-webkit-` variants.
- **Hardcoded chrome heights** — never 56 / 60 / 64 / 44px; use `--height-nav-top`, `--height-nav-bottom`, `--height-purchase-bar`, `--min-touch-target`.

## Design Token System

All visual values come from CSS custom properties defined in `src/styles/variables/`:

| File              | Tokens                                                                                                                                                                                             | Notes                                                                                                                                                                                                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `colors.scss`     | `--color-{primary,accent,surface,destructive,neutral}-100…900`, `--color-{success,warning,error,info}-{100,200,500,700}`, `--color-white`, `--surface-*`                                           | Backgrounds use the semantic surfaces: page `--surface-page`; cards, tiles, sheets `--surface-raised`; modals, menus, inputs, panels `--surface-overlay`; inset wells `--surface-sunken`; green bar `--surface-nav`; glass pill `--surface-nav-pill`. `--color-white` only for the toggle knob. |
| `spacing.scss`    | `--spacing-50…1200`, `--spacing-page-{sm,md,lg}`                                                                                                                                                   | 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 160px                                                                                                                                                                                                                                              |
| `typography.scss` | `--font-family-{sans,serif}`, `--font-size-100…1500`, `--font-weight-300…700`, `--line-height-100…500`, `--letter-spacing-100…500`                                                                 | 9px → 40px; `1200`–`1500` grow at `md`                                                                                                                                                                                                                                                          |
| `radius.scss`     | `--radius-100…800`, `--radius-circle`                                                                                                                                                              | 4, 6, 8, 10, 12, 16, 24, 999px, 50%                                                                                                                                                                                                                                                             |
| `shadows.scss`    | `--shadow-100…500`, `--shadow-sell`, `--shadow-focus-{primary,accent,error}`                                                                                                                       | Five elevations plus the Sell FAB glow and focus rings                                                                                                                                                                                                                                          |
| `animations.scss` | `--duration-100…500`, `--easing-{out,in,spring,linear}`, `--transition-{basic,smooth,bounce,color}`                                                                                                | Wrap motion in `prefers-reduced-motion: reduce`                                                                                                                                                                                                                                                 |
| `heights.scss`    | `--height-nav-top` (56px), `--height-nav-bottom` (60px), `--height-filter-strip`, `--height-btn-{lg,md,sm,xs}`, `--height-input(-sm)`, `--height-purchase-bar` (80px), `--min-touch-target` (44px) | Chrome and control heights                                                                                                                                                                                                                                                                      |
| `z-index.scss`    | `--z-100…1200`                                                                                                                                                                                     | See the tier table below                                                                                                                                                                                                                                                                        |

**Do not hardcode colors, spacing, font sizes, or shadows.** Always use the corresponding token. If a new value is needed, add it to the appropriate variables file first.

### Z-index tiers

| Tier                                                                  | Token                  |
| --------------------------------------------------------------------- | ---------------------- |
| page sticky bars (purchase, cart, wizard footer, compose, onboarding) | raw ≤ 100 (untouched)  |
| TopBar (sticky)                                                       | `--z-400`              |
| filter strip                                                          | `--z-500`              |
| BottomTabBar                                                          | `--z-600`              |
| sheet scrim / panel (BottomSheet, SearchOverlay, popovers)            | `--z-700` / `--z-800`  |
| modal scrim / panel (Modal, SlidePanel, wizard saving overlays)       | `--z-900` / `--z-1000` |
| toast                                                                 | `--z-1100`             |
| tooltip                                                               | `--z-1200`             |

### Shell insets

Defined in `globals.scss`; the app shell toggles them through body classes (`hasBottomBar`, `hasTopBar`, `hasTopBarDesktop`). They are `0px` in server HTML and on opt-out routes.

- `--shell-bottom-inset` — how far a fixed element must sit above the viewport bottom to clear the floating tab bar.
- `--shell-bottom-safe` — the safe-area padding a bottom-anchored element adds itself (`env(safe-area-inset-bottom)` when there is no pill, `0px` under it).
- `--shell-top-inset` — the sticky TopBar's height for top-anchored content (route-aware; the TopBar itself never reads it).
- `--shell-pill-clearance` — internal helper: pill height + 16px offset + 12px breathing room; consumers use `--shell-bottom-inset`.

Rules: in-flow content that must clear the pill uses `padding-bottom: var(--shell-bottom-inset)`; fixed/sticky bottom elements use `bottom: var(--shell-bottom-inset); padding-bottom: calc(<own padding> + var(--shell-bottom-safe))`; anything offset from the top uses `--shell-top-inset`. Before merging, run `grep -rlE 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -lnE '^\s*bottom: 0'` and make sure every hit pads with `--shell-bottom-safe`. Measured shells read `#shell-bottom-probe.offsetHeight` through `useAvailableHeight`.

## File Organization

- `globals.scss` — Imports all variables, mixins, and utilities; owns `.sr-only` and the shell inset rules. Imported once in the root layout. (The skip link is not global — `AppShell` owns it as a module class.)
- `mixins/breakpoints.scss` — The `breakpoint()` mixin. This is the only way to write media queries.
- `variables/` — Design tokens as CSS custom properties on `:root`.
- `utilities/` — Global styles for forms, tables, typography, and third-party overrides (Swiper).

Component styles live alongside their components as `*.module.scss` files, not in this directory.

````

Then: `pnpm exec prettier --write src/styles/CLAUDE.md`

- [ ] **Step 7: Verify**

```bash
pnpm exec stylelint 'src/styles/**/*.scss'                                   # clean
grep -c "shell-bottom-inset\|shell-bottom-safe\|shell-top-inset" src/styles/globals.scss   # >= 9
grep -n "surface-nav-pill" src/styles/variables/colors.scss                  # 1 hit
pnpm exec prettier --check src/styles src/features/shared/constants          # All matched files use Prettier code style!
pnpm typecheck                                                               # clean
````

- [ ] **Step 8: Commit**

```bash
git add src/styles src/features/shared/constants/dom-ids.ts
git commit -m "feat(styles): add shell inset tokens, z-tier table and DOM-id constants" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.2: `useIsMounted`, `useMediaQuery`; SlidePanel adopts `useMediaQuery` and the modal z/surface tokens

**Files:**

- Create: `src/features/shared/hooks/use-is-mounted.ts`, `src/features/shared/hooks/__tests__/use-is-mounted.test.tsx`
- Create: `src/features/shared/hooks/use-media-query.ts`, `src/features/shared/hooks/__tests__/use-media-query.test.tsx`
- Modify: `src/components/layout/slide-panel/index.tsx:3,17-31,36,115`
- Modify: `src/components/layout/slide-panel/slide-panel.module.scss:3-11,18-30`
- Create: `src/components/layout/slide-panel/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `MODAL_ROOT_ID` (Task 1.1).
- Produces: `export function useIsMounted(): boolean`; `export const LG_MEDIA_QUERY = '(min-width: 1024px)'`; `export function useMediaQuery(query: string): boolean` (server snapshot `false`).

- [ ] **Step 1: Write the failing tests**

`src/features/shared/hooks/__tests__/use-is-mounted.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { useIsMounted } from '../use-is-mounted';

function Probe() {
  const mounted = useIsMounted();
  return <span>{mounted ? 'mounted' : 'server'}</span>;
}

describe('useIsMounted', () => {
  it('returns true once rendered on the client', () => {
    const { result } = renderHook(() => useIsMounted());
    expect(result.current).toBe(true);
  });

  it('returns false for the server snapshot', () => {
    expect(renderToString(<Probe />)).toContain('server');
  });
});
```

`src/features/shared/hooks/__tests__/use-media-query.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useMediaQuery, LG_MEDIA_QUERY } from '../use-media-query';

type Listener = () => void;

function stubMatchMedia(initialMatches: boolean) {
  const listeners = new Set<Listener>();
  const mql = {
    matches: initialMatches,
    addEventListener: vi.fn((_type: string, cb: Listener) => listeners.add(cb)),
    removeEventListener: vi.fn((_type: string, cb: Listener) => listeners.delete(cb)),
  };
  const matchMedia = vi.fn(() => mql);
  vi.stubGlobal('matchMedia', matchMedia);
  return {
    matchMedia,
    mql,
    setMatches(next: boolean) {
      mql.matches = next;
      listeners.forEach((cb) => cb());
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useMediaQuery', () => {
  it('exports the lg breakpoint used by the shell', () => {
    expect(LG_MEDIA_QUERY).toBe('(min-width: 1024px)');
  });

  it('reports the current match for the query', () => {
    const { matchMedia } = stubMatchMedia(true);
    const { result } = renderHook(() => useMediaQuery(LG_MEDIA_QUERY));
    expect(result.current).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith(LG_MEDIA_QUERY);
  });

  it('re-renders when the media query changes', () => {
    const stub = stubMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery(LG_MEDIA_QUERY));
    expect(result.current).toBe(false);
    act(() => stub.setMatches(true));
    expect(result.current).toBe(true);
  });

  it('removes its change listener on unmount', () => {
    const { mql } = stubMatchMedia(false);
    const { unmount } = renderHook(() => useMediaQuery(LG_MEDIA_QUERY));
    unmount();
    expect(mql.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });
});
```

`src/components/layout/slide-panel/__tests__/index.test.tsx` (characterisation — guards the refactor):

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import SlidePanel from '../index';

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.body.style.overflow = '';
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderPanel(isOpen: boolean, onClose = vi.fn()) {
  return render(
    <SlidePanel isOpen={isOpen} onClose={onClose} ariaLabel="Filters">
      <p>Body</p>
    </SlidePanel>,
  );
}

describe('SlidePanel below lg', () => {
  beforeEach(() => stubMatchMedia(false));

  it('renders a modal dialog with the given label when open', () => {
    renderPanel(true);
    const dialog = screen.getByRole('dialog', { name: 'Filters' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Body')).toBeInTheDocument();
  });

  it('locks body scroll while open and releases it on close', () => {
    const { rerender } = renderPanel(true);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(
      <SlidePanel isOpen={false} onClose={vi.fn()} ariaLabel="Filters">
        <p>Body</p>
      </SlidePanel>,
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('calls onClose on Escape', () => {
    const onClose = vi.fn();
    renderPanel(true, onClose);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('SlidePanel at lg and up', () => {
  beforeEach(() => stubMatchMedia(true));

  it('renders children inline without a dialog when open', () => {
    renderPanel(true);
    expect(screen.getByText('Body')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    const { container } = renderPanel(false);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Body')).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/features/shared/hooks/__tests__ src/components/layout/slide-panel`
Expected: the two hook files FAIL with `Failed to resolve import "../use-is-mounted"` / `"../use-media-query"`; the slide-panel file PASSES already (characterisation) — keep it.

- [ ] **Step 3: Write the implementation**

`src/features/shared/hooks/use-is-mounted.ts`:

```ts
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

/**
 * `false` during SSR and hydration, `true` once the component has mounted on the client.
 * The Navbar/SideNav idiom, extracted: gate auth-, context- and storage-dependent markup behind it
 * (with a fixed-size placeholder) so server and client HTML always match.
 */
export function useIsMounted(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
```

`src/features/shared/hooks/use-media-query.ts`:

```ts
import { useCallback, useSyncExternalStore } from 'react';

/** The shell's "desktop" breakpoint — mirrors `@include breakpoint(lg)` in src/styles/mixins/breakpoints.scss. */
export const LG_MEDIA_QUERY = '(min-width: 1024px)';

const getServerSnapshot = () => false;

/**
 * Reactive `window.matchMedia(query).matches`; `false` on the server.
 * For event handlers and logic only — never to choose markup during render
 * (breakpoint-dependent markup is CSS-toggled; see src/styles/CLAUDE.md).
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query],
  );
  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
```

`src/components/layout/slide-panel/index.tsx` — line 3 becomes `import React, { useEffect, useRef, useCallback } from 'react';`; add after it:

```tsx
import { useMediaQuery, LG_MEDIA_QUERY } from '@/features/shared/hooks/use-media-query';
import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
```

Delete lines 17-31 (`LG_QUERY`, `subscribeToMediaQuery`, `getIsDesktop`, `getIsDesktopServer`). Replace line 36 with `const isDesktop = useMediaQuery(LG_MEDIA_QUERY);`. Replace line 115 `document.getElementById('modal-root')` with `document.getElementById(MODAL_ROOT_ID)`.

`src/components/layout/slide-panel/slide-panel.module.scss` — `.overlay` line 6 `z-index: 1000;` → `z-index: var(--z-900);`; `.panel` (lines 18-30) becomes:

```scss
.panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  max-width: var(--width-panel);
  z-index: var(--z-1000);
  background: var(--surface-overlay);
  overflow-y: auto;

  // full-height fixed panel: pads its own bottom for the home indicator (0 under the pill)
  padding-bottom: calc(var(--spacing-400) + var(--shell-bottom-safe));
  transform: translateX(100%);
  transition: transform 250ms ease;
  outline: none;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/features/shared/hooks/__tests__ src/components/layout/slide-panel`
Expected: PASS (11 tests)

- [ ] **Step 5: Lint + typecheck**

Run: `pnpm exec eslint src/features/shared/hooks src/components/layout/slide-panel && pnpm exec stylelint 'src/components/layout/slide-panel/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shared/hooks src/components/layout/slide-panel
git commit -m "feat(shared): add useIsMounted and useMediaQuery; SlidePanel uses shared hook and modal z-tier" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.3: `useAvailableHeight` subtracts the shell bottom probe

**Files:**

- Modify: `src/features/shared/hooks/use-available-height.ts:1-30` (full replacement)
- Create: `src/features/shared/hooks/__tests__/use-available-height.test.tsx`

**Interfaces:**

- Consumes: `SHELL_BOTTOM_PROBE_ID` (Task 1.1). Callers (`messages-page.tsx:43`, `thread-page.tsx:120`) keep the unchanged signature `useAvailableHeight<T>() → { ref, height }`.
- Produces: height = `innerHeight − top − (#shell-bottom-probe.offsetHeight ?? 0)`; re-measures on `resize` and `body.class` mutations.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, act, waitFor, cleanup } from '@testing-library/react';
import { useAvailableHeight } from '../use-available-height';
import { SHELL_BOTTOM_PROBE_ID } from '@/features/shared/constants/dom-ids';

function Shell() {
  const { ref, height } = useAvailableHeight();
  return <div ref={ref} data-testid="shell" style={{ height }} />;
}

let probe: HTMLDivElement | null = null;

function mountProbe(offsetHeight: number) {
  probe = document.createElement('div');
  probe.id = SHELL_BOTTOM_PROBE_ID;
  Object.defineProperty(probe, 'offsetHeight', { value: offsetHeight, configurable: true });
  document.body.appendChild(probe);
}

function setInnerHeight(value: number) {
  Object.defineProperty(window, 'innerHeight', { value, configurable: true, writable: true });
}

beforeEach(() => {
  cleanup();
  setInnerHeight(800);
  document.body.className = '';
});

afterEach(() => {
  probe?.remove();
  probe = null;
});

describe('useAvailableHeight', () => {
  it('measures innerHeight minus the element top when no probe exists', () => {
    render(<Shell />);
    expect(screen.getByTestId('shell').style.height).toBe('800px');
  });

  it('subtracts the shell bottom probe height', () => {
    mountProbe(88);
    render(<Shell />);
    expect(screen.getByTestId('shell').style.height).toBe('712px');
  });

  it('re-measures on window resize', () => {
    render(<Shell />);
    act(() => {
      setInnerHeight(600);
      window.dispatchEvent(new Event('resize'));
    });
    expect(screen.getByTestId('shell').style.height).toBe('600px');
  });

  it('re-measures when body classes change', async () => {
    mountProbe(0);
    render(<Shell />);
    expect(screen.getByTestId('shell').style.height).toBe('800px');
    Object.defineProperty(probe, 'offsetHeight', { value: 88, configurable: true });
    act(() => {
      document.body.classList.add('hasBottomBar');
    });
    await waitFor(() => expect(screen.getByTestId('shell').style.height).toBe('712px'));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shared/hooks/__tests__/use-available-height.test.tsx`
Expected: FAIL — `expected '800px' to be '712px'` (probe and body-class cases)

- [ ] **Step 3: Write the implementation** (full file)

```ts
import { useLayoutEffect, useRef, useState } from 'react';
import { SHELL_BOTTOM_PROBE_ID } from '@/features/shared/constants/dom-ids';

/**
 * Measures the viewport height available from a ref element's top edge down to the shell's bottom inset.
 * Returns a ref to attach to the container and a CSS height string ('100dvh' until measured).
 *
 * The bottom inset is read from `#shell-bottom-probe.offsetHeight` — a fixed, out-of-flow 1px element whose
 * height is `var(--shell-bottom-inset)` (rendered by AppShell from step 4; 0 until a probe exists). Reading the
 * resolved pixel height avoids parsing `calc()` token streams from computed custom properties.
 * Re-measures on window resize and whenever `body.class` changes (AppShell toggles `hasBottomBar` there).
 *
 * Usage:
 *   const { ref, height } = useAvailableHeight();
 *   <div ref={ref} style={{ height }}>...</div>
 */
export function useAvailableHeight<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState<string>('100dvh');

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const top = el.getBoundingClientRect().top;
      const probe = document.getElementById(SHELL_BOTTOM_PROBE_ID)?.offsetHeight ?? 0;
      setHeight(`${window.innerHeight - top - probe}px`);
    };

    update();
    window.addEventListener('resize', update);

    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    return () => {
      window.removeEventListener('resize', update);
      observer.disconnect();
    };
  }, []);

  return { ref, height };
}
```

- [ ] **Step 4: Run test to verify it passes** — `pnpm vitest run src/features/shared/hooks/__tests__/use-available-height.test.tsx` → PASS (4 tests)

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/features/shared/hooks && pnpm typecheck` → clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shared/hooks/use-available-height.ts src/features/shared/hooks/__tests__/use-available-height.test.tsx
git commit -m "feat(shared): useAvailableHeight subtracts the shell bottom probe and tracks body classes" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.4: `useRecentSearches` on `useSyncExternalStore` with a cached snapshot

**Files:**

- Modify: `src/features/listings/hooks/use-recent-searches.ts:1-57` (full replacement)
- Test: `git mv src/features/listings/hooks/__tests__/use-recent-searches.test.ts src/features/listings/hooks/__tests__/use-recent-searches.test.tsx` then append cases

**Interfaces:**

- Consumes: nothing new. Callers (`search-overlay/index.tsx:36`, `navbar/index.tsx:77`) keep `{ recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches }`.
- Produces: `RECENT_SEARCHES_STORAGE_KEY = 'nessi-recent-searches'`, `RECENT_SEARCHES_EVENT = 'nessi:recent-searches'`, `MAX_RECENT_SEARCHES = 5`, `useRecentSearches()` with a referentially stable `recentSearches`.

- [ ] **Step 1: Write the failing test** — after the rename, append inside `describe('useRecentSearches', …)`:

```ts
it('shares one list and the same array reference across hook instances', () => {
  const first = renderHook(() => useRecentSearches());
  const second = renderHook(() => useRecentSearches());
  act(() => first.result.current.addRecentSearch('shimano'));
  expect(second.result.current.recentSearches).toEqual(['shimano']);
  expect(second.result.current.recentSearches).toBe(first.result.current.recentSearches);
});

it('returns a stable reference across re-renders when nothing changed', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(['rod']));
  const { result, rerender } = renderHook(() => useRecentSearches());
  const before = result.current.recentSearches;
  rerender();
  expect(result.current.recentSearches).toBe(before);
});

it('re-reads when another tab writes (storage event)', () => {
  const { result } = renderHook(() => useRecentSearches());
  act(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['reel']));
    window.dispatchEvent(new Event('storage'));
  });
  expect(result.current.recentSearches).toEqual(['reel']);
});
```

Also add `cleanup();` as the first line of the existing `beforeEach` (import `cleanup` from `@testing-library/react`).

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/listings/hooks/__tests__/use-recent-searches.test.tsx`
Expected: FAIL — `expected [] to deeply equal [ 'shimano' ]` (second instance never updates) and the storage-event case.

- [ ] **Step 3: Write the implementation** (full file)

```ts
'use client';

import { useCallback, useSyncExternalStore } from 'react';

export const RECENT_SEARCHES_STORAGE_KEY = 'nessi-recent-searches';
/** Window CustomEvent fired after every write so every hook instance (overlay, combobox, landing) re-reads. */
export const RECENT_SEARCHES_EVENT = 'nessi:recent-searches';
export const MAX_RECENT_SEARCHES = 5;

const EMPTY: string[] = Object.freeze([]) as unknown as string[];

// Module-level snapshot cache: React requires getSnapshot to return the same reference until the store changes,
// so we re-parse only when the raw localStorage string differs from the last read.
let cachedRaw: string | null | undefined;
let cachedParsed: string[] = EMPTY;

function readRaw(): string | null {
  try {
    return localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parse(raw: string | null): string[] {
  if (!raw) return EMPTY;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    return parsed.filter((term): term is string => typeof term === 'string');
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): string[] {
  const raw = readRaw();
  if (raw === cachedRaw) return cachedParsed;
  cachedRaw = raw;
  cachedParsed = parse(raw);
  return cachedParsed;
}

function getServerSnapshot(): string[] {
  return EMPTY;
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(RECENT_SEARCHES_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(RECENT_SEARCHES_EVENT, onChange);
  };
}

function write(items: string[]) {
  try {
    if (items.length === 0) {
      localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    } else {
      localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Storage unavailable (private mode / quota) — subscribers simply keep the last snapshot
  }
  window.dispatchEvent(new CustomEvent(RECENT_SEARCHES_EVENT));
}

export function useRecentSearches() {
  const recentSearches = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const addRecentSearch = useCallback((term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    const filtered = getSnapshot().filter((t) => t.toLowerCase() !== trimmed.toLowerCase());
    write([trimmed, ...filtered].slice(0, MAX_RECENT_SEARCHES));
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    write(getSnapshot().filter((t) => t !== term));
  }, []);

  const clearRecentSearches = useCallback(() => {
    write([]);
  }, []);

  return { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches };
}
```

- [ ] **Step 4: Run test to verify it passes** — `pnpm vitest run src/features/listings/hooks/__tests__/use-recent-searches.test.tsx` → PASS (12 tests)

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/features/listings/hooks && pnpm typecheck` → clean

- [ ] **Step 6: Commit**

```bash
git add -A src/features/listings/hooks
git commit -m "refactor(listings): useRecentSearches on useSyncExternalStore with a shared cached snapshot" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.5: `useShopPermissions().isPending`

**Files:**

- Modify: `src/features/shops/hooks/use-shop-permissions.ts:15-32`
- Create: `src/features/shops/hooks/__tests__/use-shop-permissions.test.tsx`

**Interfaces:**

- Consumes: `getMyShopRole(shopId): Promise<ShopMember | null>` (`@/features/shops/services/shop:150`).
- Produces: `useShopPermissions(shopId) → { permissions, role, isLoading, isPending }` where `isPending = !!shopId && data === undefined && !isError`. Existing callers destructure only `permissions/role/isLoading` — unchanged.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useShopPermissions } from '../use-shop-permissions';

const getMyShopRole = vi.hoisted(() => vi.fn());

vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole }));

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

const editorRow = {
  shop_roles: {
    name: 'Editor',
    slug: 'editor',
    permissions: {
      listings: 'full',
      pricing: 'view',
      orders: 'none',
      messaging: 'view',
      shop_settings: 'none',
      members: 'none',
    },
  },
};

beforeEach(() => {
  cleanup();
  getMyShopRole.mockReset();
});

describe('useShopPermissions', () => {
  it('is pending before the role resolves and exposes the all-none defaults meanwhile', () => {
    getMyShopRole.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useShopPermissions('shop-1'), { wrapper: createWrapper() });
    expect(result.current.isPending).toBe(true);
    expect(result.current.permissions.messaging).toBe('none');
    expect(result.current.role).toBeNull();
  });

  it('stops pending once the role resolves and maps its permissions', async () => {
    getMyShopRole.mockResolvedValue(editorRow);
    const { result } = renderHook(() => useShopPermissions('shop-1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.role).toBe('editor');
    expect(result.current.permissions.listings).toBe('full');
  });

  it('stops pending when the member has no role (null data) and keeps the defaults', async () => {
    getMyShopRole.mockResolvedValue(null);
    const { result } = renderHook(() => useShopPermissions('shop-1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.role).toBeNull();
    expect(result.current.permissions.listings).toBe('none');
  });

  it('is never pending without a shopId and never fetches', () => {
    const { result } = renderHook(() => useShopPermissions(''), { wrapper: createWrapper() });
    expect(result.current.isPending).toBe(false);
    expect(getMyShopRole).not.toHaveBeenCalled();
  });

  it('stops pending when the request errors', async () => {
    getMyShopRole.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useShopPermissions('shop-1'), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.permissions.listings).toBe('none');
  });
});
```

- [ ] **Step 2: Run test to verify it fails** — `pnpm vitest run src/features/shops/hooks/__tests__/use-shop-permissions.test.tsx` → FAIL `expected undefined to be true`

- [ ] **Step 3: Write the implementation** — replace lines 15-32:

```ts
export function useShopPermissions(shopId: string) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['shops', shopId, 'my-permissions'],
    queryFn: () => getMyShopRole(shopId),
    enabled: !!shopId,
  });

  const permissions = useMemo<ShopPermissions>(() => {
    if (!data?.shop_roles?.permissions) return DEFAULT_PERMISSIONS;
    return data.shop_roles.permissions as ShopPermissions;
  }, [data]);

  const role = useMemo<string | null>(() => {
    return data?.shop_roles?.slug ?? null;
  }, [data]);

  // TanStack v5 `isLoading` is `isPending && isFetching`, which is false on the very first render before the
  // observer starts fetching — while `permissions` is already the all-'none' default. Gate UI on `isPending`.
  const isPending = !!shopId && data === undefined && !isError;

  return { permissions, role, isLoading, isPending };
}
```

- [ ] **Step 4: Run test to verify it passes** → PASS (5 tests)

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/features/shops/hooks && pnpm typecheck` → clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shops/hooks
git commit -m "feat(shops): expose isPending from useShopPermissions for shell and hub gating" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.6: `enabled` parameter on `useSellerOrders`, `useOrders`, `useWatchlist`, `useFollowing`, `useSellerListings`

**Files:**

- Modify: `src/features/orders/hooks/use-seller-orders.ts:4-9`, `src/features/orders/hooks/use-orders.ts:4-9`, `src/features/watchlist/hooks/use-watchlist.ts:5-10`, `src/features/follows/hooks/use-following.ts:5-10`, `src/features/listings/hooks/use-listings.ts:35-43`
- Create: `src/features/orders/hooks/__tests__/use-orders.test.tsx`, `src/features/listings/hooks/__tests__/use-seller-listings.test.tsx`

**Interfaces:**

- Consumes: services `getOrders`, `getSellerOrders(status?)` (`@/features/orders/services/order:4,10`), `getWatchedListings`, `getFollowing(targetType?)`, `getSellerListings(status?)`; `useContextStore` default export (`@/features/context/stores/context-store`).
- Produces: `useSellerOrders(status?, enabled = true)`, `useOrders(enabled = true)`, `useWatchlist(enabled = true)`, `useFollowing(targetType?, enabled = true)`, `useSellerListings(status?, enabled = true)`; keys unchanged. All existing callers pass no `enabled` → behaviour unchanged.

- [ ] **Step 1: Write the failing tests**

`src/features/orders/hooks/__tests__/use-orders.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useOrders } from '../use-orders';
import { useSellerOrders } from '../use-seller-orders';

const getOrders = vi.hoisted(() => vi.fn());
const getSellerOrders = vi.hoisted(() => vi.fn());

vi.mock('@/features/orders/services/order', () => ({ getOrders, getSellerOrders }));

function createHarness() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, Wrapper };
}

beforeEach(() => {
  cleanup();
  getOrders.mockReset();
  getSellerOrders.mockReset();
});

describe('useOrders', () => {
  it('fetches by default under ["orders"]', async () => {
    getOrders.mockResolvedValue([]);
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useOrders(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getOrders).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(['orders'])).toEqual([]);
  });

  it('does not fetch when enabled is false', () => {
    const { Wrapper } = createHarness();
    const { result } = renderHook(() => useOrders(false), { wrapper: Wrapper });
    expect(getOrders).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useSellerOrders', () => {
  it('fetches by default under ["orders", "seller", status]', async () => {
    getSellerOrders.mockResolvedValue([]);
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerOrders('paid'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getSellerOrders).toHaveBeenCalledWith('paid');
    expect(queryClient.getQueryData(['orders', 'seller', 'paid'])).toEqual([]);
  });

  it('does not fetch when enabled is false', () => {
    const { Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerOrders(undefined, false), { wrapper: Wrapper });
    expect(getSellerOrders).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });
});
```

`src/features/listings/hooks/__tests__/use-seller-listings.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { useSellerListings } from '../use-listings';

const getSellerListings = vi.hoisted(() => vi.fn());

vi.mock('@/features/listings/services/listing', () => ({ getSellerListings }));

function createHarness() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, Wrapper };
}

beforeEach(() => {
  cleanup();
  getSellerListings.mockReset();
  useContextStore.getState().reset();
});

describe('useSellerListings', () => {
  it('keys by the member context by default', async () => {
    getSellerListings.mockResolvedValue([]);
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerListings(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData(['listings', 'seller', 'member', undefined])).toEqual([]);
  });

  it('keys by the active shop in shop context', async () => {
    getSellerListings.mockResolvedValue([]);
    useContextStore.setState({ activeContext: { type: 'shop', shopId: 'shop-1' } });
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerListings('active'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getSellerListings).toHaveBeenCalledWith('active');
    expect(queryClient.getQueryData(['listings', 'seller', 'shop:shop-1', 'active'])).toEqual([]);
  });

  it('does not fetch when enabled is false', () => {
    const { Wrapper } = createHarness();
    const { result } = renderHook(() => useSellerListings(undefined, false), { wrapper: Wrapper });
    expect(getSellerListings).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail** — `pnpm vitest run src/features/orders/hooks src/features/listings/hooks/__tests__/use-seller-listings.test.tsx` → FAIL `expected "vi.fn()" to not be called at all` / `expected 'fetching' to be 'idle'`

- [ ] **Step 3: Write the implementation**

`use-seller-orders.ts` lines 4-9:

```ts
export function useSellerOrders(status?: string, enabled = true) {
  return useQuery({
    queryKey: ['orders', 'seller', status],
    queryFn: () => getSellerOrders(status),
    enabled,
  });
}
```

`use-orders.ts` lines 4-9:

```ts
export function useOrders(enabled = true) {
  return useQuery({
    queryKey: ['orders'],
    queryFn: getOrders,
    enabled,
  });
}
```

`use-watchlist.ts` lines 5-10:

```ts
export function useWatchlist(enabled = true) {
  return useQuery<WatchedListing[]>({
    queryKey: ['watchlist'],
    queryFn: getWatchedListings,
    enabled,
  });
}
```

`use-following.ts` lines 5-10:

```ts
export function useFollowing(targetType?: FollowTargetType, enabled = true) {
  return useQuery({
    queryKey: ['follows', 'following', targetType],
    queryFn: () => getFollowing(targetType),
    enabled,
  });
}
```

`use-listings.ts` lines 35-43:

```ts
export function useSellerListings(status?: string, enabled = true) {
  const activeContext = useContextStore.use.activeContext();
  const contextKey = activeContext.type === 'shop' ? `shop:${activeContext.shopId}` : 'member';

  return useQuery({
    queryKey: ['listings', 'seller', contextKey, status],
    queryFn: () => getSellerListings(status),
    enabled,
  });
}
```

- [ ] **Step 4: Run tests to verify they pass** → PASS (7 tests)

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/features/orders/hooks src/features/watchlist/hooks src/features/follows/hooks src/features/listings/hooks && pnpm typecheck` → clean

- [ ] **Step 6: Commit**

```bash
git add src/features/orders/hooks src/features/watchlist/hooks src/features/follows/hooks src/features/listings/hooks
git commit -m "feat(hooks): add trailing enabled parameter to seller/buyer orders, watchlist, following and seller listings" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.7: Notifications constants and `useNotifications(limit, enabled)` on `['notifications','list',limit]`

**Files:**

- Create: `src/features/notifications/constants.ts`
- Modify: `src/features/notifications/hooks/use-notifications.ts:1-9` (full replacement)
- Create: `src/features/notifications/hooks/__tests__/use-notifications.test.tsx`

**Interfaces:**

- Consumes: `getNotifications(limit?, offset?)` (`@/features/notifications/services/notifications`).
- Produces: `NOTIFICATIONS_PAGE_SIZE = 20`, `NOTIFICATIONS_MAX = 100`, `NOTIFICATIONS_LIST_KEY_PREFIX = ['notifications','list'] as const`, `NOTIFICATIONS_UNREAD_KEY = ['notifications','unread-count'] as const`, `notificationsListKey(limit): readonly ['notifications','list',number]`, `useNotifications(limit = NOTIFICATIONS_PAGE_SIZE, enabled = true)`. The bell panel (`notification-panel/index.tsx:42`, `useNotifications()`) now caches under `['notifications','list',20]`; realtime `invalidateQueries(['notifications'])` still matches by prefix.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useNotifications } from '../use-notifications';
import { NOTIFICATIONS_MAX, notificationsListKey } from '@/features/notifications/constants';

const getNotifications = vi.hoisted(() => vi.fn());

vi.mock('@/features/notifications/services/notifications', () => ({ getNotifications }));

function createHarness() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, Wrapper };
}

beforeEach(() => {
  cleanup();
  getNotifications.mockReset();
});

describe('useNotifications', () => {
  it('caches under ["notifications", "list", limit] and requests that limit', async () => {
    getNotifications.mockResolvedValue({ notifications: [], total: 0 });
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useNotifications(), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getNotifications).toHaveBeenCalledWith(20);
    expect(queryClient.getQueryData(['notifications', 'list', 20])).toEqual({
      notifications: [],
      total: 0,
    });
  });

  it('clamps the limit to NOTIFICATIONS_MAX in both the key and the request', async () => {
    getNotifications.mockResolvedValue({ notifications: [], total: 0 });
    const { queryClient, Wrapper } = createHarness();
    const { result } = renderHook(() => useNotifications(500), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getNotifications).toHaveBeenCalledWith(NOTIFICATIONS_MAX);
    expect(queryClient.getQueryData(['notifications', 'list', 100])).toBeDefined();
  });

  it('does not fetch when disabled', () => {
    const { Wrapper } = createHarness();
    const { result } = renderHook(() => useNotifications(20, false), { wrapper: Wrapper });
    expect(getNotifications).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('notificationsListKey clamps too', () => {
    expect(notificationsListKey(250)).toEqual(['notifications', 'list', 100]);
    expect(notificationsListKey(40)).toEqual(['notifications', 'list', 40]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails** — `pnpm vitest run src/features/notifications/hooks/__tests__/use-notifications.test.tsx` → FAIL `Failed to resolve import "@/features/notifications/constants"`

- [ ] **Step 3: Write the implementation**

`src/features/notifications/constants.ts`:

```ts
export const NOTIFICATIONS_PAGE_SIZE = 20;
/** Hard cap of GET /api/notifications — the route clamps `limit` to 100 (src/app/api/notifications/route.ts). */
export const NOTIFICATIONS_MAX = 100;
/** Prefix of every list entry — the mark-read hooks patch all of them with `setQueriesData`. */
export const NOTIFICATIONS_LIST_KEY_PREFIX = ['notifications', 'list'] as const;
export const NOTIFICATIONS_UNREAD_KEY = ['notifications', 'unread-count'] as const;

/** `['notifications', 'list', limit]` with `limit` clamped to NOTIFICATIONS_MAX. */
export function notificationsListKey(limit: number): readonly ['notifications', 'list', number] {
  return [...NOTIFICATIONS_LIST_KEY_PREFIX, Math.min(limit, NOTIFICATIONS_MAX)] as const;
}
```

`src/features/notifications/hooks/use-notifications.ts`:

```ts
import { useQuery } from '@tanstack/react-query';
import { getNotifications } from '@/features/notifications/services/notifications';
import {
  NOTIFICATIONS_MAX,
  NOTIFICATIONS_PAGE_SIZE,
  notificationsListKey,
} from '@/features/notifications/constants';

/**
 * Latest `limit` notifications from offset 0. Key: ['notifications', 'list', limit] — one entry per limit, each
 * holding a full NotificationsResponse so the mark-read hooks can patch every entry by prefix.
 */
export function useNotifications(limit = NOTIFICATIONS_PAGE_SIZE, enabled = true) {
  const clampedLimit = Math.min(limit, NOTIFICATIONS_MAX);
  return useQuery({
    queryKey: notificationsListKey(clampedLimit),
    queryFn: () => getNotifications(clampedLimit),
    enabled,
  });
}
```

- [ ] **Step 4: Run test to verify it passes** → PASS (4 tests)

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/features/notifications && pnpm typecheck` → clean

- [ ] **Step 6: Commit**

```bash
git add src/features/notifications/constants.ts src/features/notifications/hooks
git commit -m "feat(notifications): list key ['notifications','list',limit], page-size constants and enabled param" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.8: Mark-read hooks patch every list entry by prefix

**Files:**

- Modify: `src/features/notifications/hooks/use-mark-all-notifications-read.ts:1-45` (full replacement)
- Modify: `src/features/notifications/hooks/use-mark-notification-read.ts:1-50` (full replacement)
- Create: `src/features/notifications/hooks/__tests__/use-mark-all-notifications-read.test.tsx`
- Create: `src/features/notifications/hooks/__tests__/use-mark-notification-read.test.tsx`

**Interfaces:**

- Consumes: `NOTIFICATIONS_LIST_KEY_PREFIX`, `NOTIFICATIONS_UNREAD_KEY`, `notificationsListKey` (Task 1.7); services `markAsRead(notificationId: string): Promise<{ success: boolean }>` and `markAllAsRead(): Promise<{ success: boolean }>` (`@/features/notifications/services/notifications`); types `Notification { id; user_id; type: NotificationType; title: string | null; body: string | null; data: Record<string, unknown> | null; link: string | null; is_read: boolean; created_at: string }` and `NotificationsResponse { notifications: Notification[]; total: number }` (`@/features/notifications/types/notification`).
- Produces: unchanged hook names/signatures — `useMarkAllNotificationsRead(): UseMutationResult<{ success: boolean }, Error, void>` and `useMarkNotificationRead(): UseMutationResult<{ success: boolean }, Error, string>` (callers: `notification-panel/index.tsx:43` calls `markAllRead.mutate()`, `notification-item/index.tsx:31` destructures `{ mutate: markAsRead }` and calls `markAsRead(id)`). Both hooks optimistically `setQueriesData` on the `['notifications','list']` prefix, snapshot with `getQueriesData`, roll back per `[key, data]` pair on error, cancel and invalidate on the `['notifications']` prefix (which also covers `['notifications','unread-count']`).

- [ ] **Step 1: Write the failing tests**

`src/features/notifications/hooks/__tests__/use-mark-all-notifications-read.test.tsx` (full file):

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useMarkAllNotificationsRead } from '../use-mark-all-notifications-read';
import { notificationsListKey, NOTIFICATIONS_UNREAD_KEY } from '@/features/notifications/constants';
import type {
  Notification,
  NotificationsResponse,
} from '@/features/notifications/types/notification';

const markAllAsRead = vi.hoisted(() => vi.fn());

vi.mock('@/features/notifications/services/notifications', () => ({ markAllAsRead }));

function makeNotification(id: string): Notification {
  return {
    id,
    user_id: 'user-1',
    type: 'new_message',
    title: 'New message',
    body: null,
    data: null,
    link: null,
    is_read: false,
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

// Two list entries with different limits (the bell panel's 20 and a paged 40) plus the unread count —
// the hooks must patch and restore every one of them, not just a single literal key.
function seed(queryClient: QueryClient) {
  const twenty: NotificationsResponse = {
    notifications: [makeNotification('a'), makeNotification('b')],
    total: 2,
  };
  const forty: NotificationsResponse = {
    notifications: [makeNotification('a'), makeNotification('b'), makeNotification('c')],
    total: 3,
  };
  queryClient.setQueryData(notificationsListKey(20), twenty);
  queryClient.setQueryData(notificationsListKey(40), forty);
  queryClient.setQueryData(NOTIFICATIONS_UNREAD_KEY, { count: 3 });
}

function readFlags(queryClient: QueryClient, limit: number) {
  const entry = queryClient.getQueryData<NotificationsResponse>(notificationsListKey(limit));
  return entry?.notifications.map((n) => n.is_read);
}

function createHarness() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, Wrapper };
}

beforeEach(() => {
  cleanup();
  markAllAsRead.mockReset();
});

describe('useMarkAllNotificationsRead', () => {
  it('optimistically marks every list entry read and zeroes the unread count', async () => {
    markAllAsRead.mockReturnValue(new Promise(() => {}));
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    const { result } = renderHook(() => useMarkAllNotificationsRead(), { wrapper: Wrapper });

    act(() => result.current.mutate());

    await waitFor(() => expect(readFlags(queryClient, 20)).toEqual([true, true]));
    expect(readFlags(queryClient, 40)).toEqual([true, true, true]);
    expect(queryClient.getQueryData(NOTIFICATIONS_UNREAD_KEY)).toEqual({ count: 0 });
  });

  it('restores every list entry and the count when the request fails', async () => {
    markAllAsRead.mockRejectedValue(new Error('boom'));
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    const { result } = renderHook(() => useMarkAllNotificationsRead(), { wrapper: Wrapper });

    act(() => result.current.mutate());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(readFlags(queryClient, 20)).toEqual([false, false]);
    expect(readFlags(queryClient, 40)).toEqual([false, false, false]);
    expect(queryClient.getQueryData(NOTIFICATIONS_UNREAD_KEY)).toEqual({ count: 3 });
  });

  it('invalidates the ["notifications"] prefix when settled', async () => {
    markAllAsRead.mockResolvedValue({ success: true });
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useMarkAllNotificationsRead(), { wrapper: Wrapper });

    act(() => result.current.mutate());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
  });
});
```

`src/features/notifications/hooks/__tests__/use-mark-notification-read.test.tsx` (full file):

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useMarkNotificationRead } from '../use-mark-notification-read';
import { notificationsListKey, NOTIFICATIONS_UNREAD_KEY } from '@/features/notifications/constants';
import type {
  Notification,
  NotificationsResponse,
} from '@/features/notifications/types/notification';

const markAsRead = vi.hoisted(() => vi.fn());

vi.mock('@/features/notifications/services/notifications', () => ({ markAsRead }));

function makeNotification(id: string): Notification {
  return {
    id,
    user_id: 'user-1',
    type: 'new_message',
    title: 'New message',
    body: null,
    data: null,
    link: null,
    is_read: false,
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

// Two list entries with different limits (the bell panel's 20 and a paged 40) plus the unread count —
// the hook must patch and restore every one of them, not just a single literal key.
function seed(queryClient: QueryClient) {
  const twenty: NotificationsResponse = {
    notifications: [makeNotification('a'), makeNotification('b')],
    total: 2,
  };
  const forty: NotificationsResponse = {
    notifications: [makeNotification('a'), makeNotification('b'), makeNotification('c')],
    total: 3,
  };
  queryClient.setQueryData(notificationsListKey(20), twenty);
  queryClient.setQueryData(notificationsListKey(40), forty);
  queryClient.setQueryData(NOTIFICATIONS_UNREAD_KEY, { count: 3 });
}

function readFlags(queryClient: QueryClient, limit: number) {
  const entry = queryClient.getQueryData<NotificationsResponse>(notificationsListKey(limit));
  return entry?.notifications.map((n) => n.is_read);
}

function createHarness() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return { queryClient, Wrapper };
}

beforeEach(() => {
  cleanup();
  markAsRead.mockReset();
});

describe('useMarkNotificationRead', () => {
  it('optimistically marks the one notification read in every list entry and decrements the count', async () => {
    markAsRead.mockReturnValue(new Promise(() => {}));
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: Wrapper });

    act(() => result.current.mutate('a'));

    await waitFor(() => expect(readFlags(queryClient, 20)).toEqual([true, false]));
    expect(readFlags(queryClient, 40)).toEqual([true, false, false]);
    expect(queryClient.getQueryData(NOTIFICATIONS_UNREAD_KEY)).toEqual({ count: 2 });
    expect(markAsRead).toHaveBeenCalledWith('a');
  });

  it('never drives the unread count below zero', async () => {
    markAsRead.mockReturnValue(new Promise(() => {}));
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    queryClient.setQueryData(NOTIFICATIONS_UNREAD_KEY, { count: 0 });
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: Wrapper });

    act(() => result.current.mutate('a'));

    await waitFor(() => expect(readFlags(queryClient, 20)).toEqual([true, false]));
    expect(queryClient.getQueryData(NOTIFICATIONS_UNREAD_KEY)).toEqual({ count: 0 });
  });

  it('restores every list entry and the count when the request fails', async () => {
    markAsRead.mockRejectedValue(new Error('boom'));
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: Wrapper });

    act(() => result.current.mutate('a'));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(readFlags(queryClient, 20)).toEqual([false, false]);
    expect(readFlags(queryClient, 40)).toEqual([false, false, false]);
    expect(queryClient.getQueryData(NOTIFICATIONS_UNREAD_KEY)).toEqual({ count: 3 });
  });

  it('invalidates the ["notifications"] prefix when settled', async () => {
    markAsRead.mockResolvedValue({ success: true });
    const { queryClient, Wrapper } = createHarness();
    seed(queryClient);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useMarkNotificationRead(), { wrapper: Wrapper });

    act(() => result.current.mutate('b'));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/features/notifications/hooks/__tests__`
Expected: `use-notifications.test.tsx` PASSES (Task 1.7). In each new file the optimistic and rollback cases FAIL with a `waitFor` timeout — `expected [ false, false ] to deeply equal [ true, true ]` (mark-all) and `expected [ false, false ] to deeply equal [ true, false ]` (mark-one) — because the current hooks write to the literal `['notifications']` key, which is not `['notifications','list',20]`. The "invalidates the prefix" case in each file already passes (the current code calls `invalidateQueries({ queryKey: ['notifications'] })` too); that is expected.

- [ ] **Step 3: Write the implementation**

`src/features/notifications/hooks/use-mark-all-notifications-read.ts` (full file):

```ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markAllAsRead } from '@/features/notifications/services/notifications';
import {
  NOTIFICATIONS_LIST_KEY_PREFIX,
  NOTIFICATIONS_UNREAD_KEY,
} from '@/features/notifications/constants';
import type { NotificationsResponse } from '@/features/notifications/types/notification';

// Covers every notifications entry — list pages AND ['notifications', 'unread-count'] — by prefix.
const NOTIFICATIONS_PREFIX = ['notifications'] as const;

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => markAllAsRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_PREFIX });

      // Snapshot every list entry (['notifications','list',<limit>]) so each can be restored on error
      const previousLists = queryClient.getQueriesData<NotificationsResponse>({
        queryKey: NOTIFICATIONS_LIST_KEY_PREFIX,
      });
      const previousCount = queryClient.getQueryData<{ count: number }>(NOTIFICATIONS_UNREAD_KEY);

      queryClient.setQueriesData<NotificationsResponse>(
        { queryKey: NOTIFICATIONS_LIST_KEY_PREFIX },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            notifications: old.notifications.map((n) => ({ ...n, is_read: true })),
          };
        },
      );

      queryClient.setQueryData<{ count: number }>(NOTIFICATIONS_UNREAD_KEY, () => ({ count: 0 }));

      return { previousLists, previousCount };
    },
    onError: (_error, _vars, context) => {
      context?.previousLists.forEach(([key, data]) => {
        if (data !== undefined) queryClient.setQueryData(key, data);
      });
      if (context?.previousCount !== undefined) {
        queryClient.setQueryData(NOTIFICATIONS_UNREAD_KEY, context.previousCount);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_PREFIX });
    },
  });
}
```

`src/features/notifications/hooks/use-mark-notification-read.ts` (full file):

```ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markAsRead } from '@/features/notifications/services/notifications';
import {
  NOTIFICATIONS_LIST_KEY_PREFIX,
  NOTIFICATIONS_UNREAD_KEY,
} from '@/features/notifications/constants';
import type { NotificationsResponse } from '@/features/notifications/types/notification';

// Covers every notifications entry — list pages AND ['notifications', 'unread-count'] — by prefix.
const NOTIFICATIONS_PREFIX = ['notifications'] as const;

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (notificationId: string) => markAsRead(notificationId),
    onMutate: async (notificationId: string) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_PREFIX });

      // Snapshot every list entry (['notifications','list',<limit>]) so each can be restored on error
      const previousLists = queryClient.getQueriesData<NotificationsResponse>({
        queryKey: NOTIFICATIONS_LIST_KEY_PREFIX,
      });
      const previousCount = queryClient.getQueryData<{ count: number }>(NOTIFICATIONS_UNREAD_KEY);

      queryClient.setQueriesData<NotificationsResponse>(
        { queryKey: NOTIFICATIONS_LIST_KEY_PREFIX },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            notifications: old.notifications.map((n) =>
              n.id === notificationId ? { ...n, is_read: true } : n,
            ),
          };
        },
      );

      queryClient.setQueryData<{ count: number }>(NOTIFICATIONS_UNREAD_KEY, (old) => {
        if (!old) return old;
        return { count: Math.max(0, old.count - 1) };
      });

      return { previousLists, previousCount };
    },
    onError: (_error, _notificationId, context) => {
      context?.previousLists.forEach(([key, data]) => {
        if (data !== undefined) queryClient.setQueryData(key, data);
      });
      if (context?.previousCount !== undefined) {
        queryClient.setQueryData(NOTIFICATIONS_UNREAD_KEY, context.previousCount);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_PREFIX });
    },
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/features/notifications`
Expected: PASS — 11 tests across three files (`use-notifications` 4, `use-mark-all-notifications-read` 3, `use-mark-notification-read` 4); there are no other test files under `src/features/notifications` today.

- [ ] **Step 5: Lint + typecheck**

Run: `pnpm exec eslint src/features/notifications && pnpm exec prettier --check src/features/notifications && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/notifications/hooks
git commit -m "fix(notifications): mark-read hooks patch and roll back every ['notifications','list',*] entry" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.9: Modal — `returnFocusTo`, overflow reset, mobile fit, modal z-tier

**Files:**

- Modify: `src/components/layout/modal/index.tsx:1-119` (full replacement)
- Modify: `src/components/layout/modal/modal.module.scss:1-19`
- Create: `src/components/layout/modal/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `MODAL_ROOT_ID`.
- Produces: `ModalProps` gains `returnFocusTo?: HTMLElement | null`; on close focus goes to `returnFocusTo ?? triggerRef.current`; `document.body.style.overflow` is `''` after close/unmount (was `'auto'`).

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import Modal from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.body.style.overflow = '';
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

function renderModal(isOpen: boolean, extra: { returnFocusTo?: HTMLElement | null } = {}) {
  return render(
    <Modal isOpen={isOpen} onClose={vi.fn()} ariaLabel="Confirm" {...extra}>
      <p>Body</p>
    </Modal>,
  );
}

describe('Modal', () => {
  it('renders a modal dialog named by ariaLabel', () => {
    renderModal(true);
    const dialog = screen.getByRole('dialog', { name: 'Confirm' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Body')).toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    renderModal(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('calls onClose from the close button and on Escape', () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} ariaLabel="Confirm">
        <p>Body</p>
      </Modal>,
    );
    fireEvent.click(screen.getByRole('button', { name: /close dialog/i }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('locks body scroll while open and restores it to an empty string on close', () => {
    const { rerender } = renderModal(true);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(
      <Modal isOpen={false} onClose={vi.fn()} ariaLabel="Confirm">
        <p>Body</p>
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('restores body scroll when unmounted while open', () => {
    const { unmount } = renderModal(true);
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('');
  });

  it('focuses returnFocusTo when it closes', () => {
    const target = document.createElement('button');
    document.body.appendChild(target);
    const { rerender } = renderModal(true, { returnFocusTo: target });
    rerender(
      <Modal isOpen={false} onClose={vi.fn()} ariaLabel="Confirm" returnFocusTo={target}>
        <p>Body</p>
      </Modal>,
    );
    expect(target).toHaveFocus();
    target.remove();
  });

  it('falls back to the element that was focused when it opened', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const { rerender } = renderModal(true);
    rerender(
      <Modal isOpen={false} onClose={vi.fn()} ariaLabel="Confirm">
        <p>Body</p>
      </Modal>,
    );
    expect(opener).toHaveFocus();
    opener.remove();
  });

  it('does not steal focus when mounted closed with a returnFocusTo', () => {
    const target = document.createElement('button');
    document.body.appendChild(target);
    renderModal(false, { returnFocusTo: target });
    expect(target).not.toHaveFocus();
    target.remove();
  });
});
```

- [ ] **Step 2: Run test to verify it fails** — `pnpm vitest run src/components/layout/modal` → FAIL `expected 'auto' to be ''` and `expected <button> to have focus` (returnFocusTo)

- [ ] **Step 3: Write the implementation**

`index.tsx` (full):

```tsx
import React, { useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { HiOutlineX } from 'react-icons/hi';
import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
import styles from './modal.module.scss';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  /** Element to focus when the modal closes; defaults to whatever was focused when it opened. */
  returnFocusTo?: HTMLElement | null;
}

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  children,
  ariaLabelledBy,
  ariaLabel,
  returnFocusTo,
}) => {
  const modalRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  // Remember the opener and move focus into the dialog
  useEffect(() => {
    if (!isOpen) return;
    wasOpenRef.current = true;
    triggerRef.current = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => modalRef.current?.focus());
  }, [isOpen]);

  // Restore focus on close — an explicit returnFocusTo wins over the captured opener
  useEffect(() => {
    if (isOpen || !wasOpenRef.current) return;
    wasOpenRef.current = false;
    const target = returnFocusTo ?? triggerRef.current;
    triggerRef.current = null;
    target?.focus();
  }, [isOpen, returnFocusTo]);

  // Handle Escape key and focus trap
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll(FOCUSABLE_SELECTOR);
        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Close on click outside
  const handleClickOutside = useCallback(
    (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose();
      }
    },
    [onClose],
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen, handleClickOutside]);

  // Lock body scroll while open; always restore '' (never 'auto') on close or unmount
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const portalTarget = document.getElementById(MODAL_ROOT_ID);
  if (!portalTarget) return null;

  return ReactDOM.createPortal(
    <div className={styles.modalOverlay}>
      <div
        className={styles.modalContent}
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        aria-label={!ariaLabelledBy ? ariaLabel || 'Dialog' : undefined}
      >
        <button className={styles.closeButton} onClick={onClose} aria-label="Close dialog">
          <HiOutlineX aria-hidden="true" />
        </button>
        {children}
      </div>
    </div>,
    portalTarget,
  );
};

export default Modal;
```

`modal.module.scss` lines 1-19 become (`.closeButton` unchanged):

```scss
.modalOverlay {
  position: fixed;
  inset: 0;
  z-index: var(--z-900);
  display: flex;
  justify-content: center;
  align-items: center;
  background: rgb(0 0 0 / 50%);
}

.modalContent {
  position: relative;
  z-index: var(--z-1000);
  width: 100%;
  max-width: min(var(--width-modal), calc(100vw - var(--spacing-600)));
  max-height: calc(100dvh - 2 * var(--spacing-400));
  overflow-y: auto;
  padding: var(--spacing-600);
  padding-bottom: calc(var(--spacing-600) + var(--shell-bottom-safe));
  background: var(--surface-overlay);
  border-radius: var(--radius-600);
  box-shadow: var(--shadow-500);
}
```

- [ ] **Step 4: Run test to verify it passes** → PASS (8 tests)

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/components/layout/modal && pnpm exec stylelint 'src/components/layout/modal/*.scss' && pnpm typecheck` → clean

- [ ] **Step 6: Commit**

```bash
git add src/components/layout/modal
git commit -m "feat(modal): returnFocusTo, clean overflow reset, mobile fit, --surface-overlay and modal z-tier" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.10: BottomSheet — Close button, `initialFocusRef`, `inert` + hidden when closed, sheet z-tier

**Files:**

- Modify: `src/components/layout/bottom-sheet/index.tsx:1-139` (full replacement)
- Modify: `src/components/layout/bottom-sheet/bottom-sheet.module.scss:1-126` (full replacement)
- Modify: `src/components/layout/bottom-sheet/__tests__/index.test.tsx:1-78` (replace `beforeEach`, append cases)

**Interfaces:**

- Consumes: `MODAL_ROOT_ID`; `--shell-bottom-safe`, `--min-touch-target`.
- Produces: `BottomSheetProps` gains `initialFocusRef?: React.RefObject<HTMLElement | null>`; closed dialog carries `inert`; header has `<button aria-label="Close">`; children stay mounted. Consumers (`flags/components/flag-bottom-sheet`, showcase) need no change.

- [ ] **Step 1: Write the failing test** — replace lines 1-15 with:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { useRef } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import BottomSheet from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.body.style.overflow = '';
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});
```

and append inside `describe('BottomSheet', …)`:

```tsx
it('renders a named Close button that calls onClose', () => {
  const onClose = vi.fn();
  render(
    <BottomSheet title="Test" isOpen onClose={onClose}>
      <p>Content</p>
    </BottomSheet>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('marks the closed sheet inert and removes its controls from the accessibility tree', () => {
  render(
    <BottomSheet title="Test" isOpen={false} onClose={vi.fn()}>
      <button type="button">Inside</button>
    </BottomSheet>,
  );
  const dialog = screen.getByRole('dialog', { hidden: true });
  expect(dialog).toHaveAttribute('inert');
  expect(screen.queryByRole('button', { name: 'Inside' })).not.toBeInTheDocument();
});

it('keeps children mounted while closed so consumer form state survives', () => {
  render(
    <BottomSheet title="Test" isOpen={false} onClose={vi.fn()}>
      <input defaultValue="draft" aria-label="Note" />
    </BottomSheet>,
  );
  expect(document.querySelector('input')).toHaveValue('draft');
});

it('is not inert while open', () => {
  render(
    <BottomSheet title="Test" isOpen onClose={vi.fn()}>
      <p>Content</p>
    </BottomSheet>,
  );
  expect(screen.getByRole('dialog')).not.toHaveAttribute('inert');
});

it('focuses initialFocusRef on open instead of the container', async () => {
  function Harness() {
    const firstRef = useRef<HTMLButtonElement>(null);
    return (
      <BottomSheet title="Sign in" isOpen onClose={() => {}} initialFocusRef={firstRef}>
        <button type="button" ref={firstRef}>
          First action
        </button>
      </BottomSheet>
    );
  }
  render(<Harness />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'First action' })).toHaveFocus());
});
```

- [ ] **Step 2: Run test to verify it fails** — `pnpm vitest run src/components/layout/bottom-sheet` → FAIL `Unable to find an accessible element with the role "button" and name "Close"`, `expected <div> to have attribute "inert"`

- [ ] **Step 3: Write the implementation**

`index.tsx` — relative to the current file: add `import { HiOutlineX } from 'react-icons/hi';` and `import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';` after line 4; add to `BottomSheetProps` (after `className?: string;`):

```tsx
  /** Focused on open instead of the sheet container (e.g. the first action button). */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
```

destructure `initialFocusRef,` after `className,` (line 30); replace the open effect (lines 36-41) with:

```tsx
useEffect(() => {
  if (isOpen) {
    triggerRef.current = document.activeElement as HTMLElement;
    requestAnimationFrame(() => (initialFocusRef?.current ?? sheetRef.current)?.focus());
  }
}, [isOpen, initialFocusRef]);
```

line 102 → `? (document.getElementById(MODAL_ROOT_ID) ?? document.body)`; add `inert={!isOpen}` to the `role="dialog"` div (after `tabIndex={-1}`, line 118); replace the header (lines 122-126) with:

```tsx
<div className={styles.header}>
  <h2 id={titleId} className={styles.title}>
    {title}
  </h2>
  <button type="button" className={styles.closeButton} onClick={onClose} aria-label="Close">
    <HiOutlineX aria-hidden="true" />
  </button>
</div>
```

`bottom-sheet.module.scss` (full):

```scss
@use '@/styles/mixins/breakpoints' as *;

.scrim {
  position: fixed;
  inset: 0;
  background: transparent;
  z-index: var(--z-700);
  pointer-events: none;
  transition: background var(--duration-300) var(--easing-out);
}

.scrimVisible {
  background: rgb(28 28 28 / 48%);
  pointer-events: auto;
}

.sheet {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: var(--z-800);
  background: var(--surface-raised);
  border-radius: var(--radius-700) var(--radius-700) 0 0;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
  visibility: hidden;
  transform: translateY(100%);

  // visibility flips after the slide-out finishes, and immediately on open
  transition:
    transform var(--duration-300) var(--easing-out),
    visibility 0s var(--duration-300);
  box-shadow: var(--shadow-500);

  &:focus {
    outline: none;
  }

  @include breakpoint(md) {
    max-width: var(--width-sheet);
    left: 50%;
    right: auto;
    transform: translateX(-50%) translateY(100%);
  }
}

.sheetOpen {
  visibility: visible;
  transform: translateY(0);
  transition:
    transform var(--duration-300) var(--easing-out),
    visibility 0s;

  @include breakpoint(md) {
    transform: translateX(-50%) translateY(0);
  }
}

.handle {
  width: var(--size-grabber-width);
  height: var(--spacing-100);
  background: var(--color-neutral-300);
  border-radius: var(--radius-800);
  margin: var(--spacing-300) auto var(--spacing-100);
  flex-shrink: 0;
}

.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--spacing-300);
  padding: var(--spacing-200) var(--spacing-400) var(--spacing-400) var(--spacing-600);
  flex-shrink: 0;
}

.title {
  font-family: var(--font-family-sans);
  font-size: var(--font-size-900);
  font-weight: 600;
  color: var(--color-neutral-900);
  line-height: var(--line-height-200);
  margin: 0;
}

.closeButton {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--min-touch-target);
  height: var(--min-touch-target);
  margin-top: calc(-1 * var(--spacing-200));
  flex-shrink: 0;
  background: none;
  border: none;
  border-radius: var(--radius-300);
  color: var(--color-neutral-700);
  cursor: pointer;

  > svg {
    width: var(--spacing-600);
    height: var(--spacing-600);
  }

  &:hover {
    background: var(--color-surface-300);
    color: var(--color-neutral-900);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }
}

.body {
  flex: 1;
  overflow-y: auto;
  padding: 0 var(--spacing-600);
  overscroll-behavior: contain;

  @include breakpoint(md) {
    padding: 0 var(--spacing-700);
  }
}

.footer {
  flex-shrink: 0;
  padding: var(--spacing-400) var(--spacing-600);
  padding-bottom: calc(var(--spacing-400) + var(--shell-bottom-safe));

  @include breakpoint(md) {
    padding: var(--spacing-400) var(--spacing-700);
    padding-bottom: calc(var(--spacing-400) + var(--shell-bottom-safe));
  }
}

.ctaButton {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: var(--height-btn-lg);
  background: var(--color-primary-500);
  color: var(--color-white);
  font-family: var(--font-family-sans);
  font-size: var(--font-size-700);
  font-weight: 600;
  border: none;
  border-radius: var(--radius-400);
  cursor: pointer;
  transition: var(--transition-color);

  &:hover {
    background: var(--color-primary-600);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
    box-shadow: var(--shadow-focus-primary);
  }

  &:active {
    background: var(--color-primary-700);
  }
}

@media (prefers-reduced-motion: reduce) {
  .scrim,
  .sheet,
  .sheetOpen {
    transition: none;
  }
}
```

- [ ] **Step 4: Run test to verify it passes** — `pnpm vitest run src/components/layout/bottom-sheet src/features/flags` → PASS (10 sheet tests + flag suites)

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/components/layout/bottom-sheet && pnpm exec stylelint 'src/components/layout/bottom-sheet/*.scss' && pnpm typecheck` → clean

- [ ] **Step 6: Commit**

```bash
git add src/components/layout/bottom-sheet
git commit -m "feat(bottom-sheet): Close button, initialFocusRef, inert+hidden when closed, sheet z-tier and raised surface" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.11: PageHeader `backHref/backLabel/titleAs/as`; Avatar `hasDot/dotLabel/decorative`

**Files:**

- Modify: `src/components/layout/page-header/index.tsx:1-30` (full), `page-header.module.scss:6,13-25`, `__tests__/index.test.tsx:1-40` (full)
- Modify: `src/components/controls/avatar/index.tsx:1-87` (full), `avatar.module.scss:30-44`, `__tests__/index.test.tsx` (append)

**Interfaces:**

- Produces: `PageHeaderProps { title?, onBack?, backHref?, backLabel? = 'Go back', titleAs? = 'h1', as? = 'header', actions?, className? }` (exactly one of `onBack`/`backHref`); `AvatarProps` gains `hasDot?`, `dotLabel?`, `decorative?` — decorative drops `role`/`aria-label`, sets `aria-hidden="true"`, image `alt=""`.

- [ ] **Step 1: Write the failing tests**

`page-header/__tests__/index.test.tsx` (full):

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import PageHeader from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('PageHeader', () => {
  it('renders the back button and fires onBack when clicked', () => {
    const onBack = vi.fn();
    render(<PageHeader onBack={onBack} />);
    fireEvent.click(screen.getByRole('button', { name: /go back/i }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('renders the title as a heading by default', () => {
    render(<PageHeader onBack={vi.fn()} title="My Listing" />);
    expect(screen.getByRole('heading', { name: /my listing/i })).toBeInTheDocument();
  });

  it('does not render a heading when title is omitted', () => {
    render(<PageHeader onBack={vi.fn()} />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('renders the actions slot when provided', () => {
    render(<PageHeader onBack={vi.fn()} actions={<button>Save</button>} />);
    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
  });

  it('applies an additional className to the header element', () => {
    const { container } = render(<PageHeader onBack={vi.fn()} className="extra" />);
    expect(container.querySelector('header')).toHaveClass('extra');
  });

  it('renders a back link instead of a button when backHref is given', () => {
    render(<PageHeader backHref="/dashboard" backLabel="Back to account" />);
    const link = screen.getByRole('link', { name: 'Back to account' });
    expect(link).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('uses backLabel as the name of the button variant', () => {
    render(<PageHeader onBack={vi.fn()} backLabel="Back to home" />);
    expect(screen.getByRole('button', { name: 'Back to home' })).toBeInTheDocument();
  });

  it('renders the title as a paragraph when titleAs="p"', () => {
    render(<PageHeader onBack={vi.fn()} title="Inbox" titleAs="p" />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByText('Inbox').tagName).toBe('P');
  });

  it('renders a div root (no banner landmark) when as="div"', () => {
    const { container } = render(<PageHeader onBack={vi.fn()} as="div" />);
    expect(container.querySelector('header')).toBeNull();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(container.firstElementChild?.tagName).toBe('DIV');
  });

  it('renders no back control when neither onBack nor backHref is given', () => {
    render(<PageHeader title="Plain" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
```

Avatar — replace `vi.resetAllMocks()` with `vi.clearAllMocks()` and append inside `describe('Avatar', …)`:

```tsx
it('renders a decorative presence dot when hasDot is set', () => {
  const { container } = render(<Avatar name="Alex" hasDot />);
  const dot = container.querySelector('[class*="dot"]');
  expect(dot).toBeInTheDocument();
  expect(dot).toHaveAttribute('aria-hidden', 'true');
});

it('renders no dot by default', () => {
  const { container } = render(<Avatar name="Alex" />);
  expect(container.querySelector('[class*="dot"]')).toBeNull();
});

it('folds dotLabel into the accessible name while hasDot', () => {
  render(<Avatar name="Alex" hasDot dotLabel="new notifications" />);
  expect(screen.getByRole('img', { name: 'Alex, new notifications' })).toBeInTheDocument();
});

it('ignores dotLabel without hasDot', () => {
  render(<Avatar name="Alex" dotLabel="new notifications" />);
  expect(screen.getByRole('img', { name: 'Alex' })).toBeInTheDocument();
});

it('is hidden from assistive tech when decorative', () => {
  const { container } = render(
    <Avatar name="Alex" decorative hasDot dotLabel="x" imageUrl="https://example.com/a.webp" />,
  );
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
  const root = container.firstElementChild!;
  expect(root).toHaveAttribute('aria-hidden', 'true');
  expect(root).not.toHaveAttribute('aria-label');
  expect(root).not.toHaveAttribute('role');
  expect(container.querySelector('img')).toHaveAttribute('alt', '');
});
```

- [ ] **Step 2: Run tests to verify they fail** — `pnpm vitest run src/components/layout/page-header src/components/controls/avatar` → FAIL `Unable to find role="link"` (PageHeader), `Unable to find role="img" and name "Alex, new notifications"` (Avatar)

- [ ] **Step 3: Write the implementation**

`page-header/index.tsx` (full):

```tsx
'use client';

import React, { useId } from 'react';
import Link from 'next/link';
import { HiChevronLeft } from 'react-icons/hi';
import styles from './page-header.module.scss';

interface PageHeaderProps {
  title?: string;
  /** Back control as a button. Give exactly one of `onBack` / `backHref`. */
  onBack?: () => void;
  /** Back control as a link to an explicit route (never router.back()). */
  backHref?: string;
  /** Accessible name of the back control. */
  backLabel?: string;
  /** Use `p` when the page already owns its <h1> (the shell's detail bar does). */
  titleAs?: 'h1' | 'p';
  /** Use `div` when composed inside another landmark (the TopBar's <header>). */
  as?: 'header' | 'div';
  actions?: React.ReactNode;
  className?: string;
}

export default function PageHeader({
  title,
  onBack,
  backHref,
  backLabel = 'Go back',
  titleAs: TitleTag = 'h1',
  as: RootTag = 'header',
  actions,
  className,
}: PageHeaderProps) {
  const titleId = useId();

  let backControl: React.ReactNode = null;
  if (backHref) {
    backControl = (
      <Link href={backHref} className={styles.backButton} aria-label={backLabel}>
        <HiChevronLeft aria-hidden="true" />
      </Link>
    );
  } else if (onBack) {
    backControl = (
      <button type="button" className={styles.backButton} onClick={onBack} aria-label={backLabel}>
        <HiChevronLeft aria-hidden="true" />
      </button>
    );
  }

  return (
    <RootTag className={`${styles.header} ${className ?? ''}`}>
      {backControl}
      {title && (
        <TitleTag className={styles.title} id={titleId}>
          {title}
        </TitleTag>
      )}
      {actions && <div className={styles.actions}>{actions}</div>}
    </RootTag>
  );
}
```

`page-header.module.scss`: line 6 `height: 56px;` → `height: var(--height-nav-top);`; in `.backButton` add `text-decoration: none;` after `padding: 0;` (line 25).

`avatar/index.tsx` — add to `AvatarProps` after `isOnline?: boolean;`:

```tsx
  /** Top-right presence dot. Its meaning comes from `dotLabel` (or from the parent control when decorative). */
  hasDot?: boolean;
  /** Appended to the accessible name while `hasDot` (e.g. "new notifications"); ignored when `decorative`. */
  dotLabel?: string;
  /** Hide from the accessibility tree — for use inside a control that already carries the name. */
  decorative?: boolean;
```

destructure `hasDot = false, dotLabel, decorative = false,` after `isOnline,`; after `const gradient = …` add `const accessibleName = hasDot && dotLabel ? `${name}, ${dotLabel}` : name;`; replace the root `<span …>` opening (lines 64-69) with:

```tsx
    <span
      className={`${styles.avatar} ${styles[size]} ${isShop ? styles.shop : ''}`}
      style={{ width: px, height: px, minWidth: px }}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : accessibleName}
      aria-hidden={decorative ? 'true' : undefined}
    >
```

`alt={name}` (line 73) → `alt={decorative ? '' : name}`; after the `isOnline` line (84) add `{hasDot && <span className={styles.dot} aria-hidden="true" />}`.

`avatar.module.scss` — `.onlineDot` line 38 `border: 2px solid var(--color-white);` → `border: 2px solid var(--surface-overlay);`; after `.shop { … }` (line 44) add:

```scss
.dot {
  position: absolute;
  top: calc(var(--spacing-50) * -1);
  right: calc(var(--spacing-50) * -1);
  width: var(--size-dot-lg);
  height: var(--size-dot-lg);
  border-radius: var(--radius-circle);
  background-color: var(--color-accent-500);
  border: 2px solid var(--surface-page);
}

.shop .dot {
  top: calc(var(--spacing-50) * -1.5);
  right: calc(var(--spacing-50) * -1.5);
}
```

- [ ] **Step 4: Run tests to verify they pass** → PASS (10 + 11 tests)

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/components/layout/page-header src/components/controls/avatar && pnpm exec stylelint 'src/components/{layout/page-header,controls/avatar}/*.scss' && pnpm typecheck` → clean

- [ ] **Step 6: Commit**

```bash
git add src/components/layout/page-header src/components/controls/avatar
git commit -m "feat(controls): PageHeader backHref/titleAs/as; Avatar hasDot/dotLabel/decorative" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.12: InlineBanner `announce`; Sparkline CSS colour without `role="img"`; CartIcon `tone`

**Files:**

- Modify: `src/components/indicators/inline-banner/index.tsx:5-35`, `__tests__/index.test.tsx` (append)
- Modify: `src/features/dashboard/components/sparkline/index.tsx:13-19,41-58`, `__tests__/index.test.tsx:32-36` (replace) + append
- Modify: `src/features/cart/components/cart-icon/index.tsx:1-26` (full), `cart-icon.module.scss` (append)
- Create: `src/features/cart/components/cart-icon/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useCartBadgeCount(): number` (`@/features/cart/hooks/use-cart:175`).
- Produces: `InlineBannerProps.announce?: 'assertive' | 'polite' | 'none'`; `Sparkline` default `color = 'var(--color-primary-400)'` applied via `style={{ stroke }}`/`style={{ fill }}`, svg `aria-hidden` only; `CartIconProps { tone?: 'dark' | 'light'; className? }`.

- [ ] **Step 1: Write the failing tests**

InlineBanner — append:

```tsx
it('renders no live region when announce="none"', () => {
  const { container } = render(
    <InlineBanner variant="warning" title="Finish setting up your profile" announce="none" />,
  );
  const root = container.firstElementChild!;
  expect(root).not.toHaveAttribute('role');
  expect(root).not.toHaveAttribute('aria-live');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('Finish setting up your profile')).toBeInTheDocument();
});

it('lets announce override the variant default', () => {
  render(<InlineBanner variant="error" title="Saved offline" announce="polite" />);
  expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
```

Sparkline — replace the `uses the provided color on the polyline stroke` case (lines 32-36) with:

```tsx
it('applies the default token colour through inline CSS so var() resolves', () => {
  const { container } = render(<Sparkline data={[1, 2, 3]} />);
  expect(container.querySelector('polyline')?.getAttribute('style')).toContain(
    '--color-primary-400',
  );
  expect(container.querySelector('polygon')?.getAttribute('style')).toContain(
    '--color-primary-400',
  );
});

it('uses a custom colour on the polyline stroke', () => {
  const { container } = render(<Sparkline data={[1, 2, 3]} color="var(--color-accent-500)" />);
  expect(container.querySelector('polyline')?.getAttribute('style')).toContain(
    '--color-accent-500',
  );
});

it('is decorative: aria-hidden with no img role', () => {
  const { container } = render(<Sparkline data={[1, 2, 3]} />);
  const svg = container.querySelector('svg')!;
  expect(svg).toHaveAttribute('aria-hidden', 'true');
  expect(svg).not.toHaveAttribute('role');
});
```

`cart-icon/__tests__/index.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import CartIcon from '../index';

const badge = vi.hoisted(() => ({ count: 0 }));

vi.mock('@/features/cart/hooks/use-cart', () => ({
  useCartBadgeCount: () => badge.count,
}));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  badge.count = 0;
});

describe('CartIcon', () => {
  it('links to /cart with a plain "Cart" label when empty', () => {
    render(<CartIcon />);
    const link = screen.getByRole('link', { name: 'Cart' });
    expect(link).toHaveAttribute('href', '/cart');
    expect(link.className).not.toMatch(/light/);
  });

  it('folds the count into the label and shows a hidden numeric badge', () => {
    badge.count = 3;
    render(<CartIcon />);
    expect(screen.getByRole('link', { name: 'Cart, 3 items' })).toBeInTheDocument();
    expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');
  });

  it('adds the light class for tone="light"', () => {
    render(<CartIcon tone="light" />);
    expect(screen.getByRole('link', { name: 'Cart' }).className).toMatch(/light/);
  });

  it('appends a custom className', () => {
    render(<CartIcon className="extra" />);
    expect(screen.getByRole('link', { name: 'Cart' })).toHaveClass('extra');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail** — `pnpm vitest run src/components/indicators/inline-banner src/features/dashboard/components/sparkline src/features/cart/components/cart-icon` → FAIL `expected <div> not to have attribute "role"`, `expected null to contain '--color-primary-400'`, `expected 'link' to match /light/`

- [ ] **Step 3: Write the implementation**

InlineBanner — add to props after `className?: string;`:

```tsx
  /**
   * Live-region politeness. Defaults from the variant (error/warning → assertive alert, info/success → polite status).
   * Use 'none' for persistent, static content (e.g. the hub's onboarding nudge) so it never announces on load.
   */
  announce?: 'assertive' | 'polite' | 'none';
```

destructure `announce,` after `className,`; replace line 28 (`const role = …`) with:

```tsx
const defaultAnnounce = variant === 'error' || variant === 'warning' ? 'assertive' : 'polite';
const liveMode = announce ?? defaultAnnounce;

let liveProps: React.HTMLAttributes<HTMLDivElement> = {};
if (liveMode === 'assertive') {
  liveProps = { role: 'alert', 'aria-live': 'assertive' };
} else if (liveMode === 'polite') {
  liveProps = { role: 'status', 'aria-live': 'polite' };
}
```

and the root element (lines 31-35) with `<div className={`${styles.root} ${styles[variant]} ${className ?? ''}`} {...liveProps}>`.

Sparkline — line 15 `color = '#2E6B5E',` → `color = 'var(--color-primary-400)',`; add a doc comment on the prop: `/** Any CSS colour, including var(--token) — applied through inline CSS so custom properties resolve. */`; in the JSX remove `role="img"` (line 48), `fill={color}` → `style={{ fill: color }}` on the polygon (line 50) and `stroke={color}` → `style={{ stroke: color }}` on the polyline (line 54).

`cart-icon/index.tsx` (full):

```tsx
'use client';

import Link from 'next/link';
import { HiOutlineShoppingBag } from 'react-icons/hi';
import { useCartBadgeCount } from '@/features/cart/hooks/use-cart';

import styles from './cart-icon.module.scss';

interface CartIconProps {
  /** `light` renders the white-on-green treatment for the TopBar; `dark` (default) is today's parchment look. */
  tone?: 'dark' | 'light';
  className?: string;
}

export default function CartIcon({ tone = 'dark', className }: CartIconProps) {
  const count = useCartBadgeCount();

  return (
    <Link
      href="/cart"
      className={`${styles.link}${tone === 'light' ? ` ${styles.light}` : ''}${className ? ` ${className}` : ''}`}
      aria-label={count > 0 ? `Cart, ${count} items` : 'Cart'}
    >
      <HiOutlineShoppingBag className={styles.icon} aria-hidden="true" />
      {count > 0 && (
        <span className={styles.badge} aria-hidden="true">
          {count}
        </span>
      )}
    </Link>
  );
}
```

`cart-icon.module.scss` — append after `.badge { … }`:

```scss
// White-on-green treatment for the TopBar; badge keeps accent-500 with neutral-900 text (5.6:1)
.light {
  color: var(--color-white);

  .icon {
    opacity: 0.85;
  }

  &:focus-visible {
    outline-color: var(--surface-page);
  }
}
```

- [ ] **Step 4: Run tests to verify they pass** → PASS

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/components/indicators/inline-banner src/features/dashboard/components/sparkline src/features/cart/components/cart-icon && pnpm exec stylelint 'src/features/cart/components/cart-icon/*.scss' && pnpm typecheck` → clean

- [ ] **Step 6: Commit**

```bash
git add src/components/indicators/inline-banner src/features/dashboard/components/sparkline src/features/cart/components/cart-icon
git commit -m "feat(primitives): InlineBanner announce, Sparkline CSS colour, CartIcon tone" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.13: KpiStatTile `trend?`/`isLoading` + contrast; QuickActionCard `badgeLabel`/`badgeLoading` + contrast; ShopUpgradePrompt colours

**Files:**

- Modify: `src/features/dashboard/components/kpi-stat-tile/index.tsx:1-39` (full), `kpi-stat-tile.module.scss:13-20,47-61`, `__tests__/index.test.tsx` (append)
- Modify: `src/features/dashboard/components/quick-action-card/index.tsx:1-42` (full), `quick-action-card.module.scss:61-83` + append, `__tests__/index.test.tsx:18-21` (replace) + append
- Modify: `src/features/dashboard/components/shop-upgrade-prompt/shop-upgrade-prompt.module.scss:18,88`

**Interfaces:**

- Produces: `export interface KpiTrend { direction: 'up' | 'down' | 'flat'; value: string; period: string }`; `KpiStatTileProps { label; value; trend?: KpiTrend; isLoading?: boolean; className? }`; `QuickActionCardProps` gains `badgeLabel?: string` and `badgeLoading?: boolean` — link is named by `aria-labelledby` (label only) and described by subtitle and/or badge text via `aria-describedby`; `badgeLoading` reserves the badge slot with an aria-hidden em dash and puts `aria-busy="true"` on the card link (no badge number, no sr-only badge text).

- [ ] **Step 1: Write the failing tests**

KpiStatTile — append:

```tsx
it('renders without a trend row when trend is omitted', () => {
  const { container } = render(<KpiStatTile label="Active listings" value="12" />);
  expect(screen.getByText('12')).toBeInTheDocument();
  expect(container.querySelector('[class*="trend"]')).toBeNull();
});

it('shows an em dash placeholder and aria-busy while loading', () => {
  const { container } = render(<KpiStatTile label="To ship" value="4" isLoading />);
  expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByText('—')).toBeInTheDocument();
  expect(screen.queryByText('4')).not.toBeInTheDocument();
});

it('is not busy once loaded', () => {
  const { container } = render(<KpiStatTile label="To ship" value="4" />);
  expect(container.firstElementChild).not.toHaveAttribute('aria-busy');
});
```

QuickActionCard — replace the `renders as a link with the correct href` case with:

```tsx
it('renders as a link named by the label with the correct href', () => {
  render(<QuickActionCard icon={icon} label="Messages" href="/dashboard/messages" />);
  expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute(
    'href',
    '/dashboard/messages',
  );
});
```

and append:

```tsx
it('uses the subtitle as the accessible description', () => {
  render(
    <QuickActionCard icon={icon} label="Listings" href="/dashboard/listings" subtitle="3 active" />,
  );
  expect(screen.getByRole('link', { name: 'Listings' })).toHaveAccessibleDescription('3 active');
});

it('describes the link with badgeLabel and hides the numeric badge from assistive tech', () => {
  render(
    <QuickActionCard
      icon={icon}
      label="Messages"
      href="/dashboard/messages"
      badge={3}
      badgeLabel="3 unread"
    />,
  );
  const link = screen.getByRole('link', { name: 'Messages' });
  expect(link).toHaveAccessibleDescription('3 unread');
  expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');
});

it('falls back to "N items" when badgeLabel is omitted', () => {
  render(<QuickActionCard icon={icon} label="Orders" href="/dashboard/orders" badge={5} />);
  expect(screen.getByRole('link', { name: 'Orders' })).toHaveAccessibleDescription('5 items');
});

it('has no description without a subtitle or badge', () => {
  render(<QuickActionCard icon={icon} label="Orders" href="/dashboard/orders" badge={0} />);
  expect(screen.getByRole('link')).not.toHaveAttribute('aria-describedby');
});

it('reserves the badge slot while loading', () => {
  render(
    <QuickActionCard
      icon={icon}
      label="Messages"
      href="/dashboard/messages"
      badge={3}
      badgeLabel="3 unread"
      badgeLoading
    />,
  );
  const link = screen.getByRole('link', { name: 'Messages' });
  expect(link).toHaveAttribute('aria-busy', 'true');
  expect(screen.getByText('—')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.queryByText('3')).not.toBeInTheDocument();
  expect(link).not.toHaveAttribute('aria-describedby');
});
```

- [ ] **Step 2: Run tests to verify they fail** — `pnpm vitest run src/features/dashboard/components` → FAIL `TypeError: Cannot read properties of undefined (reading 'direction')` (Kpi), `expected element to have accessible description "3 unread"` and `Property 'badgeLoading' does not exist on type 'IntrinsicAttributes & QuickActionCardProps'` (card)

- [ ] **Step 3: Write the implementation**

`kpi-stat-tile/index.tsx` (full):

```tsx
'use client';

import { HiArrowUp, HiArrowDown, HiMinus } from 'react-icons/hi';
import styles from './kpi-stat-tile.module.scss';

export interface KpiTrend {
  direction: 'up' | 'down' | 'flat';
  value: string;
  period: string;
}

interface KpiStatTileProps {
  label: string;
  value: string;
  /** Omit for tiles with no honest trend (no trend row is rendered). */
  trend?: KpiTrend;
  /** Renders an em dash placeholder with aria-busy while the source query loads. */
  isLoading?: boolean;
  className?: string;
}

const trendIcons = {
  up: HiArrowUp,
  down: HiArrowDown,
  flat: HiMinus,
};

const trendClasses = {
  up: styles.trendUp,
  down: styles.trendDown,
  flat: styles.trendFlat,
};

export default function KpiStatTile({
  label,
  value,
  trend,
  isLoading = false,
  className,
}: KpiStatTileProps) {
  const TrendIcon = trend ? trendIcons[trend.direction] : null;

  return (
    <div
      className={`${styles.tile}${isLoading ? ` ${styles.loading}` : ''}${className ? ` ${className}` : ''}`}
      aria-busy={isLoading || undefined}
    >
      <p className={styles.label}>{label}</p>
      <p className={styles.value}>{isLoading ? '—' : value}</p>
      {trend && TrendIcon && !isLoading && (
        <div className={`${styles.trend} ${trendClasses[trend.direction]}`}>
          <TrendIcon className={styles.trendIcon} aria-hidden="true" />
          <span className={styles.trendValue}>{trend.value}</span>
          <span className={styles.trendPeriod}>{trend.period}</span>
        </div>
      )}
    </div>
  );
}
```

`kpi-stat-tile.module.scss`: `.label` line 18 `color: var(--color-neutral-500);` → `var(--color-neutral-700)` (7.0:1 on raised); `.trendPeriod` line 48 → `var(--color-neutral-700)`; `.trendDown` line 56 → `var(--color-warning-700)`; `.trendFlat` line 60 → `var(--color-neutral-700)`; append:

```scss
// Loading skeleton — the em dash stays in the DOM for assistive tech and tests
.loading .value {
  display: inline-block;
  min-width: 4ch;
  color: transparent;
  background-color: var(--surface-sunken);
  border-radius: var(--radius-200);
  user-select: none;
}
```

`quick-action-card/index.tsx` (full):

```tsx
'use client';

import { useId, type ReactNode } from 'react';
import Link from 'next/link';
import { HiChevronRight } from 'react-icons/hi';
import styles from './quick-action-card.module.scss';

interface QuickActionCardProps {
  icon: ReactNode;
  label: string;
  badge?: number;
  /** Screen-reader description of the badge (e.g. "3 unread"); defaults to "N items". */
  badgeLabel?: string;
  /** Reserves the badge slot with an em dash and marks the link busy while the count query loads. */
  badgeLoading?: boolean;
  subtitle?: string;
  href: string;
  className?: string;
}

export default function QuickActionCard({
  icon,
  label,
  badge,
  badgeLabel,
  badgeLoading = false,
  subtitle,
  href,
  className,
}: QuickActionCardProps) {
  const labelId = useId();
  const subtitleId = useId();
  const badgeId = useId();

  const badgeValue = !badgeLoading && typeof badge === 'number' && badge > 0 ? badge : null;
  const describedBy =
    [subtitle ? subtitleId : null, badgeValue !== null ? badgeId : null]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <Link
      href={href}
      className={`${styles.card}${className ? ` ${className}` : ''}`}
      aria-labelledby={labelId}
      aria-describedby={describedBy}
      aria-busy={badgeLoading || undefined}
    >
      <div className={styles.iconWrap} aria-hidden="true">
        {icon}
      </div>
      <div className={styles.text}>
        <span id={labelId} className={styles.label}>
          {label}
        </span>
        {subtitle && (
          <span id={subtitleId} className={styles.subtitle}>
            {subtitle}
          </span>
        )}
      </div>
      {badgeLoading && (
        <span className={styles.badge} aria-hidden="true">
          —
        </span>
      )}
      {badgeValue !== null && (
        <>
          <span className={styles.badge} aria-hidden="true">
            {badgeValue > 99 ? '99+' : badgeValue}
          </span>
          <span id={badgeId} className="sr-only">
            {badgeLabel ?? `${badgeValue} items`}
          </span>
        </>
      )}
      <HiChevronRight className={styles.chevron} aria-hidden="true" />
    </Link>
  );
}
```

`quick-action-card.module.scss`: `.subtitle` line 63 `color: var(--color-neutral-500);` → `var(--color-neutral-700)`; `.badge` line 77 `color: var(--color-white);` → `var(--color-neutral-900)` (5.6:1 on accent-500); append (the reserved slot keeps the row width stable without reading as a real count):

```scss
// Reserved badge slot while a count query loads (QuickActionCard badgeLoading)
.card[aria-busy='true'] .badge {
  background-color: var(--surface-sunken);
  color: var(--color-neutral-700);
}
```

`shop-upgrade-prompt.module.scss`: `.pill` line 18 `color: var(--color-white);` → `color: var(--color-neutral-900);`; `.btnUpgrade` line 88 `background-color: var(--color-white);` → `background-color: var(--surface-raised);`.

- [ ] **Step 4: Run tests to verify they pass** — `pnpm vitest run src/features/dashboard/components` → PASS

- [ ] **Step 5: Lint + typecheck** — `pnpm exec eslint src/features/dashboard/components && pnpm exec stylelint 'src/features/dashboard/components/**/*.scss' && pnpm typecheck` → clean; also `grep -n "color-white" src/features/dashboard/components/shop-upgrade-prompt/shop-upgrade-prompt.module.scss` must show no hit on the `.pill` text or `.btnUpgrade` background lines.

- [ ] **Step 6: Commit**

```bash
git add src/features/dashboard/components
git commit -m "feat(dashboard): KpiStatTile optional trend + loading, QuickActionCard badgeLabel/badgeLoading, contrast fixes" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.14: Safe-area padding on every bottom-anchored element, z-token migration, toast reduced motion, root `viewport`/`metadata` exports

**Files:**

- Modify: `src/components/controls/tooltip/tooltip.module.scss:23`
- Modify: `src/components/indicators/toast/toast.module.scss:3-27` + append
- Modify: `src/features/listings/components/search-overlay/search-overlay.module.scss:6,10-13`
- Modify: `src/features/listings/components/filter-panel/filter-panel.module.scss:86`
- Modify: `src/features/listings/components/desktop-search-dropdown/desktop-search-dropdown.module.scss:6`
- Modify: `src/features/listings/components/create-wizard/create-wizard.module.scss:157,200`
- Modify: `src/features/listings/components/edit-wizard/edit-wizard.module.scss:91,110`
- Modify: `src/app/(frontend)/listing/[id]/listing-detail.module.scss:272,280`
- Modify: `src/app/(frontend)/cart/cart-page.module.scss:302,307`
- Modify: `src/features/members/components/onboarding/step-display-name/step-display-name.module.scss:53`, `step-intent/step-intent.module.scss:134`, `step-seller-type/step-seller-type.module.scss:141`, `step-fishing-identity/step-fishing-identity.module.scss:114`
- Modify: `src/features/messaging/components/compose-bar/compose-bar.module.scss:8,17`
- Modify: `src/app/(frontend)/layout.tsx:1-8,22`

**Interfaces:**

- Consumes: `--shell-bottom-inset`, `--shell-bottom-safe` (Task 1.1); `src/app/(frontend)/metadata.ts` `metadata` (already exists, currently imported nowhere).
- Produces: root layout exports `metadata` (title template `%s | Nessi` becomes live) and `viewport` (`viewportFit: 'cover'`); every `position: fixed|sticky; bottom: 0` element pads with `--shell-bottom-safe`; z tokens per the tier table.

- [ ] **Step 1: Baseline verification command (style task)**

```bash
for f in $(grep -rlE 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -lnE '^\s*bottom: 0'); do grep -q 'shell-bottom-safe' "$f" || echo "UNPADDED: $f"; done
```

The inner pattern is anchored (`^\s*bottom: 0`) so `margin-bottom: 0` / `padding-bottom: 0` never match — `src/app/(frontend)/dashboard/account/account.module.scss` is therefore not a hit at all and needs no false-positive exemption.

Expected before: lists listing-detail, cart-page, both wizards, four onboarding steps, compose-bar, toast (slide-panel and bottom-sheet are already padded by Tasks 1.2 and 1.10).

- [ ] **Step 2: Apply the SCSS changes**

- `tooltip.module.scss:23` `z-index: var(--z-600);` → `z-index: var(--z-1200);`
- `toast.module.scss` `.overlay` (lines 3-14) →

```scss
.overlay {
  position: fixed;
  bottom: var(--shell-bottom-inset);
  right: 0;
  z-index: var(--z-1100);
  padding: var(--spacing-300);
  padding-bottom: calc(var(--spacing-300) + var(--shell-bottom-safe));
  pointer-events: none;

  @include breakpoint(md) {
    padding: var(--spacing-600);
    padding-bottom: calc(var(--spacing-600) + var(--shell-bottom-safe));
  }
}
```

line 25 `animation: slide-up 0.3s ease-out;` → `animation: slide-up var(--duration-300) var(--easing-out);`; append at end of file:

```scss
@media (prefers-reduced-motion: reduce) {
  .toast {
    animation: none;
  }
}
```

- `search-overlay.module.scss:6` `z-index: 100;` → `z-index: var(--z-700);`; in `.content` add `z-index: var(--z-800);` after `inset: 0;` (line 12).
- `filter-panel.module.scss:86` (`.mobileOverlay`) `z-index: 100;` → `z-index: var(--z-700);`
- `desktop-search-dropdown.module.scss:6` `z-index: 50;` → `z-index: var(--z-800);`
- `create-wizard.module.scss`: after line 157 (`padding: var(--spacing-300) var(--spacing-400);` in `.footer`) add `padding-bottom: calc(var(--spacing-300) + var(--shell-bottom-safe));` (the md block's `padding` shorthand resets it — the footer is static there); line 200 `.savingOverlay` `z-index: 1000;` → `z-index: var(--z-900);`
- `edit-wizard.module.scss`: same two edits at lines 91 and 110.
- `listing-detail.module.scss` `.stickyBar`: line 272 `bottom: 0;` → `bottom: var(--shell-bottom-inset);`; after line 280 (`padding: var(--spacing-200) var(--spacing-400);`) add `padding-bottom: calc(var(--spacing-200) + var(--shell-bottom-safe));`
- `cart-page.module.scss` `.stickyBar`: line 302 `bottom: 0;` → `bottom: var(--shell-bottom-inset);`; after line 307 add `padding-bottom: calc(var(--spacing-300) + var(--shell-bottom-safe));`
- `step-display-name.module.scss`: after line 53 (`padding: var(--spacing-400) var(--spacing-700);`) add `padding-bottom: calc(var(--spacing-400) + var(--shell-bottom-safe));`
- `step-intent.module.scss:134`, `step-seller-type.module.scss:141`, `step-fishing-identity.module.scss:114`: after `padding: var(--spacing-400) 0 0;` add `padding-bottom: var(--shell-bottom-safe);`
- `compose-bar.module.scss`: after line 8 (`padding: var(--spacing-200) var(--spacing-300);`) add `padding-bottom: calc(var(--spacing-200) + var(--shell-bottom-safe));`; after line 17 (md `padding: var(--spacing-250) var(--spacing-500);`) add `padding-bottom: calc(var(--spacing-200) + var(--shell-bottom-safe));` (note: `--spacing-150/250` are pre-existing undefined tokens in this file — out of scope; the added line uses a real token).

- [ ] **Step 3: Root layout exports**

`src/app/(frontend)/layout.tsx` — line 1 stays; add after line 2: `import type { Viewport } from 'next';`; add after line 22 (before `export default function RootLayout`):

```tsx
export { metadata } from './metadata';

// viewportFit: 'cover' turns on env(safe-area-inset-*) on iOS. Every bottom-anchored element pads with
// --shell-bottom-safe (src/styles/globals.scss) in this same change so nothing sits under the home indicator.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1e4a40', // --color-primary-500 (CSS tokens are not reachable from metadata)
};
```

- [ ] **Step 4: Verify**

```bash
for f in $(grep -rlE 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -lnE '^\s*bottom: 0'); do grep -q 'shell-bottom-safe' "$f" || echo "UNPADDED: $f"; done
# expected: no output at all — every hit pads with --shell-bottom-safe
grep -rn "z-index: 1000\|z-index: 100;\|z-index: 50;" src/components/layout src/components/indicators/toast src/components/controls/tooltip src/features/listings/components/{search-overlay,filter-panel,desktop-search-dropdown} && echo "RAW Z LEFT" || echo "z migration complete"
grep -c "savingOverlay" -A3 src/features/listings/components/create-wizard/create-wizard.module.scss | head -1
pnpm lint:styles && pnpm exec eslint 'src/app/(frontend)/layout.tsx' && pnpm typecheck && pnpm test:run && pnpm format:check
```

Expected: `z migration complete`; all gates clean.

- [ ] **Step 5: Commit**

```bash
git add src/components src/features src/app
git commit -m "feat(shell): safe-area padding on bottom-anchored elements, z-tier migration, viewport-fit cover and metadata export" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 1.15: Button ref + event-passing onClick

Step 4's `NavGateSheet` needs `initialFocusRef` to point at the first action button, and `SellCta` needs `event.currentTarget` to hand `returnFocusTo` to the auth modal. Both go through the shared `Button`, which today exposes neither. Two additive prop changes; no runtime behaviour changes for existing callers.

**Files:**

- Modify: `src/components/controls/button/index.tsx:5-20` (the `ButtonProps` type), `:22-36` (the destructured signature), `:64-66` (the native `<button>` open tag)
- Create: `src/components/controls/button/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: nothing new (no new imports beyond the existing `React` namespace import).
- Produces: `ButtonProps` gains `ref?: React.Ref<HTMLButtonElement>` (React 19 ref-as-prop — no `forwardRef`; applied directly to the native `<button>`) and widens `onClick?: () => void` to `onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void`. Backward compatible: every existing `() => void` handler is still assignable to the wider signature.

- [ ] **Step 1: Write the failing test**

`src/components/controls/button/__tests__/index.test.tsx` (new file — the Button had no suite):

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createRef, type MouseEvent } from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import Button from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Button', () => {
  it('forwards ref to the native button element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref}>Continue</Button>);
    const button = screen.getByRole('button', { name: 'Continue' });
    expect(ref.current).toBe(button);
    ref.current?.focus();
    expect(document.activeElement).toBe(button);
  });

  it('passes the click event to onClick', () => {
    const targets: (EventTarget | null)[] = [];
    const onClick = vi.fn((event: MouseEvent<HTMLButtonElement>) => {
      targets.push(event.currentTarget);
    });
    render(<Button onClick={onClick}>Continue</Button>);
    const button = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(targets).toEqual([button]);
  });

  it('still accepts a zero-argument onClick', () => {
    const onClick = vi.fn(() => {});
    render(<Button onClick={onClick}>Continue</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
pnpm vitest run src/components/controls/button
pnpm typecheck
```

Expected: vitest FAILs `forwards ref to the native button element` with `expected null to be <button …>` (the `ref` prop is currently dropped — React 19 does not warn, it just never assigns). `pnpm typecheck` FAILs twice: `Property 'ref' does not exist on type 'IntrinsicAttributes & ButtonProps'` and `Type '(event: MouseEvent<HTMLButtonElement>) => void' is not assignable to type '() => void'. Target signature provides too few arguments.` (The event-passing test passes at runtime today — the native `<button>` already receives the event — so the type widening is what the second error proves.)

- [ ] **Step 3: Write the implementation**

`src/components/controls/button/index.tsx` — three edits, nothing else changes:

```diff
 type ButtonProps = {
   children: React.ReactNode;
-  onClick?: () => void;
+  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
+  /** React 19 ref-as-prop — assigned to the native <button> (used by BottomSheet initialFocusRef). */
+  ref?: React.Ref<HTMLButtonElement>;
   type?: 'button' | 'submit';
```

```diff
 export default function Button({
   children,
   onClick,
+  ref,
   type = 'button',
```

```diff
     <button
+      ref={ref}
       type={type}
       onClick={onClick}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
pnpm vitest run src/components/controls/button   # 3 passed
```

- [ ] **Step 5: Lint + typecheck (proves no existing caller breaks)**

```bash
pnpm exec eslint src/components/controls/button
pnpm typecheck                                                    # clean — covers every Button caller
grep -rl "controls/button\|from '@/components/controls'" src --include='*.tsx' | wc -l   # 45+ callers typechecked above
pnpm exec prettier --check src/components/controls/button
```

Expected: all clean. Widening a parameter list is source-compatible — a `() => void` handler still satisfies `(event: React.MouseEvent<HTMLButtonElement>) => void`, so none of the existing callers change.

- [ ] **Step 6: Commit**

```bash
git add src/components/controls/button
git commit -m "feat(controls): Button forwards ref and passes the click event to onClick" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

## End-of-step verification (before opening the PR)

See the `verification` field — run every command; open the PR only when all pass.

---

## Step 1 verification (run before opening the PR)

## Step 1 end-of-step verification (spec §9 row 1, expanded)

### CI gates (all must pass)

```bash
pnpm lint
pnpm lint:styles            # also proves no hand-written vendor prefixes (property-no-vendor-prefix)
pnpm typecheck
pnpm format:check           # covers src/styles/CLAUDE.md and every touched .scss/.tsx
pnpm test:run               # includes the new/extended suites: use-is-mounted, use-media-query, use-available-height, slide-panel, use-recent-searches, use-shop-permissions, use-orders, use-seller-listings, use-notifications, use-mark-all-notifications-read, use-mark-notification-read, modal, bottom-sheet, page-header, avatar, inline-banner, sparkline, cart-icon, button, kpi-stat-tile, quick-action-card
pnpm build
```

### Grep gates

```bash
# §2 grep — every fixed/sticky bottom:0 element pads with --shell-bottom-safe
# (the inner pattern is anchored, so `margin-bottom: 0` in account.module.scss is not a hit)
for f in $(grep -rlE 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -lnE '^\s*bottom: 0'); do grep -q 'shell-bottom-safe' "$f" || echo "UNPADDED: $f"; done
# expected output: nothing (no UNPADDED lines)

# z-token migration complete for the listed consumers
grep -rn "z-index: 1000\|z-index: 100;\|z-index: 50;" src/components/layout src/components/indicators/toast src/components/controls/tooltip src/features/listings/components/search-overlay src/features/listings/components/filter-panel src/features/listings/components/desktop-search-dropdown ; echo "exit $? (1 = no hits = good)"
grep -n "z-index: var(--z-900)" src/features/listings/components/create-wizard/create-wizard.module.scss src/features/listings/components/edit-wizard/edit-wizard.module.scss   # 2 hits (.savingOverlay)
grep -n "z-index: var(--z-1200)" src/components/controls/tooltip/tooltip.module.scss                # 1 hit
grep -n "z-index: var(--z-1100)" src/components/indicators/toast/toast.module.scss                  # 1 hit

# tokens present
grep -c "shell-bottom-inset\|shell-bottom-safe\|shell-top-inset" src/styles/globals.scss            # >= 9
grep -n "surface-nav-pill" src/styles/variables/colors.scss                                         # 1 hit
grep -n "export { metadata }\|export const viewport" 'src/app/(frontend)/layout.tsx'                # 2 hits

# mark-read hooks target the list prefix, never the literal ['notifications'] key
grep -n "NOTIFICATIONS_LIST_KEY_PREFIX" src/features/notifications/hooks/use-mark-*.ts              # >= 4 hits
grep -n "setQueryData<NotificationsResponse>(notificationsKey" src/features/notifications/hooks/    # no hits

# no hardcoded raw white on the changed primitives
grep -n "color-white" src/components/layout/modal/modal.module.scss src/components/layout/bottom-sheet/bottom-sheet.module.scss src/components/layout/slide-panel/slide-panel.module.scss   # only .ctaButton text colour in bottom-sheet
```

### Browser checks (`pnpm dev`, then /ui-test or manual Playwright)

- 375×812, `/listing/[id]` (any active listing): the purchase `.stickyBar` is still bottom-anchored (`getBoundingClientRect().bottom === window.innerHeight`); `getComputedStyle(bar).paddingBottom` resolves to `8px` in Playwright (env() = 0 there) and to `42px` (8 + 34) on an iOS Simulator / device, so the buttons sit ≥ 34px above the bottom edge when a home indicator exists. No visual change on desktop browsers.
- 375×812, `/onboarding` (fresh member): the step footer `Continue` button is fully visible; on an iOS Simulator the footer's padding-bottom equals the safe-area inset (34px) — the button never sits under the home indicator.
- 375×812, `/cart` (with an item): checkout `.stickyBar` still anchored at the bottom, padded as above.
- 1280×800: `/dev/components` showcase renders unchanged — Modal, BottomSheet (now with a Close ✕ in the header — the only visible addition), PageHeader, Avatar, KpiStatTile (label/period now neutral-700), QuickActionCard, Sparkline (primary-400 stroke), InlineBanner all render; no console errors.
- Any width, signed in: `/dashboard/messages` → `document.title === 'Messages | Nessi'` (template export is live); `/` → `document.title === 'Nessi — Buy & Sell Fishing Gear'`; `/sell` → `'Sell Your Fishing Gear | Nessi'`.
- Signed in, bell panel: open the bell, click "Mark all as read" — rows repaint before the PATCH resolves (prefix updater hits `['notifications','list',20]`); the badge count drops to 0; a second open shows the read state.
- Open any BottomSheet (`/dev/components` or the listing flag sheet), press Tab with the sheet closed from the page: focus never lands inside the closed sheet (`inert`); with it open, Escape closes it and focus returns to the opener; the Close button is 44×44.
- Open the login modal from the navbar on a phone width: it fits within the viewport (`max-width: min(var(--width-modal), 100vw - 24px)`), scrolls internally if taller than the viewport, and after closing `document.body.style.overflow === ''`.
- `prefers-reduced-motion: reduce` (DevTools rendering emulation): toasts appear without the slide-up animation; BottomSheet opens without a slide.
- 320×568, `/`: no horizontal scroll (`document.documentElement.scrollWidth <= 320`).

### PR

- Title: `feat(shell): SP1 step 1 — foundations (tokens, insets, primitives, data-hook contracts)`; body lists the 15 commits and the grep outputs above; no visible layout change is expected — attach the 375 and 1280 showcase screenshots as evidence.

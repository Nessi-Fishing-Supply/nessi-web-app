# Shell Feature

## Overview

The shell owns every piece of persistent chrome: the sticky forest-green **TopBar** (brand · primary nav · search · cart · account · Sell), the floating parchment-glass **BottomTabBar** (Home · Browse · Sell FAB · Inbox · Saved), the lg account popover, the single `main#main-content` landmark, the skip link, the auth sheets, the guest/permission gate sheet, the context sheet, and every session-wide side effect (merges, realtime channels, online status, sign-out watcher, URL-param handling). Pages never render chrome; they register their treatment in the route registry and render a `<div>` root with one `<h1>`.

Design source: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` (Nessi DS v1). Desktop is `lg` (1024px) for every chrome decision.

## Layout tree

```
src/app/(frontend)/layout.tsx   Server Component — exports metadata + viewport (viewportFit: 'cover')
└─ <Providers>                  QueryClient · Auth · Toast · ContextRevocationListener (mounted once here)
   ├─ <AppShell>                components/app-shell ('use client')
   │  ├─ <a href="#main-content" className={styles.skipLink}>Skip to content</a>
   │  ├─ <TopBar variant={config.topBar} desktopVariant={config.topBarDesktop} …/>
   │  │     <header role="banner">, sticky, --z-700. Rendered only when some breakpoint
   │  │     shows a bar. Slots filled by the shell: brand (LogoFull link), primaryNav
   │  │     (<PrimaryNav items/>), search (<SiteSearch/>), actions (<CartIcon tone="light"/>,
   │  │     <AccountTrigger/>, lg-only <SellFab variant="pill"/>), detail (title/back).
   │  ├─ <OnboardingBanner />
   │  ├─ <SessionEffects />                          renders null; owns every session-wide hook
   │  ├─ <Suspense fallback={null}><AuthQueryListener /></Suspense>   the ONLY useSearchParams consumer
   │  ├─ <main id="main-content" tabIndex={-1} className={styles.content}>{children}</main>
   │  ├─ <BottomTabBar items sell hidden inert />    <nav aria-label="Primary">, fixed, --z-600, display:none at lg
   │  ├─ <div id="shell-bottom-probe" aria-hidden /> fixed 1px probe; useAvailableHeight reads offsetHeight
   │  ├─ <AuthModals />                              Log In / Create Your Account bottom sheets + continuation
   │  ├─ <SellEntryController />                     NavGateSheet + the one SellerOnboardingModal
   │  ├─ <ContextSheet />                            BottomSheet + ContextSwitcher
   │  └─ <SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch} />
   └─ <div id="modal-root" />
```

## Directory structure

```
src/features/shell/
├── CLAUDE.md
├── types.ts                    TabId, NavGateReason, GuestGateReason, Continuation, GateState,
│                               TopBarVariant, TopBarDesktopVariant
├── constants.ts                BODY_CLASS_BOTTOM_BAR/TOP_BAR/TOP_BAR_DESKTOP, ACCOUNT_TRIGGER_ID,
│                               ACCOUNT_MENU_ID, KEYBOARD_CLOSE_DEBOUNCE_MS, KEYBOARD_VIEWPORT_RATIO
├── config/routes.ts            TABS, SHELL_ROUTES, DEFAULT_SHELL_CONFIG, DASHBOARD_TITLES,
│                               getDashboardTitle, getShellConfig
├── stores/auth-modal-store.ts  login/register sheet state + continueWith
├── stores/shell-store.ts       overlays, gate, pendingSell, keyboardOpen, signingOut
├── utils/sanitize-return-to.ts same-origin path check for ?returnTo
├── hooks/                      use-shell-config, use-tab-items, use-shell-badges, use-shell-identity,
│                               use-sell-entry, use-context-switch, use-logout, use-keyboard-open
└── components/                 app-shell, session-effects, auth-query-listener, auth-modals, search-pill,
                                site-search, account-trigger, account-menu, context-switcher, context-sheet,
                                nav-gate-sheet, sell-entry-controller, sell-cta
```

Presentational navigation primitives (no data hooks, no `@/features/*` imports) live in `src/components/navigation/`: `top-bar`, `primary-nav`, `bottom-tab-bar`, `tab-bar-item`, `sell-fab`, plus the pre-existing `side-nav` (lg-only dashboard rail, also the home of `getActiveHref`) and `onboarding-banner`.

## Route registry (`config/routes.ts`)

`getShellConfig(pathname)` is pure and SSR-safe: normalize the path (strip trailing slashes except for `/`), collect every `SHELL_ROUTES` row whose `match` (`{ exact } | { prefix } | { test }`) hits, keep the highest `specificity` (ties go to the first row in the array), merge its `config` over `DEFAULT_SHELL_CONFIG` (`{ activeTab: null, bottomBar: true, topBar: 'brand', topBarDesktop: 'brand' }`), and for `topBar: 'detail'` fill any missing `detailTitle` from `getDashboardTitle`, `backHref` (`/dashboard`) and `backLabel` (`Back to account`).

| Route(s)                                                   | Spec.  | activeTab | bottomBar | topBar (< lg)                 | topBarDesktop | Why the deviation                                                   |
| ---------------------------------------------------------- | ------ | --------- | --------- | ----------------------------- | ------------- | ------------------------------------------------------------------- |
| `/`                                                        | 100    | home      | yes       | brand                         | brand         |                                                                     |
| `/search*`, `/category/*`                                  | 20     | browse    | yes       | brand                         | brand         | Browse root is `/search` (landing when no `q`)                      |
| `/sell`, `/member/*`, `/shop/*`, `/listing/*`, `/cart`     | 100/20 | —         | yes       | brand                         | brand         | Purchase/checkout bars are lifted by `--shell-bottom-inset`         |
| `/dashboard` (exact)                                       | 100    | —         | yes       | detail "Account" → `/`        | brand         | `backLabel` "Back to home"                                          |
| `/dashboard/messages` (exact)                              | 100    | inbox     | yes       | detail "Inbox"                | brand         |                                                                     |
| `/dashboard/messages/[thread_id]`                          | 90     | inbox     | **no**    | **none**                      | brand         | Thread owns its back header; the compose bar owns the bottom        |
| `/dashboard/watchlist`, `/dashboard/following`             | 100    | saved     | yes       | detail "Saved" / "Following"  | brand         |                                                                     |
| `/dashboard/notifications`, `/dashboard/account`           | 100    | —         | yes       | detail                        | brand         |                                                                     |
| `/dashboard/account/blocked-members`                       | 100    | —         | yes       | detail → `/dashboard/account` | brand         | `backLabel` "Back to account settings"                              |
| other `/dashboard/*`                                       | 10     | —         | yes       | detail via `DASHBOARD_TITLES` | brand         | Orders, Sales, Listings, Payouts, Shop settings, Roles…             |
| `/dashboard/listings/new`, `/dashboard/listings/[id]/edit` | 100/90 | —         | **no**    | **none**                      | **none**      | Wizards own header + footer; explicit exit to `/dashboard/listings` |
| `/shop/transfer/*`                                         | 30     | —         | **no**    | minimal                       | minimal       | Linear flow keeps the logo/home link; beats the `/shop/` row        |
| `/onboarding`, `/auth/*`, `/invite/*`                      | 100/20 | —         | **no**    | minimal                       | minimal       | Linear flows keep the logo/home link                                |

**Adding a route:** add a `SHELL_ROUTES` row with an explicit `match` + `specificity` (exact 100, test 90, `/shop/transfer/` 30, other prefixes 20, `/dashboard/` 10), a `note` on every row that hides the pill or a top bar, and extend `config/__tests__/routes.test.ts`. Unregistered paths inherit brand + pill. A route that hides chrome must offer its own explicit exit (never `router.back()`).

`TABS` (Home `/`, Browse `/search`, Inbox `/dashboard/messages`, Saved `/dashboard/watchlist`) carries `icon`/`activeIcon` (`react-icons/hi`), `isActive(pathname)`, `auth` and `gateReason`; `useTabItems` turns it into `TabItem[]` for both the pill and the lg row.

## Stores

### `stores/auth-modal-store.ts` (`useAuthModalStore`, not persisted, `createSelectors`)

`{ modal: 'login' | 'register' | null; inviteToken; returnFocusTo; continueWith; openLogin(opts?); openRegister(inviteToken?, opts?); switchToLogin(); switchToRegister(); close(); takeContinuation(); reset() }`. `Continuation = { kind: 'href'; href } | { kind: 'sell' }`. `openLogin`/`openRegister` replace `returnFocusTo`/`continueWith` (latest gate wins). `switchToLogin`/`switchToRegister` keep everything including `inviteToken` — clearing it there dropped the invite on a register → login → register round trip inside the dialog, so the user registered unlinked to the shop that invited them. `close()`/`reset()` clear everything (a dismissed sheet never continues later); `takeContinuation()` returns and clears exactly once, so call it **before** `close()`.

### `stores/shell-store.ts` (`useShellStore`, not persisted, `createSelectors`)

`{ searchOverlayOpen; accountMenuOpen; contextSheetOpen; sellerOnboardingOpen; gate: GateState | null; pendingSell; keyboardOpen; signingOut; open/close/toggle actions; openGate(reason, opener?, continueWith?); closeGate(); setPendingSell(); setKeyboardOpen(); setSigningOut(); reset() }`. `openGate` short-circuits guest reasons to `useAuthModalStore.getState().openLogin({ returnFocusTo, continueWith })` when `window.matchMedia(LG_MEDIA_QUERY).matches` (evaluated inside the handler, never at render). `reset()` deliberately does not touch `useAuthModalStore`. `selectAnyShellOverlayOpen(state)` (search, context sheet, account menu, seller onboarding, gate) drives the pill's `inert`.

## Hooks

| Hook                  | Returns / behavior                                                                                                                                                                                                                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useShellConfig()`    | `getShellConfig(usePathname() ?? '/')`                                                                                                                                                                                                                                                          |
| `useTabItems()`       | `TabItem[]`; while resolving (`!mounted \|\| authLoading`) every tab is a plain link; guest → Inbox/Saved carry `gate` with `continueWith: { kind: 'href', href }`; shop ctx Inbox: `isPending` → `busy`, `hasAccess(permissions, 'messaging')` → link, else gate `inbox-no-permission`         |
| `useShellBadges()`    | `{ inboxDot, inboxCount, accountDot, accountCount }` from `useUnreadCount(enabled)` (mounted + authed, and in shop context only once permissions resolve **and** grant `messaging`) and `useUnreadNotificationCount(mounted && isAuthenticated)`; counts are zeroed while disabled              |
| `useShellIdentity()`  | `{ displayName, avatarUrl, isShop, colorSeed, isReady, memberName, shopName }` from the `members` row / active shop — never `user_metadata`. "Resolved" is expressed through `data`/`isError`, never `isPending` (TanStack v5 keeps disabled queries pending forever)                           |
| `useSellEntry()`      | `{ onSell(opener), busy }` — one decision tree: busy → no-op; guest → `openGate('sell-guest', opener, { kind: 'sell' })`; shop ctx → `hasAccess('listings')` ? wizard : `openGate('sell-no-permission')`; `is_seller === false` → `openSellerOnboarding()`; otherwise `/dashboard/listings/new` |
| `useContextSwitch()`  | `{ activeContext, switchToShop(id, name), switchToMember() }` + the "Now acting as {name}" toast; never navigates; invalidation is `SessionEffects`' job                                                                                                                                        |
| `useLogout(redirect)` | `setSigningOut(true)` → `useContextStore.getState().reset()` → `await logout()` → `window.location.href = redirect` (`'/'` default, `'/?account_deleted=true'` for deletion). A thrown `logout()` clears `signingOut` and leaves the user where they were                                       |
| `useKeyboardOpen()`   | `useSyncExternalStore` over `visualViewport` `resize` only: open when `visualViewport.height < innerHeight * KEYBOARD_VIEWPORT_RATIO` (0.75). The old focus-based proxy was removed by owner ruling — the pill stays put when a search field is focused                                         |

Shared helpers used throughout: `useIsMounted()`, `useMediaQuery()` / `LG_MEDIA_QUERY` and `useAvailableHeight()` (`src/features/shared/hooks/`), and `MAIN_CONTENT_ID` / `SHELL_BOTTOM_PROBE_ID` / `MODAL_ROOT_ID` (`src/features/shared/constants/dom-ids.ts`).

## Components

| Component               | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app-shell`             | Composition only. Toggles `body.hasBottomBar` / `hasTopBar` / `hasTopBarDesktop` from the registry (DOM mutation in an effect, absent from server HTML by design), passes `hidden={keyboardOpen \|\| !config.bottomBar}` and `inert={anyOverlayOpen}` to the pill, mirrors `keyboardOpen` into the store, and skips the header entirely when both variants are `none`                                                                                                                                                                                                                                     |
| `session-effects`       | Mounts once: `useCartMerge`, `useRecentlyViewedMerge`, `useRealtimeUnreadCount`, `useRealtimeNotifications`, `useOnlineStatus`; subscribes to `useContextStore` and invalidates `['messages']` + `['orders']` on every context change; sign-out watcher (user → null always clears `pendingSell` and resets the auth-modal store, and additionally — while `!signingOut` and on `/dashboard*` — resets context, `router.replace('/')` and toasts "You've been signed out")                                                                                                                                |
| `auth-query-listener`   | Exports `AUTH_QUERY_PARAMS`. After `!isLoading`, reads the live `window.location`, strips every handled param in one `history.replaceState`, then acts (table below). Stripping first is what makes each param fire at most once per navigation                                                                                                                                                                                                                                                                                                                                                           |
| `auth-modals`           | The Log In / Create Your Account **BottomSheet** pair (DS overlay type 6 — an auth prompt raised mid-task from a tap belongs at the thumb; these were centered modals until the 2026-09-05 owner ruling). Restores focus to the gate's `returnFocusTo` itself, because `BottomSheet` has no such prop. `handleLoginSuccess`: `takeContinuation()` → `close()` → `href` ⇒ `router.push`, `sell` ⇒ `setPendingSell(true)`. An accepted invite toasts and pushes `/dashboard` (continuation discarded); a failed auto-accept toasts an error; a plain registration toasts "Welcome to Nessi!" then continues |
| `search-pill`           | Standalone parchment search affordance with a `tone` prop (`'dark'` default / `'light'`). **Not** part of the TopBar — the shell's own search is `site-search`. Rendered by the browse landing and the dev showcase. `flushSync(openSearch)` then focuses `#search-overlay-input` synchronously inside the tap so iOS shows the keyboard on the first tap                                                                                                                                                                                                                                                 |
| `site-search`           | The TopBar search at **both** breakpoints: a 44x44 icon toggle that discloses a parchment field row. The `<form role="search">` is always mounted, so exactly one search landmark exists per viewport. The expanded row is `position: absolute` over the sticky bar — it must never change the bar's height, because `--shell-top-inset` is derived from the 56px bar alone. Combobox `id="site-search"`; renders `DesktopSearchDropdown`                                                                                                                                                                 |
| `account-trigger`       | `--min-touch-target` (44px) placeholder until `isReady`; guest → `<button aria-label="Sign in">` → `openLogin({ returnFocusTo })`; member → `<Link href="/dashboard">` (below lg) + `<button id="shell-account-trigger" aria-haspopup="dialog" aria-expanded aria-controls="shell-account-menu">` (lg) wrapping a decorative `Avatar hasDot={accountDot}`. Accessible name flips to "Account, new notifications" when the dot is on; renders `AccountMenu`                                                                                                                                                |
| `account-menu`          | lg-only non-modal `<div role="dialog" aria-label="Account" id="shell-account-menu">`: identity block, `ContextSwitcher` (only when shops exist), links (Dashboard, Notifications + "New" pill, Inbox, Orders, Saved, Following, Listings + Sales, Payouts, Shop settings, Roles & permissions, Create a shop, Account settings), Log out. Arrow/Home/End roving focus, `aria-current="page"` via `getActiveHref`. Closes on Escape (focus → trigger), outside `mousedown`, `focusout` with a real `relatedTarget`, and when the session ends. Exports `canAccessShopFeature` for unit testing             |
| `context-switcher`      | `<ul role="listbox" aria-label="Act as">` of `<li role="option" aria-selected>` (member + every shop from `useShopsByMember`); APG selection-does-not-follow-focus — arrows/Home/End move focus only, Enter/Space/click select via `useContextSwitch`                                                                                                                                                                                                                                                                                                                                                     |
| `context-sheet`         | `BottomSheet title="Act as"` + `ContextSwitcher` + a `cta` "Done"; opened anywhere via `useShellStore.getState().openContextSheet()` (hub header row, listing-detail "Switch" buttons)                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `nav-gate-sheet`        | `BottomSheet` titled by reason ("Sign in to see your messages" / "…your saved gear" / "Sign in to sell your gear" / "Your role can't view messages for {shop}" / "Your role can't create listings for {shop}"). Keeps the last reason in state so the title survives the slide-out. Guest CTAs "Sign in" / "Create an account" `closeGate()` then, on the next frame, `openLogin`/`openRegister` with the gate's `returnFocusTo` + `continueWith`; `sell-guest` also links to `/sell`; no-permission → "Switch to my profile" (then `/dashboard/messages` or `setPendingSell(true)`) / "Stay in {shop}"   |
| `sell-entry-controller` | Renders `NavGateSheet` and the single `SellerOnboardingModal` (only when `user` exists; `onComplete('shop')` → `/dashboard/shop/create`, otherwise the wizard); runs the pending-sell continuation once `busy` clears                                                                                                                                                                                                                                                                                                                                                                                     |
| `sell-cta`              | Client "Get started" button for the Server Component `/sell`: guest → `openRegister(undefined, { returnFocusTo, continueWith: { kind: 'sell' } })` (the marketing page already made the pitch), otherwise `useSellEntry().onSell`                                                                                                                                                                                                                                                                                                                                                                         |

## URL contract (`AuthQueryListener`)

| Param                        | Guest                                                                      | Authenticated                                                        |
| ---------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `login=true`                 | `openLogin({ continueWith })`                                              | strip; `router.replace(returnTo)` when a valid `returnTo` is present |
| `register=true[&invite=tok]` | `openRegister(invite ?? undefined, { continueWith })`                      | bare: strip; with invite: `router.replace('/invite/<tok>')`          |
| `verified=true`              | toast "Email verified" / "Sign in to get started." + `openLogin()`         | toast "Email verified" / "Your email address is confirmed."          |
| `auth_error=true`            | toast error "We couldn't confirm your email" + `openLogin()`               | same toast, no sheet                                                 |
| `account_deleted=true`       | toast "Your account has been deleted" / "We're sorry to see you go."       | same                                                                 |
| `returnTo=<path>`            | `continueWith = { kind: 'href', href }` when `sanitizeReturnTo` accepts it | `router.replace(href)` when accepted                                 |

`sanitizeReturnTo` accepts only same-origin paths: no ASCII control character anywhere (`/[\x00-\x1f\x7f]/`), starts with `/`, not `//`, no `\`, no `://`. The control-character rule is load-bearing: the WHATWG URL parser strips tab/CR/LF before parsing, so `/\t/evil.com` would otherwise pass as a path and resolve to `https://evil.com/` — an open redirect during login. All handled params are removed in one `history.replaceState`. `src/proxy.ts` sends guests on `/dashboard*` and `/shop/transfer*` to `/?login=true&returnTo=<pathname + search>`.

## Insets, body classes and z tiers

- `AppShell` toggles `body.hasBottomBar`, `body.hasTopBar`, `body.hasTopBarDesktop` (absent in SSR HTML). `globals.scss` derives `--shell-bottom-inset` (pill clearance from `--shell-pill-clearance`; 0 at lg and on opt-out routes), `--shell-bottom-safe` (`env(safe-area-inset-bottom)`, or 0 under the pill) and the route-aware `--shell-top-inset` from them.
- `.content { padding-bottom: var(--shell-bottom-inset) }` is the only in-flow consumer. Fixed/sticky bottom elements use `bottom: var(--shell-bottom-inset); padding-bottom: calc(<own padding> + var(--shell-bottom-safe))`. Pre-merge check: `grep -rl -E 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -ln 'bottom: 0'` — every hit must pad. Measured shells read `#shell-bottom-probe.offsetHeight` (`useAvailableHeight`).
- Anything offset from the top uses `--shell-top-inset` (SideNav, sticky columns, onboarding min-height); the TopBar's own height is the private `--top-bar-height: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px))`, and it never reads the inset itself.
- Z tiers (`src/styles/variables/z-index.scss`): `--z-400` is reserved/unused, filter strip `--z-500` (SP2), BottomTabBar `--z-600`, **TopBar `--z-700`** (it shares the sheet-scrim tier deliberately: `position: sticky` creates a stacking context, so the account popover and search dropdown nested inside it are capped at the TopBar's own root-level tier and would otherwise be painted over by the pill at md–lg), sheet scrim/panel `--z-700`/`--z-800`, modal scrim/panel `--z-900`/`--z-1000`, the consolidated photo viewer `--z-1050`, toast `--z-1100`, tooltip `--z-1200` (also the focused skip link). No raw z-index values in modules.
- Surfaces: page `--surface-page`; cards/tiles/sheets `--surface-raised`; modals/menus/inputs/slide panels `--surface-overlay`; green bar `--surface-nav`; glass pill `--surface-nav-pill`; scrims `--scrim` / `--scrim-strong`.

## Data ownership

- Inbox dot: `useUnreadCount(enabled)` → `['messages','unread-count']`, enabled only when mounted and authenticated, and in shop context only once permissions have resolved **and** grant `messaging` — a 403 there would trigger context revocation.
- Account dot: `useUnreadNotificationCount(enabled)` → `['notifications','unread-count']` (per-user, cannot 403).
- Both keys are context- and auth-blind, so `useShellBadges` reports 0 whenever its query is disabled rather than surfacing a stale cached count.
- Realtime: `SessionEffects` is the only subscriber to `realtime-unread-<uid>` and `realtime-notifications-<uid>`; never mount `useRealtimeUnreadCount`/`useRealtimeNotifications` elsewhere (a second mount shares the channel and kills it on its first unmount).
- Context change: `SessionEffects` invalidates `['messages']` and `['orders']` for every writer of `useContextStore` (switcher, shop creation/deletion, member removal, revocation).
- Gating on permissions uses `useShopPermissions().isPending` (true before the first response), never `isLoading`.

## Conventions for pages

1. Register the route (`SHELL_ROUTES`) and extend the table test.
2. Render a `<div>` root and exactly one `<h1>`; never `<main>`; never `'use client'` in a `layout.tsx`.
3. Gate in-app entries with `useAuthModalStore.getState().openLogin({ continueWith })` / `openRegister(undefined, { continueWith })` or `useShellStore.getState().openGate(reason, opener, continueWith)` — always pass where the user was going; never push guests to `/dashboard/*`, never toast as the gate, never link to `/auth/login` or `/register`. Server-rendered CTAs that branch on auth use a small client child (the `SellCta` pattern).
4. Anything reading auth, the context store or storage renders behind `useIsMounted()` with a fixed-size placeholder; choose breakpoint markup with CSS, never `window.innerWidth`; `useMediaQuery` is for event handlers only.
5. Dots only in the shell; numeric badges inside pages (`QuickActionCard`, list tabs) with `--color-neutral-900` on accent; counts go into `aria-label`s.

## Testing

Every component and hook here has a `__tests__` file (happy-dom, `fireEvent`, `cleanup()` + `vi.clearAllMocks()`). Mock `@/features/auth/context` with a `vi.hoisted` state object and `next/navigation` (`usePathname`/`useRouter`/`useSearchParams`); import the real stores and `reset()` them in `beforeEach`; drive overlays with `useShellStore.setState(...)`; mock `@/libs/supabase/realtime`'s `subscribeToTable`; stub `matchMedia` for anything that calls `openGate` or `useMediaQuery`; create `#modal-root` before rendering sheets and modals. Decision logic lives in `routes.ts`, the stores and the hooks, so it is tested without rendering the app. The showcase (`/dev/components` §02, `navigation-showcase.tsx` + `hub-showcase.tsx`) renders the real `TopBar`, `BottomTabBar`, `SellFab`, gate triggers, account swatches and hub tiles — update it with every shell change.

## Documented DS deviations

Pill hidden on the two listing wizards and the message thread (each keeps an explicit exit); tab labels `--color-surface-900` and the Inbox dot `--color-accent-700` (the DS sand-800 / accent-500 swatches fail contrast on parchment); the detail bar shows the page title rather than the word "Nessi"; search is an icon toggle rather than an always-open field, at desktop as well as mobile; Sell sits in the TopBar's action cluster rather than inside `nav[Primary]` (it creates a listing, it is not a destination) and is lg-only, since the FAB is the entry point below that; the cart icon stays in the TopBar with its count.

## Related

- `src/features/context/CLAUDE.md` — context store, revocation
- `src/features/notifications/CLAUDE.md` — list key, unread count, `/dashboard/notifications`
- `src/features/dashboard/CLAUDE.md` — Account hub
- `src/features/auth/CLAUDE.md` — forms rendered inside `AuthModals`
- `src/styles/CLAUDE.md` — mobile-first rules, token layers
- `docs/launch-checklist.md` — SP1 deferrals

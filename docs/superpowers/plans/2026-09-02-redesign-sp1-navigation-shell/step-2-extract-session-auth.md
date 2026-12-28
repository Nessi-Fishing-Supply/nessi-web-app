# Step 2: Extract session/auth

Part of `../2026-09-02-redesign-sp1-navigation-shell.md` (read its Global Constraints and Execution rules first; the interface contract is `contract.md` in this folder). Spec: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` §9 step 2.

Creates `src/features/shell` (types, constants, the pure route registry, `useAuthModalStore` + `useShellStore` with `continueWith`/`pendingSell`, `sanitizeReturnTo`, `useLogout`, `SessionEffects`, `AuthQueryListener`, `AuthModals`) and mounts the three components in the root layout under `<Providers>`, with only `AuthQueryListener` inside `<Suspense fallback={null}>` (the root "Loading..." fallback is deleted). The Navbar keeps its markup but loses `useSearchParams`, both modals, the merge/realtime/heartbeat hooks and `handleLogout`; its login button calls `openLogin()`, its Log Out uses `useLogout()`, and its `SearchOverlay` is driven by `useShellStore`. `NotificationBell` drops its own `useRealtimeNotifications` call so `SessionEffects` is the single channel owner; the account page's logout and delete-account use `useLogout()` / `useLogout('/?account_deleted=true')`; `proxy.ts` sends guests to `/?login=true&returnTo=<encoded path>`. Tasks 2.1–2.9 are additive (nothing renders them yet), 2.10 swaps ownership atomically, 2.11–2.12 finish the consumers; the app builds and every existing test passes after each task. All code below was compiled (`tsc --noEmit`, strict), linted (eslint + stylelint), Prettier-checked and test-run (142 passing) against the real repo modules before being written down. Prerequisite: step 1 is merged — this step imports `LG_MEDIA_QUERY` from `src/features/shared/hooks/use-media-query.ts` and passes the `returnFocusTo` prop to `Modal`.

**Produces:** src/features/shell/types.ts: TabId, NavGateReason, GuestGateReason, Continuation, GateState, TopBarVariant, TopBarDesktopVariant; src/features/shell/constants.ts: BODY*CLASS_BOTTOM_BAR, BODY_CLASS_TOP_BAR, BODY_CLASS_TOP_BAR_DESKTOP, ACCOUNT_TRIGGER_ID, ACCOUNT_MENU_ID, KEYBOARD_CLOSE_DEBOUNCE_MS, KEYBOARD_VIEWPORT_RATIO; src/features/shell/config/routes.ts: TabDef, TABS, RouteMatch, ShellConfig, ShellRoute, DEFAULT_SHELL_CONFIG, DASHBOARD_TITLES, SHELL_ROUTES, getDashboardTitle, getShellConfig, type TabId (re-export); src/features/shell/stores/auth-modal-store.ts: default useAuthModalStore (createSelectors), AuthModalKind, AuthModalOpenOptions, AuthModalState, type Continuation (re-export); src/features/shell/stores/shell-store.ts: default useShellStore (createSelectors), ShellState, selectAnyShellOverlayOpen, types NavGateReason/Continuation/GateState (re-export); src/features/shell/utils/sanitize-return-to.ts: sanitizeReturnTo; src/features/shell/hooks/use-logout.ts: useLogout; src/features/shell/components/session-effects/index.tsx: default SessionEffects; src/features/shell/components/auth-query-listener/index.tsx: default AuthQueryListener, AUTH_QUERY_PARAMS; src/features/shell/components/auth-modals/index.tsx: default AuthModals (ids login-title, register-title); src/features/shell/components/auth-modals/auth-modals.module.scss: .modalHeader; src/features/shell/CLAUDE.md (stub; rewritten in step 8); src/app/(frontend)/layout.tsx: mounts SessionEffects, <Suspense fallback={null}><AuthQueryListener/></Suspense>, AuthModals (root Loading... fallback removed); src/components/navigation/navbar/index.tsx: SearchOverlay driven by useShellStore.searchOverlayOpen/openSearch/closeSearch; login button calls openLogin(); Log Out uses useLogout(); src/proxy.ts: guest redirect /?login=true&returnTo=<encoded pathname+search> for /dashboard/* and /shop/transfer/\_

**Consumes:** LG_MEDIA_QUERY from src/features/shared/hooks/use-media-query.ts (step 1); Modal prop returnFocusTo?: HTMLElement | null from src/components/layout/modal/index.tsx (step 1); createSelectors (src/libs/create-selectors.ts); useContextStore, ActiveContext (src/features/context/stores/context-store.ts); logout (src/features/auth/services/auth.ts); useAuth (src/features/auth/context.tsx); useToast (src/components/indicators/toast/context.tsx); useCartMerge (src/features/cart/hooks/use-cart-merge.ts); useRecentlyViewedMerge (src/features/recently-viewed/hooks/use-recently-viewed-merge.ts); useRealtimeUnreadCount (src/features/messaging/hooks/use-realtime-unread-count.ts); useRealtimeNotifications (src/features/notifications/hooks/use-realtime-notifications.ts); useOnlineStatus (src/features/messaging/hooks/use-online-status.ts); LoginForm (src/features/auth/components/login-form/index.tsx); RegisterForm (src/features/auth/components/registration-form/index.tsx); Button (src/components/controls/button/index.tsx); SearchOverlay (src/features/listings/components/search-overlay/index.tsx); subscribeToTable (src/libs/supabase/realtime.ts) — mocked in tests; HiOutlineHome, HiHome, HiOutlineSearch, HiSearch, HiOutlineChatAlt2, HiChatAlt2, HiOutlineHeart, HiHeart (react-icons/hi)

---

# Step 2 — Extract session/auth (`features/shell`)

**Prerequisite:** step 1 merged (`src/features/shared/hooks/use-media-query.ts` exporting `LG_MEDIA_QUERY`; `Modal` accepting `returnFocusTo?: HTMLElement | null`). If `pnpm typecheck` reports `Property 'returnFocusTo' does not exist` in Task 2.9, step 1 is not on your branch.

**Conventions for every task:** kebab-case files; tests in `__tests__/`; `cleanup()` + `vi.clearAllMocks()` in `beforeEach`; `fireEvent`; real stores driven with `getState()`/`setState`/`reset()`; run `pnpm exec prettier --write <files>` before committing (CI runs `format:check` on `src/**` and every `CLAUDE.md`).

**Contract note (binding):** `useAuthModalStore.close()` clears `continueWith`, so `AuthModals` calls `takeContinuation()` **before** `close()`. The observable contract from the spec holds (modal closed, `router.push(href)` fires, continuation is null afterwards, a dismissed modal never continues).

**Deviation from the contract text, documented:** `SessionEffects` compares contexts semantically (`type` + `shopId`) instead of by object identity, so `switchToMember()` while already a member does not invalidate `['messages']`/`['orders']`. Every real switch still invalidates both prefixes (tested).

---

### Task 2.1: Shell domain scaffold — types, constants, CLAUDE.md stub

**Files:**

- Create: `src/features/shell/types.ts`
- Create: `src/features/shell/constants.ts`
- Create: `src/features/shell/CLAUDE.md`

**Interfaces:**

- Consumes: nothing
- Produces: `TabId`, `NavGateReason`, `GuestGateReason`, `Continuation`, `GateState`, `TopBarVariant`, `TopBarDesktopVariant` (`@/features/shell/types`); `BODY_CLASS_BOTTOM_BAR`, `BODY_CLASS_TOP_BAR`, `BODY_CLASS_TOP_BAR_DESKTOP`, `ACCOUNT_TRIGGER_ID`, `ACCOUNT_MENU_ID`, `KEYBOARD_CLOSE_DEBOUNCE_MS`, `KEYBOARD_VIEWPORT_RATIO` (`@/features/shell/constants`)

- [ ] **Step 1: Verify the domain does not exist yet**
      Run: `ls src/features/shell`
      Expected: `No such file or directory`

- [ ] **Step 2: Write the three files**

`src/features/shell/types.ts`:

```ts
export type TabId = 'home' | 'browse' | 'inbox' | 'saved';

export type NavGateReason =
  | 'inbox-guest'
  | 'saved-guest'
  | 'sell-guest'
  | 'inbox-no-permission'
  | 'sell-no-permission';

export type GuestGateReason = Extract<NavGateReason, 'inbox-guest' | 'saved-guest' | 'sell-guest'>;

/** Where the user was going when a gate or auth modal interrupted them. */
export type Continuation = { kind: 'href'; href: string } | { kind: 'sell' };

export interface GateState {
  reason: NavGateReason;
  returnFocusTo: HTMLElement | null;
  continueWith: Continuation | null;
}

export type TopBarVariant = 'brand' | 'detail' | 'minimal' | 'none';
export type TopBarDesktopVariant = 'brand' | 'minimal' | 'none';
```

`src/features/shell/constants.ts`:

```ts
export const BODY_CLASS_BOTTOM_BAR = 'hasBottomBar';
export const BODY_CLASS_TOP_BAR = 'hasTopBar';
export const BODY_CLASS_TOP_BAR_DESKTOP = 'hasTopBarDesktop';
export const ACCOUNT_TRIGGER_ID = 'shell-account-trigger';
export const ACCOUNT_MENU_ID = 'shell-account-menu';
export const KEYBOARD_CLOSE_DEBOUNCE_MS = 150;
/** visualViewport.height < innerHeight * ratio ⇒ the on-screen keyboard is open. */
export const KEYBOARD_VIEWPORT_RATIO = 0.75;
```

`src/features/shell/CLAUDE.md` (no tables — keeps it Prettier-stable; step 8 rewrites it):

```md
# Shell Feature

## Overview

The shell owns everything that used to live in the 567-line `Navbar` but is not navigation chrome: session-wide hooks, the auth modals, the `?login`/`?register` URL contract and sign-out. It is the foundation for the SP1 navigation shell (`docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md`). This file is a stub — step 8 of SP1 rewrites it once the TopBar, BottomTabBar and Account Hub have landed.

## Architecture (step 2)

- **types.ts** — `TabId`, `NavGateReason`, `GuestGateReason`, `Continuation`, `GateState`, `TopBarVariant`, `TopBarDesktopVariant`
- **constants.ts** — body class names, account trigger/menu ids, keyboard heuristic constants
- **config/routes.ts** — pure route registry: `TABS`, `SHELL_ROUTES`, `DEFAULT_SHELL_CONFIG`, `DASHBOARD_TITLES`, `getDashboardTitle()`, `getShellConfig(pathname)`. No effects; table-tested.
- **stores/auth-modal-store.ts** — `useAuthModalStore` (Zustand + `createSelectors`, not persisted): which auth modal is open, the invite token, `returnFocusTo`, and the post-login `continueWith` continuation
- **stores/shell-store.ts** — `useShellStore` (not persisted): search overlay, account menu, context sheet, seller onboarding, `gate`, `pendingSell`, `keyboardOpen`, `signingOut`; `openGate()` short-circuits guest reasons to the login modal at `lg`
- **utils/sanitize-return-to.ts** — same-origin path check for `?returnTo=`
- **hooks/use-logout.ts** — `useLogout(redirectTo = '/')`: the single sign-out implementation
- **components/session-effects/** — renders `null`; mounts `useCartMerge`, `useRecentlyViewedMerge`, `useRealtimeUnreadCount`, `useRealtimeNotifications`, `useOnlineStatus`, the context-change query invalidation and the sign-out watcher. **The only subscriber of the two realtime channels.**
- **components/auth-query-listener/** — renders `null`; the only `useSearchParams` consumer in the shell (mounted under `<Suspense fallback={null}>`). Handles `login`, `register`, `invite`, `verified`, `auth_error`, `account_deleted`, `returnTo`, then strips them in one `history.replaceState`.
- **components/auth-modals/** — the Login/Register `Modal` pair; runs the continuation on success

## URL contract

- `?login=true[&returnTo=<same-origin path>]` — guest: login modal (continues to `returnTo` after sign-in); member: strip, and `router.replace(returnTo)` when valid
- `?register=true[&invite=<token>]` — guest: register modal; member with invite: `router.replace('/invite/<token>')`
- `?verified=true`, `?auth_error=true`, `?account_deleted=true` — toast (+ login modal for guests on the first two)
- The proxy sends guests from `/dashboard/*` and `/shop/transfer/*` to `/?login=true&returnTo=<encoded pathname + search>`

## Key patterns

- In-app auth gates call `useAuthModalStore.getState().openLogin({ continueWith })` / `openRegister(undefined, { continueWith })` — always pass where the user was going. Never link to `/auth/login` or `/register`.
- `close()` clears the continuation (a dismissed modal never continues); `takeContinuation()` returns it exactly once — call it **before** `close()`.
- Intentional sign-outs go through `useLogout`, which sets `signingOut` first so the `SessionEffects` watcher does not toast or soft-navigate during the synchronous `SIGNED_OUT` event.
```

- [ ] **Step 3: Verify**
      Run: `pnpm typecheck && pnpm exec prettier --check src/features/shell/CLAUDE.md src/features/shell/types.ts src/features/shell/constants.ts`
      Expected: clean, `All matched files use Prettier code style!`

- [ ] **Step 4: Commit**

```bash
git add src/features/shell/types.ts src/features/shell/constants.ts src/features/shell/CLAUDE.md
git commit -m "feat(shell): scaffold shell domain — types, constants, CLAUDE.md stub"
```

---

### Task 2.2: Route registry `config/routes.ts`

**Files:**

- Create: `src/features/shell/config/routes.ts`
- Test: `src/features/shell/config/__tests__/routes.test.ts`

**Interfaces:**

- Consumes: `TabId`, `GuestGateReason`, `TopBarVariant`, `TopBarDesktopVariant` (Task 2.1); `IconType` from `react-icons`; `HiOutlineHome/HiHome/HiOutlineSearch/HiSearch/HiOutlineChatAlt2/HiChatAlt2/HiOutlineHeart/HiHeart` from `react-icons/hi`
- Produces: `TabDef`, `TABS`, `RouteMatch`, `ShellConfig`, `ShellRoute`, `DEFAULT_SHELL_CONFIG`, `DASHBOARD_TITLES`, `SHELL_ROUTES`, `getDashboardTitle(pathname): string`, `getShellConfig(pathname): ShellConfig`, re-export `TabId`

- [ ] **Step 1: Write the failing test** — `src/features/shell/config/__tests__/routes.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import {
  DASHBOARD_TITLES,
  DEFAULT_SHELL_CONFIG,
  SHELL_ROUTES,
  TABS,
  getDashboardTitle,
  getShellConfig,
  type ShellConfig,
} from '../routes';

type Expected = Pick<ShellConfig, 'activeTab' | 'bottomBar' | 'topBar' | 'topBarDesktop'> &
  Partial<Pick<ShellConfig, 'detailTitle' | 'backHref' | 'backLabel'>>;

const brand = (activeTab: ShellConfig['activeTab'] = null): Expected => ({
  activeTab,
  bottomBar: true,
  topBar: 'brand',
  topBarDesktop: 'brand',
});

const detail = (
  detailTitle: string,
  activeTab: ShellConfig['activeTab'] = null,
  backHref = '/dashboard',
  backLabel = 'Back to account',
): Expected => ({
  activeTab,
  bottomBar: true,
  topBar: 'detail',
  topBarDesktop: 'brand',
  detailTitle,
  backHref,
  backLabel,
});

const minimal: Expected = {
  activeTab: null,
  bottomBar: false,
  topBar: 'minimal',
  topBarDesktop: 'minimal',
};

const wizard: Expected = {
  activeTab: null,
  bottomBar: false,
  topBar: 'none',
  topBarDesktop: 'none',
};

const TABLE: Array<[string, Expected]> = [
  ['/', brand('home')],
  ['/search', brand('browse')],
  ['/search/', brand('browse')],
  ['/category/rods', brand('browse')],
  ['/sell', brand()],
  ['/member/alex', brand()],
  ['/shop/reel-deals', brand()],
  ['/shop/transfer/tok', minimal],
  ['/listing/abc', brand()],
  ['/cart', brand()],
  ['/unknown-route', brand()],
  ['/dashboard', detail('Account', null, '/', 'Back to home')],
  ['/dashboard/', detail('Account', null, '/', 'Back to home')],
  ['/dashboard/messages', detail('Inbox', 'inbox')],
  [
    '/dashboard/messages/abc',
    { activeTab: 'inbox', bottomBar: false, topBar: 'none', topBarDesktop: 'brand' },
  ],
  ['/dashboard/watchlist', detail('Saved', 'saved')],
  ['/dashboard/following', detail('Following', 'saved')],
  ['/dashboard/notifications', detail('Notifications')],
  ['/dashboard/account', detail('Account settings')],
  [
    '/dashboard/account/blocked-members',
    detail('Blocked members', null, '/dashboard/account', 'Back to account settings'),
  ],
  ['/dashboard/listings', detail('Listings')],
  ['/dashboard/listings/new', wizard],
  ['/dashboard/listings/abc/edit', wizard],
  ['/dashboard/orders', detail('Orders')],
  ['/dashboard/sales', detail('Sales')],
  ['/dashboard/payouts', detail('Payouts')],
  ['/dashboard/shop/create', detail('Create a shop')],
  ['/dashboard/shop/settings', detail('Shop settings')],
  ['/dashboard/shop/roles', detail('Roles & permissions')],
  ['/dashboard/something-new', detail('Account')],
  ['/onboarding', minimal],
  ['/auth/reset-password', minimal],
  ['/invite/tok', minimal],
];

describe('getShellConfig', () => {
  it.each(TABLE)('%s', (pathname, expected) => {
    const config = getShellConfig(pathname);
    expect(config.activeTab).toBe(expected.activeTab);
    expect(config.bottomBar).toBe(expected.bottomBar);
    expect(config.topBar).toBe(expected.topBar);
    expect(config.topBarDesktop).toBe(expected.topBarDesktop);
    expect(config.detailTitle).toBe(expected.detailTitle);
    expect(config.backHref).toBe(expected.backHref);
    expect(config.backLabel).toBe(expected.backLabel);
  });

  it('falls back to the default config (brand + pill) for unregistered paths', () => {
    expect(getShellConfig('/nowhere')).toEqual(DEFAULT_SHELL_CONFIG);
  });

  it('never mutates DEFAULT_SHELL_CONFIG', () => {
    getShellConfig('/dashboard/orders');
    expect(DEFAULT_SHELL_CONFIG).toEqual({
      activeTab: null,
      bottomBar: true,
      topBar: 'brand',
      topBarDesktop: 'brand',
    });
  });
});

describe('SHELL_ROUTES', () => {
  it('documents every row that hides the pill or a top bar', () => {
    for (const route of SHELL_ROUTES) {
      const hides =
        route.config.bottomBar === false ||
        route.config.topBar === 'none' ||
        route.config.topBarDesktop === 'none';
      if (hides) expect(route.note, JSON.stringify(route.match)).toBeTruthy();
    }
  });
});

describe('getDashboardTitle', () => {
  it('picks the longest matching key', () => {
    expect(getDashboardTitle('/dashboard/account/blocked-members')).toBe('Blocked members');
    expect(getDashboardTitle('/dashboard/orders/123')).toBe('Orders');
    expect(getDashboardTitle('/dashboard/shop/roles')).toBe('Roles & permissions');
  });

  it('falls back to Account', () => {
    expect(getDashboardTitle('/dashboard/unknown')).toBe('Account');
    expect(getDashboardTitle('/elsewhere')).toBe('Account');
  });

  it('has the fourteen titles', () => {
    expect(Object.keys(DASHBOARD_TITLES)).toHaveLength(14);
  });
});

describe('TABS', () => {
  it('is ordered home, browse, inbox, saved with the contract hrefs', () => {
    expect(TABS.map((t) => t.id)).toEqual(['home', 'browse', 'inbox', 'saved']);
    expect(TABS.map((t) => t.href)).toEqual([
      '/',
      '/search',
      '/dashboard/messages',
      '/dashboard/watchlist',
    ]);
  });

  it('gates only Inbox and Saved', () => {
    expect(TABS.map((t) => t.auth)).toEqual(['public', 'public', 'member', 'member']);
    expect(TABS.map((t) => t.gateReason)).toEqual([
      undefined,
      undefined,
      'inbox-guest',
      'saved-guest',
    ]);
  });

  it.each([
    ['/', ['home']],
    ['/search', ['browse']],
    ['/search?q=rod', ['browse']],
    ['/category/rods', ['browse']],
    ['/dashboard/messages', ['inbox']],
    ['/dashboard/messages/abc', ['inbox']],
    ['/dashboard/watchlist', ['saved']],
    ['/dashboard/following', ['saved']],
    ['/listing/abc', []],
  ])('isActive(%s) → %j', (pathname, active) => {
    expect(TABS.filter((t) => t.isActive(pathname)).map((t) => t.id)).toEqual(active);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
      Run: `pnpm vitest run src/features/shell/config/__tests__/routes.test.ts`
      Expected: FAIL — `Failed to resolve import "../routes" … Does the file exist?`

- [ ] **Step 3: Write the implementation** — `src/features/shell/config/routes.ts`

```ts
import type { IconType } from 'react-icons';
import {
  HiChatAlt2,
  HiHeart,
  HiHome,
  HiOutlineChatAlt2,
  HiOutlineHeart,
  HiOutlineHome,
  HiOutlineSearch,
  HiSearch,
} from 'react-icons/hi';
import type {
  GuestGateReason,
  TabId,
  TopBarDesktopVariant,
  TopBarVariant,
} from '@/features/shell/types';

export type { TabId };

export interface TabDef {
  id: TabId;
  label: 'Home' | 'Browse' | 'Inbox' | 'Saved';
  href: '/' | '/search' | '/dashboard/messages' | '/dashboard/watchlist';
  icon: IconType;
  activeIcon: IconType;
  isActive: (pathname: string) => boolean;
  auth: 'public' | 'member';
  gateReason?: Extract<GuestGateReason, 'inbox-guest' | 'saved-guest'>;
}

export const TABS: readonly TabDef[] = [
  {
    id: 'home',
    label: 'Home',
    href: '/',
    icon: HiOutlineHome,
    activeIcon: HiHome,
    isActive: (pathname) => pathname === '/',
    auth: 'public',
  },
  {
    id: 'browse',
    label: 'Browse',
    href: '/search',
    icon: HiOutlineSearch,
    activeIcon: HiSearch,
    isActive: (pathname) => pathname.startsWith('/search') || pathname.startsWith('/category/'),
    auth: 'public',
  },
  {
    id: 'inbox',
    label: 'Inbox',
    href: '/dashboard/messages',
    icon: HiOutlineChatAlt2,
    activeIcon: HiChatAlt2,
    isActive: (pathname) => pathname.startsWith('/dashboard/messages'),
    auth: 'member',
    gateReason: 'inbox-guest',
  },
  {
    id: 'saved',
    label: 'Saved',
    href: '/dashboard/watchlist',
    icon: HiOutlineHeart,
    activeIcon: HiHeart,
    isActive: (pathname) =>
      pathname.startsWith('/dashboard/watchlist') || pathname.startsWith('/dashboard/following'),
    auth: 'member',
    gateReason: 'saved-guest',
  },
];

export type RouteMatch =
  | { exact: string }
  | { prefix: string }
  | { test: (pathname: string) => boolean };

export interface ShellConfig {
  activeTab: TabId | null;
  /** Floating pill below lg; never rendered at lg. */
  bottomBar: boolean;
  /** TopBar variant below lg. */
  topBar: TopBarVariant;
  /** TopBar variant at lg and up. */
  topBarDesktop: TopBarDesktopVariant;
  detailTitle?: string;
  backHref?: string;
  backLabel?: string;
}

export interface ShellRoute {
  match: RouteMatch;
  /** exact rows 100, test rows 90, '/shop/transfer/' 30, other prefixes 20, '/dashboard/' 10. */
  specificity: number;
  config: Partial<ShellConfig>;
  /** Required on every row that hides the pill or a top bar (a DS deviation). */
  note?: string;
}

export const DEFAULT_SHELL_CONFIG: ShellConfig = {
  activeTab: null,
  bottomBar: true,
  topBar: 'brand',
  topBarDesktop: 'brand',
};

export const DASHBOARD_TITLES: Record<string, string> = {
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
};

const MINIMAL_FLOW: Partial<ShellConfig> = {
  bottomBar: false,
  topBar: 'minimal',
  topBarDesktop: 'minimal',
};

const FULL_SCREEN_WIZARD: Partial<ShellConfig> = {
  bottomBar: false,
  topBar: 'none',
  topBarDesktop: 'none',
};

export const SHELL_ROUTES: readonly ShellRoute[] = [
  { match: { exact: '/' }, specificity: 100, config: { activeTab: 'home' } },
  { match: { prefix: '/search' }, specificity: 20, config: { activeTab: 'browse' } },
  { match: { prefix: '/category/' }, specificity: 20, config: { activeTab: 'browse' } },
  { match: { exact: '/sell' }, specificity: 100, config: {} },
  { match: { prefix: '/member/' }, specificity: 20, config: {} },
  {
    match: { prefix: '/shop/transfer/' },
    specificity: 30,
    config: MINIMAL_FLOW,
    note: 'Linear ownership-transfer flow: logo link only, no pill. Exit = the flow itself.',
  },
  { match: { prefix: '/shop/' }, specificity: 20, config: {} },
  { match: { prefix: '/listing/' }, specificity: 20, config: {} },
  { match: { exact: '/cart' }, specificity: 100, config: {} },
  {
    match: { exact: '/dashboard' },
    specificity: 100,
    config: { topBar: 'detail', detailTitle: 'Account', backHref: '/', backLabel: 'Back to home' },
  },
  {
    match: { exact: '/dashboard/messages' },
    specificity: 100,
    config: { activeTab: 'inbox', topBar: 'detail', detailTitle: 'Inbox' },
  },
  {
    match: { test: (pathname) => /^\/dashboard\/messages\/[^/]+$/.test(pathname) },
    specificity: 90,
    config: { activeTab: 'inbox', bottomBar: false, topBar: 'none' },
    note: 'Message thread: the page owns its back header and the compose bar owns the bottom (DS deviation).',
  },
  {
    match: { exact: '/dashboard/watchlist' },
    specificity: 100,
    config: { activeTab: 'saved', topBar: 'detail', detailTitle: 'Saved' },
  },
  {
    match: { exact: '/dashboard/following' },
    specificity: 100,
    config: { activeTab: 'saved', topBar: 'detail', detailTitle: 'Following' },
  },
  {
    match: { exact: '/dashboard/notifications' },
    specificity: 100,
    config: { topBar: 'detail', detailTitle: 'Notifications' },
  },
  {
    match: { exact: '/dashboard/account' },
    specificity: 100,
    config: { topBar: 'detail', detailTitle: 'Account settings' },
  },
  {
    match: { exact: '/dashboard/account/blocked-members' },
    specificity: 100,
    config: {
      topBar: 'detail',
      detailTitle: 'Blocked members',
      backHref: '/dashboard/account',
      backLabel: 'Back to account settings',
    },
  },
  {
    match: { exact: '/dashboard/listings/new' },
    specificity: 100,
    config: FULL_SCREEN_WIZARD,
    note: 'Create wizard owns its sticky header + fixed footer; exit = "Save draft and exit" → /dashboard/listings (DS deviation).',
  },
  {
    match: { test: (pathname) => /^\/dashboard\/listings\/[^/]+\/edit$/.test(pathname) },
    specificity: 90,
    config: FULL_SCREEN_WIZARD,
    note: 'Edit wizard owns its sticky header + fixed footer; exit = Cancel → /dashboard/listings (DS deviation).',
  },
  { match: { prefix: '/dashboard/' }, specificity: 10, config: { topBar: 'detail' } },
  {
    match: { exact: '/onboarding' },
    specificity: 100,
    config: MINIMAL_FLOW,
    note: 'Onboarding wizard: logo link only; step footers own the bottom (DS deviation).',
  },
  {
    match: { prefix: '/auth/' },
    specificity: 20,
    config: MINIMAL_FLOW,
    note: 'Password recovery: logo link only (DS deviation).',
  },
  {
    match: { prefix: '/invite/' },
    specificity: 20,
    config: MINIMAL_FLOW,
    note: 'Invite acceptance: logo link only (DS deviation).',
  },
];

function normalisePathname(pathname: string): string {
  const stripped = pathname.replace(/\/+$/, '');
  return stripped === '' ? '/' : stripped;
}

function matches(match: RouteMatch, pathname: string): boolean {
  if ('exact' in match) return pathname === match.exact;
  if ('prefix' in match) return pathname.startsWith(match.prefix);
  return match.test(pathname);
}

/** Longest matching key of DASHBOARD_TITLES; falls back to 'Account'. */
export function getDashboardTitle(pathname: string): string {
  const p = normalisePathname(pathname);
  let best: string | null = null;
  for (const key of Object.keys(DASHBOARD_TITLES)) {
    if (p === key || p.startsWith(`${key}/`)) {
      if (best === null || key.length > best.length) best = key;
    }
  }
  return best === null ? 'Account' : DASHBOARD_TITLES[best];
}

export function getShellConfig(pathname: string): ShellConfig {
  const p = normalisePathname(pathname);
  let winner: ShellRoute | null = null;
  for (const route of SHELL_ROUTES) {
    if (!matches(route.match, p)) continue;
    // Ties go to the first row in the array.
    if (winner === null || route.specificity > winner.specificity) winner = route;
  }
  const config: ShellConfig = { ...DEFAULT_SHELL_CONFIG, ...(winner?.config ?? {}) };
  if (config.topBar === 'detail') {
    config.detailTitle ??= getDashboardTitle(p);
    config.backHref ??= '/dashboard';
    config.backLabel ??= 'Back to account';
  }
  return config;
}
```

- [ ] **Step 4: Run test to verify it passes**
      Run: `pnpm vitest run src/features/shell/config/__tests__/routes.test.ts`
      Expected: PASS (55 tests)

- [ ] **Step 5: Lint + typecheck**
      Run: `pnpm exec eslint src/features/shell/config && pnpm typecheck`
      Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/config
git commit -m "feat(shell): add pure route registry with TABS, SHELL_ROUTES and getShellConfig"
```

---

### Task 2.3: `sanitizeReturnTo`

**Files:**

- Create: `src/features/shell/utils/sanitize-return-to.ts`
- Test: `src/features/shell/utils/__tests__/sanitize-return-to.test.ts`

**Interfaces:**

- Consumes: nothing
- Produces: `sanitizeReturnTo(raw: string | null | undefined): string | null`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { sanitizeReturnTo } from '../sanitize-return-to';

describe('sanitizeReturnTo', () => {
  it.each([
    ['/dashboard/orders?x=1', '/dashboard/orders?x=1'],
    ['/', '/'],
    ['/dashboard/messages/abc#reply', '/dashboard/messages/abc#reply'],
  ])('accepts %s', (input, expected) => {
    expect(sanitizeReturnTo(input)).toBe(expected);
  });

  it.each([
    ['protocol-relative', '//evil.com'],
    ['absolute https', 'https://evil.com'],
    ['backslash trick', '/\\evil.com'],
    ['scheme without slashes', 'javascript:alert(1)'],
    ['relative path', 'dashboard/orders'],
    ['empty string', ''],
    ['null', null],
    ['undefined', undefined],
    ['control character embedded mid-path', '/dashboard/or\tders?x=1'],
  ])('rejects %s', (_label, input) => {
    expect(sanitizeReturnTo(input)).toBeNull();
  });

  // The WHATWG URL parser (used by `new URL()` and every browser) strips tab,
  // CR and LF before parsing. A payload shaped like "/\t/evil.com" looks like
  // a same-origin path to a naive check but resolves off-origin the instant
  // it is navigated to — that's the open-redirect this guard must close.
  it.each([
    ['tab-prefixed', '/\t/evil.com'],
    ['newline-prefixed', '/\n/evil.com'],
    ['carriage-return-prefixed', '/\r/evil.com'],
  ])(
    'rejects %s control-character payloads that the URL parser would strip into an open redirect',
    (_label, input) => {
      expect(sanitizeReturnTo(input)).toBeNull();

      // Prove the consequence, not just the return value: without this guard,
      // the payload resolves to a different origin than the app.
      const resolved = new URL(input, 'https://nessi.example');
      expect(resolved.origin).not.toBe('https://nessi.example');
      expect(resolved.origin).toBe('https://evil.com');
    },
  );
});
```

- [ ] **Step 2: Run test to verify it fails**
      Run: `pnpm vitest run src/features/shell/utils/__tests__/sanitize-return-to.test.ts`
      Expected: FAIL — `Failed to resolve import "../sanitize-return-to"`

- [ ] **Step 3: Write the implementation** — `src/features/shell/utils/sanitize-return-to.ts`

```ts
/**
 * Same-origin path check used by AuthQueryListener for `?returnTo=`.
 * Input is the already-decoded searchParams value. Returns the path when it is
 * safe to navigate to, otherwise null (failures are dropped silently).
 *
 * Rejects any ASCII control character (the C0 range plus DEL) up front. The
 * WHATWG URL parser strips tab, CR and LF before parsing, so a value like
 * "/\t/evil.com" looks like a same-origin path to naive checks but resolves
 * to https://evil.com/ the moment it reaches `new URL()` or a browser
 * navigation — an open redirect. Rejecting the full control-character range,
 * not only the three characters the parser strips today, is the safe
 * direction: a legitimate in-app path never contains one, and it keeps this
 * guard correct even if parser stripping behaviour widens in the future.
 */
export function sanitizeReturnTo(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  if (/[\x00-\x1f\x7f]/.test(raw)) return null;
  if (!raw.startsWith('/')) return null;
  if (raw.startsWith('//')) return null;
  if (raw.includes('\\')) return null;
  if (raw.includes('://')) return null;
  return raw;
}
```

- [ ] **Step 4: Run test to verify it passes**
      Run: `pnpm vitest run src/features/shell/utils/__tests__/sanitize-return-to.test.ts`
      Expected: PASS (15 tests)

- [ ] **Step 5: Lint + typecheck**
      Run: `pnpm exec eslint src/features/shell/utils && pnpm typecheck`
      Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/utils
git commit -m "feat(shell): add sanitizeReturnTo same-origin path check"
```

---

### Task 2.4: `useAuthModalStore`

**Files:**

- Create: `src/features/shell/stores/auth-modal-store.ts`
- Test: `src/features/shell/stores/__tests__/auth-modal-store.test.ts`

**Interfaces:**

- Consumes: `createSelectors` (`@/libs/create-selectors`, default export); `Continuation` (Task 2.1)
- Produces: default export `useAuthModalStore` (createSelectors-wrapped; `useAuthModalStore.use.modal()` etc.); `AuthModalKind`, `AuthModalOpenOptions`, `AuthModalState`; re-export type `Continuation`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import useAuthModalStore from '../auth-modal-store';

beforeEach(() => {
  useAuthModalStore.getState().reset();
});

describe('useAuthModalStore', () => {
  it('starts closed with no continuation', () => {
    const s = useAuthModalStore.getState();
    expect(s.modal).toBeNull();
    expect(s.inviteToken).toBeNull();
    expect(s.returnFocusTo).toBeNull();
    expect(s.continueWith).toBeNull();
  });

  it('openLogin() with no options opens login and clears everything else', () => {
    useAuthModalStore.getState().openRegister('tok', {
      continueWith: { kind: 'sell' },
      returnFocusTo: document.createElement('button'),
    });
    useAuthModalStore.getState().openLogin();
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.inviteToken).toBeNull();
    expect(s.returnFocusTo).toBeNull();
    expect(s.continueWith).toBeNull();
  });

  it('openLogin(opts) records returnFocusTo and continueWith', () => {
    const opener = document.createElement('button');
    useAuthModalStore.getState().openLogin({
      returnFocusTo: opener,
      continueWith: { kind: 'href', href: '/dashboard/messages' },
    });
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.returnFocusTo).toBe(opener);
    expect(s.continueWith).toEqual({ kind: 'href', href: '/dashboard/messages' });
  });

  it('the latest gate wins', () => {
    useAuthModalStore.getState().openLogin({ continueWith: { kind: 'href', href: '/a' } });
    useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } });
    expect(useAuthModalStore.getState().continueWith).toEqual({ kind: 'sell' });
  });

  it('openRegister(token, opts) opens register with the invite token', () => {
    useAuthModalStore.getState().openRegister('abc', { continueWith: { kind: 'sell' } });
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('register');
    expect(s.inviteToken).toBe('abc');
    expect(s.continueWith).toEqual({ kind: 'sell' });
  });

  it('openRegister() without a token stores null', () => {
    useAuthModalStore.getState().openRegister();
    expect(useAuthModalStore.getState().inviteToken).toBeNull();
    useAuthModalStore.getState().openRegister(undefined);
    expect(useAuthModalStore.getState().inviteToken).toBeNull();
  });

  it('switchToLogin keeps returnFocusTo + continueWith and drops the invite token', () => {
    const opener = document.createElement('button');
    useAuthModalStore
      .getState()
      .openRegister('abc', { returnFocusTo: opener, continueWith: { kind: 'sell' } });
    useAuthModalStore.getState().switchToLogin();
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.inviteToken).toBeNull();
    expect(s.returnFocusTo).toBe(opener);
    expect(s.continueWith).toEqual({ kind: 'sell' });
  });

  it('switchToRegister keeps returnFocusTo + continueWith', () => {
    const opener = document.createElement('button');
    useAuthModalStore
      .getState()
      .openLogin({ returnFocusTo: opener, continueWith: { kind: 'href', href: '/x' } });
    useAuthModalStore.getState().switchToRegister();
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('register');
    expect(s.returnFocusTo).toBe(opener);
    expect(s.continueWith).toEqual({ kind: 'href', href: '/x' });
  });

  it('close() clears the modal, invite token, focus target and continuation', () => {
    useAuthModalStore.getState().openRegister('abc', {
      returnFocusTo: document.createElement('button'),
      continueWith: { kind: 'sell' },
    });
    useAuthModalStore.getState().close();
    const s = useAuthModalStore.getState();
    expect(s.modal).toBeNull();
    expect(s.inviteToken).toBeNull();
    expect(s.returnFocusTo).toBeNull();
    expect(s.continueWith).toBeNull();
  });

  it('takeContinuation() returns the continuation exactly once', () => {
    useAuthModalStore.getState().openLogin({ continueWith: { kind: 'href', href: '/x' } });
    expect(useAuthModalStore.getState().takeContinuation()).toEqual({ kind: 'href', href: '/x' });
    expect(useAuthModalStore.getState().continueWith).toBeNull();
    expect(useAuthModalStore.getState().takeContinuation()).toBeNull();
    // the modal itself stays open until close()
    expect(useAuthModalStore.getState().modal).toBe('login');
  });

  it('exposes createSelectors accessors', () => {
    expect(typeof useAuthModalStore.use.modal).toBe('function');
    expect(typeof useAuthModalStore.use.openLogin).toBe('function');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
      Run: `pnpm vitest run src/features/shell/stores/__tests__/auth-modal-store.test.ts`
      Expected: FAIL — `Failed to resolve import "../auth-modal-store"`

- [ ] **Step 3: Write the implementation** — `src/features/shell/stores/auth-modal-store.ts`

```ts
import { create } from 'zustand';
import createSelectors from '@/libs/create-selectors';
import type { Continuation } from '@/features/shell/types';

export type { Continuation };

export type AuthModalKind = 'login' | 'register';

export interface AuthModalOpenOptions {
  /** Element to focus when the modal closes (the gate/tab that opened it). */
  returnFocusTo?: HTMLElement | null;
  /** Where the user was going; consumed exactly once by AuthModals on success. */
  continueWith?: Continuation | null;
}

export interface AuthModalState {
  modal: AuthModalKind | null;
  inviteToken: string | null;
  returnFocusTo: HTMLElement | null;
  continueWith: Continuation | null;
  /** Opens Log In. The latest gate wins: returnFocusTo/continueWith are replaced, not merged. */
  openLogin: (opts?: AuthModalOpenOptions) => void;
  openRegister: (inviteToken?: string | null, opts?: AuthModalOpenOptions) => void;
  /** Register → Login inside the dialog; keeps returnFocusTo + continueWith. */
  switchToLogin: () => void;
  /** Login → Register inside the dialog; keeps returnFocusTo + continueWith. */
  switchToRegister: () => void;
  /** Dismiss: a closed modal never continues later. */
  close: () => void;
  /** Returns the pending continuation and clears it (exactly once). */
  takeContinuation: () => Continuation | null;
  reset: () => void;
}

const CLOSED = {
  modal: null,
  inviteToken: null,
  returnFocusTo: null,
  continueWith: null,
} as const;

const useAuthModalStoreBase = create<AuthModalState>()((set, get) => ({
  ...CLOSED,
  openLogin: (opts) =>
    set({
      modal: 'login',
      inviteToken: null,
      returnFocusTo: opts?.returnFocusTo ?? null,
      continueWith: opts?.continueWith ?? null,
    }),
  openRegister: (inviteToken, opts) =>
    set({
      modal: 'register',
      inviteToken: inviteToken ?? null,
      returnFocusTo: opts?.returnFocusTo ?? null,
      continueWith: opts?.continueWith ?? null,
    }),
  switchToLogin: () => set({ modal: 'login', inviteToken: null }),
  switchToRegister: () => set({ modal: 'register' }),
  close: () => set({ ...CLOSED }),
  takeContinuation: () => {
    const continuation = get().continueWith;
    if (continuation) set({ continueWith: null });
    return continuation;
  },
  reset: () => set({ ...CLOSED }),
}));

/** Not persisted — a reload never re-opens a modal. */
const useAuthModalStore = createSelectors(useAuthModalStoreBase);

export default useAuthModalStore;
```

- [ ] **Step 4: Run test to verify it passes**
      Run: `pnpm vitest run src/features/shell/stores/__tests__/auth-modal-store.test.ts`
      Expected: PASS (11 tests)

- [ ] **Step 5: Lint + typecheck**
      Run: `pnpm exec eslint src/features/shell/stores && pnpm typecheck`
      Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/stores/auth-modal-store.ts src/features/shell/stores/__tests__/auth-modal-store.test.ts
git commit -m "feat(shell): add auth-modal store with post-login continuation"
```

---

### Task 2.5: `useShellStore`

**Files:**

- Create: `src/features/shell/stores/shell-store.ts`
- Test: `src/features/shell/stores/__tests__/shell-store.test.ts`

**Interfaces:**

- Consumes: `createSelectors`; `LG_MEDIA_QUERY` (`@/features/shared/hooks/use-media-query`, step 1); `useAuthModalStore` (Task 2.4); `NavGateReason`, `Continuation`, `GateState`, `GuestGateReason` (Task 2.1)
- Produces: default export `useShellStore`; `ShellState`; `selectAnyShellOverlayOpen(s: ShellState): boolean`; re-export types `NavGateReason`, `Continuation`, `GateState`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import useShellStore, { selectAnyShellOverlayOpen } from '../shell-store';
import useAuthModalStore from '../auth-modal-store';

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  stubMatchMedia(false);
});

describe('useShellStore', () => {
  it('starts with every overlay closed', () => {
    const s = useShellStore.getState();
    expect(s.searchOverlayOpen).toBe(false);
    expect(s.accountMenuOpen).toBe(false);
    expect(s.contextSheetOpen).toBe(false);
    expect(s.sellerOnboardingOpen).toBe(false);
    expect(s.gate).toBeNull();
    expect(s.pendingSell).toBe(false);
    expect(s.keyboardOpen).toBe(false);
    expect(s.signingOut).toBe(false);
    expect(selectAnyShellOverlayOpen(s)).toBe(false);
  });

  it('open/close pairs toggle their flag', () => {
    const s = useShellStore.getState();
    s.openSearch();
    expect(useShellStore.getState().searchOverlayOpen).toBe(true);
    s.closeSearch();
    expect(useShellStore.getState().searchOverlayOpen).toBe(false);
    s.openContextSheet();
    expect(useShellStore.getState().contextSheetOpen).toBe(true);
    s.closeContextSheet();
    expect(useShellStore.getState().contextSheetOpen).toBe(false);
    s.openSellerOnboarding();
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(true);
    s.closeSellerOnboarding();
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    s.openAccountMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
    s.toggleAccountMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
    s.toggleAccountMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
    s.closeAccountMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
  });

  it('setters write pendingSell, keyboardOpen and signingOut', () => {
    const s = useShellStore.getState();
    s.setPendingSell(true);
    s.setKeyboardOpen(true);
    s.setSigningOut(true);
    expect(useShellStore.getState().pendingSell).toBe(true);
    expect(useShellStore.getState().keyboardOpen).toBe(true);
    expect(useShellStore.getState().signingOut).toBe(true);
  });

  it('openGate below lg records reason, opener and continuation', () => {
    const opener = document.createElement('button');
    useShellStore
      .getState()
      .openGate('inbox-guest', opener, { kind: 'href', href: '/dashboard/messages' });
    expect(useShellStore.getState().gate).toEqual({
      reason: 'inbox-guest',
      returnFocusTo: opener,
      continueWith: { kind: 'href', href: '/dashboard/messages' },
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('openGate defaults opener and continuation to null', () => {
    useShellStore.getState().openGate('sell-no-permission');
    expect(useShellStore.getState().gate).toEqual({
      reason: 'sell-no-permission',
      returnFocusTo: null,
      continueWith: null,
    });
  });

  it('openGate at lg short-circuits guest reasons to the login modal', () => {
    stubMatchMedia(true);
    const opener = document.createElement('button');
    useShellStore.getState().openGate('saved-guest', opener, { kind: 'sell' });
    expect(useShellStore.getState().gate).toBeNull();
    const auth = useAuthModalStore.getState();
    expect(auth.modal).toBe('login');
    expect(auth.returnFocusTo).toBe(opener);
    expect(auth.continueWith).toEqual({ kind: 'sell' });
  });

  it('openGate at lg still opens the sheet for permission reasons', () => {
    stubMatchMedia(true);
    useShellStore.getState().openGate('inbox-no-permission');
    expect(useShellStore.getState().gate?.reason).toBe('inbox-no-permission');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('closeGate clears the gate', () => {
    useShellStore.getState().openGate('inbox-guest');
    useShellStore.getState().closeGate();
    expect(useShellStore.getState().gate).toBeNull();
  });

  it('selectAnyShellOverlayOpen is true for each overlay', () => {
    const cases: Array<() => void> = [
      () => useShellStore.getState().openSearch(),
      () => useShellStore.getState().openContextSheet(),
      () => useShellStore.getState().openAccountMenu(),
      () => useShellStore.getState().openSellerOnboarding(),
      () => useShellStore.getState().openGate('inbox-guest'),
    ];
    for (const open of cases) {
      useShellStore.getState().reset();
      open();
      expect(selectAnyShellOverlayOpen(useShellStore.getState())).toBe(true);
    }
  });

  it('reset() clears shell state without touching the auth-modal store', () => {
    useAuthModalStore.getState().openLogin();
    useShellStore.getState().openSearch();
    useShellStore.getState().openGate('inbox-guest');
    useShellStore.getState().setPendingSell(true);
    useShellStore.getState().setSigningOut(true);
    useShellStore.getState().reset();
    const s = useShellStore.getState();
    expect(s.searchOverlayOpen).toBe(false);
    expect(s.gate).toBeNull();
    expect(s.pendingSell).toBe(false);
    expect(s.signingOut).toBe(false);
    expect(useAuthModalStore.getState().modal).toBe('login');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
      Run: `pnpm vitest run src/features/shell/stores/__tests__/shell-store.test.ts`
      Expected: FAIL — `Failed to resolve import "../shell-store"`

- [ ] **Step 3: Write the implementation** — `src/features/shell/stores/shell-store.ts`

```ts
import { create } from 'zustand';
import createSelectors from '@/libs/create-selectors';
import { LG_MEDIA_QUERY } from '@/features/shared/hooks/use-media-query';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import type {
  Continuation,
  GateState,
  GuestGateReason,
  NavGateReason,
} from '@/features/shell/types';

export type { NavGateReason, Continuation, GateState };

const GUEST_GATE_REASONS: ReadonlySet<NavGateReason> = new Set<NavGateReason>([
  'inbox-guest',
  'saved-guest',
  'sell-guest',
]);

function isGuestReason(reason: NavGateReason): reason is GuestGateReason {
  return GUEST_GATE_REASONS.has(reason);
}

export interface ShellState {
  searchOverlayOpen: boolean;
  accountMenuOpen: boolean;
  contextSheetOpen: boolean;
  /** The one hoisted SellerOnboardingModal (rendered by SellEntryController, step 4). */
  sellerOnboardingOpen: boolean;
  gate: GateState | null;
  /** Set by AuthModals after a `sell` continuation; consumed by SellEntryController (step 4). */
  pendingSell: boolean;
  /** Mirror only; the source of truth is useKeyboardOpen() (step 4). */
  keyboardOpen: boolean;
  /** Set by useLogout so SessionEffects' sign-out watcher stays quiet for intentional sign-outs. */
  signingOut: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  openAccountMenu: () => void;
  closeAccountMenu: () => void;
  toggleAccountMenu: () => void;
  openContextSheet: () => void;
  closeContextSheet: () => void;
  openSellerOnboarding: () => void;
  closeSellerOnboarding: () => void;
  /**
   * Opens the NavGateSheet. At lg (no pill) guest reasons short-circuit to the login
   * modal, decided with matchMedia inside the click handler — never at render time.
   */
  openGate: (
    reason: NavGateReason,
    opener?: HTMLElement | null,
    continueWith?: Continuation | null,
  ) => void;
  closeGate: () => void;
  setPendingSell: (value: boolean) => void;
  setKeyboardOpen: (value: boolean) => void;
  setSigningOut: (value: boolean) => void;
  /** All booleans false, gate null. Does not touch useAuthModalStore. */
  reset: () => void;
}

const INITIAL = {
  searchOverlayOpen: false,
  accountMenuOpen: false,
  contextSheetOpen: false,
  sellerOnboardingOpen: false,
  gate: null as GateState | null,
  pendingSell: false,
  keyboardOpen: false,
  signingOut: false,
};

const useShellStoreBase = create<ShellState>()((set) => ({
  ...INITIAL,
  openSearch: () => set({ searchOverlayOpen: true }),
  closeSearch: () => set({ searchOverlayOpen: false }),
  openAccountMenu: () => set({ accountMenuOpen: true }),
  closeAccountMenu: () => set({ accountMenuOpen: false }),
  toggleAccountMenu: () => set((s) => ({ accountMenuOpen: !s.accountMenuOpen })),
  openContextSheet: () => set({ contextSheetOpen: true }),
  closeContextSheet: () => set({ contextSheetOpen: false }),
  openSellerOnboarding: () => set({ sellerOnboardingOpen: true }),
  closeSellerOnboarding: () => set({ sellerOnboardingOpen: false }),
  openGate: (reason, opener, continueWith) => {
    const returnFocusTo = opener ?? null;
    const continuation = continueWith ?? null;
    const isDesktop =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(LG_MEDIA_QUERY).matches;
    if (isGuestReason(reason) && isDesktop) {
      useAuthModalStore.getState().openLogin({ returnFocusTo, continueWith: continuation });
      return;
    }
    set({ gate: { reason, returnFocusTo, continueWith: continuation } });
  },
  closeGate: () => set({ gate: null }),
  setPendingSell: (value) => set({ pendingSell: value }),
  setKeyboardOpen: (value) => set({ keyboardOpen: value }),
  setSigningOut: (value) => set({ signingOut: value }),
  reset: () => set({ ...INITIAL }),
}));

export const selectAnyShellOverlayOpen = (s: ShellState): boolean =>
  s.searchOverlayOpen ||
  s.contextSheetOpen ||
  s.accountMenuOpen ||
  s.sellerOnboardingOpen ||
  s.gate !== null;

/** Not persisted — every overlay starts closed on load. */
const useShellStore = createSelectors(useShellStoreBase);

export default useShellStore;
```

- [ ] **Step 4: Run test to verify it passes**
      Run: `pnpm vitest run src/features/shell/stores/__tests__/shell-store.test.ts`
      Expected: PASS (10 tests)

- [ ] **Step 5: Lint + typecheck**
      Run: `pnpm exec eslint src/features/shell/stores && pnpm typecheck`
      Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/stores/shell-store.ts src/features/shell/stores/__tests__/shell-store.test.ts
git commit -m "feat(shell): add shell store with gate, pendingSell and signingOut"
```

---

### Task 2.6: `useLogout`

**Files:**

- Create: `src/features/shell/hooks/use-logout.ts`
- Test: `src/features/shell/hooks/__tests__/use-logout.test.tsx`

**Interfaces:**

- Consumes: `logout` (`@/features/auth/services/auth`); `useContextStore` (`@/features/context/stores/context-store`, default export, `getState().reset()`); `useShellStore` (Task 2.5)
- Produces: `useLogout(redirectTo?: string /* '/' */): () => Promise<void>`

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { useLogout } from '../use-logout';

const logout = vi.hoisted(() => vi.fn());
vi.mock('@/features/auth/services/auth', () => ({ logout }));

let originalLocation: Location;

beforeEach(() => {
  vi.clearAllMocks();
  useShellStore.getState().reset();
  useContextStore.getState().reset();
  originalLocation = window.location;
  // happy-dom would try to navigate on href assignment; a plain object records it instead
  Object.defineProperty(window, 'location', {
    value: { href: 'http://localhost/dashboard/account' },
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  Object.defineProperty(window, 'location', {
    value: originalLocation,
    writable: true,
    configurable: true,
  });
});

describe('useLogout', () => {
  it('sets signingOut, resets context, signs out, then redirects to / by default', async () => {
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    const seenAtLogout: { signingOut?: boolean; context?: string } = {};
    logout.mockImplementation(async () => {
      seenAtLogout.signingOut = useShellStore.getState().signingOut;
      seenAtLogout.context = useContextStore.getState().activeContext.type;
    });

    const { result } = renderHook(() => useLogout());
    await act(async () => {
      await result.current();
    });

    expect(logout).toHaveBeenCalledTimes(1);
    expect(seenAtLogout).toEqual({ signingOut: true, context: 'member' });
    expect(window.location.href).toBe('/');
    expect(useShellStore.getState().signingOut).toBe(true);
  });

  it('redirects to the given path', async () => {
    logout.mockResolvedValue(undefined);
    const { result } = renderHook(() => useLogout('/?account_deleted=true'));
    await act(async () => {
      await result.current();
    });
    expect(window.location.href).toBe('/?account_deleted=true');
  });

  it('swallows a failed logout, clears signingOut and stays on the page', async () => {
    logout.mockRejectedValue(new Error('network'));
    const { result } = renderHook(() => useLogout());
    await expect(
      act(async () => {
        await result.current();
      }),
    ).resolves.toBeUndefined();
    expect(useShellStore.getState().signingOut).toBe(false);
    expect(window.location.href).toBe('http://localhost/dashboard/account');
  });

  it('returns a stable callback for the same redirect', () => {
    const { result, rerender } = renderHook(() => useLogout('/'));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
      Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-logout.test.tsx`
      Expected: FAIL — `Failed to resolve import "../use-logout"`

- [ ] **Step 3: Write the implementation** — `src/features/shell/hooks/use-logout.ts`

```ts
'use client';

import { useCallback } from 'react';
import { logout } from '@/features/auth/services/auth';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';

/**
 * The single sign-out implementation (Navbar L178–186 order):
 * setSigningOut(true) → context reset → logout() → hard redirect.
 * `signingOut` keeps SessionEffects' watcher from toasting / soft-navigating
 * during the synchronous SIGNED_OUT event, so the hard redirect (and any
 * `?account_deleted=true`) survives.
 */
export function useLogout(redirectTo = '/'): () => Promise<void> {
  return useCallback(async () => {
    useShellStore.getState().setSigningOut(true);
    useContextStore.getState().reset();
    try {
      await logout();
    } catch {
      // Logout failed silently — user stays on the page (Navbar precedent)
      useShellStore.getState().setSigningOut(false);
      return;
    }
    window.location.href = redirectTo;
  }, [redirectTo]);
}
```

- [ ] **Step 4: Run test to verify it passes**
      Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-logout.test.tsx`
      Expected: PASS (4 tests)

- [ ] **Step 5: Lint + typecheck**
      Run: `pnpm exec eslint src/features/shell/hooks && pnpm typecheck`
      Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/hooks
git commit -m "feat(shell): add useLogout — single sign-out order with signingOut flag"
```

---

### Task 2.7: `SessionEffects`

**Files:**

- Create: `src/features/shell/components/session-effects/index.tsx` (no scss)
- Test: `src/features/shell/components/session-effects/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useAuth` (`@/features/auth/context`); `useToast` (`@/components/indicators/toast/context`); `useCartMerge` (`@/features/cart/hooks/use-cart-merge`); `useRecentlyViewedMerge` (`@/features/recently-viewed/hooks/use-recently-viewed-merge`); `useRealtimeUnreadCount` (`@/features/messaging/hooks/use-realtime-unread-count`); `useRealtimeNotifications` (`@/features/notifications/hooks/use-realtime-notifications`); `useOnlineStatus` (`@/features/messaging/hooks/use-online-status`); `useContextStore`, `ActiveContext`; `useShellStore` (2.5); `useAuthModalStore` (2.4)
- Produces: default export `SessionEffects(): null`

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import SessionEffects from '../index';

const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: false,
}));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({
  pathname: '/',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

const subscribeToTable = vi.hoisted(() => vi.fn(() => () => {}));
vi.mock('@/libs/supabase/realtime', () => ({ subscribeToTable }));

// Hooks owned by other features: mounted once, behaviour tested in their own suites
const useCartMerge = vi.hoisted(() => vi.fn());
const useRecentlyViewedMerge = vi.hoisted(() => vi.fn());
const useOnlineStatus = vi.hoisted(() => vi.fn());
vi.mock('@/features/cart/hooks/use-cart-merge', () => ({ useCartMerge }));
vi.mock('@/features/recently-viewed/hooks/use-recently-viewed-merge', () => ({
  useRecentlyViewedMerge,
}));
vi.mock('@/features/messaging/hooks/use-online-status', () => ({ useOnlineStatus }));

let queryClient: QueryClient;

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function renderEffects() {
  return render(<SessionEffects />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  nav.pathname = '/';
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
});

describe('SessionEffects — session hooks', () => {
  it('mounts the merge and heartbeat hooks once', () => {
    renderEffects();
    expect(useCartMerge).toHaveBeenCalledTimes(1);
    expect(useRecentlyViewedMerge).toHaveBeenCalledTimes(1);
    expect(useOnlineStatus).toHaveBeenCalledTimes(1);
    expect(useOnlineStatus).toHaveBeenCalledWith(false);
  });

  it('never opens a realtime channel for a guest', () => {
    renderEffects();
    expect(subscribeToTable).not.toHaveBeenCalled();
  });

  it('opens exactly two realtime channels for a member', () => {
    authState.user = { id: 'user-1' };
    renderEffects();
    expect(subscribeToTable).toHaveBeenCalledTimes(2);
    const channels = subscribeToTable.mock.calls.map(
      (call) => (call as unknown as [{ channelName: string }])[0].channelName,
    );
    expect(channels).toEqual(['realtime-unread-user-1', 'realtime-notifications-user-1']);
    expect(useOnlineStatus).toHaveBeenCalledWith(true);
  });
});

describe('SessionEffects — context change subscription', () => {
  it('invalidates the messages and orders prefixes when the context changes', () => {
    renderEffects();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    act(() => {
      useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['messages'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders'] });
    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it('does not invalidate when the context is re-set to the same value', () => {
    renderEffects();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    act(() => {
      useContextStore.getState().switchToMember();
    });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('unsubscribes on unmount', () => {
    const { unmount } = renderEffects();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    unmount();
    act(() => {
      useContextStore.getState().switchToShop('shop-1');
    });
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('SessionEffects — sign-out watcher', () => {
  it('on /dashboard/*: resets context, replaces to /, toasts, clears pendingSell and the auth modal', () => {
    authState.user = { id: 'user-1' };
    nav.pathname = '/dashboard/orders';
    useContextStore.getState().switchToShop('shop-1', 'Reel Deals');
    useShellStore.getState().setPendingSell(true);
    useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } });
    const { rerender } = renderEffects();

    authState.user = null;
    rerender(<SessionEffects />);

    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(nav.replace).toHaveBeenCalledWith('/');
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: "You've been signed out",
      description: 'Sign in again to get back to your account.',
    });
    expect(useShellStore.getState().pendingSell).toBe(false);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(useAuthModalStore.getState().continueWith).toBeNull();
  });

  it('with signingOut set: no toast and no replace (useLogout owns the redirect)', () => {
    authState.user = { id: 'user-1' };
    nav.pathname = '/dashboard/account';
    useShellStore.getState().setPendingSell(true);
    const { rerender } = renderEffects();

    useShellStore.getState().setSigningOut(true);
    authState.user = null;
    rerender(<SessionEffects />);

    expect(nav.replace).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    expect(useShellStore.getState().pendingSell).toBe(false);
  });

  it('outside /dashboard: clears pendingSell and the modal but does not navigate or toast', () => {
    authState.user = { id: 'user-1' };
    nav.pathname = '/listing/abc';
    useShellStore.getState().setPendingSell(true);
    const { rerender } = renderEffects();

    authState.user = null;
    rerender(<SessionEffects />);

    expect(nav.replace).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    expect(useShellStore.getState().pendingSell).toBe(false);
  });

  it('null → user clears signingOut', () => {
    useShellStore.getState().setSigningOut(true);
    const { rerender } = renderEffects();

    authState.user = { id: 'user-1' };
    rerender(<SessionEffects />);

    expect(useShellStore.getState().signingOut).toBe(false);
  });

  it('a route change alone never triggers the watcher', () => {
    authState.user = { id: 'user-1' };
    nav.pathname = '/dashboard';
    const { rerender } = renderEffects();
    nav.pathname = '/dashboard/orders';
    rerender(<SessionEffects />);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
      Run: `pnpm vitest run src/features/shell/components/session-effects`
      Expected: FAIL — `Failed to resolve import "../index"`

- [ ] **Step 3: Write the implementation** — `src/features/shell/components/session-effects/index.tsx`

```tsx
'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/context';
import { useToast } from '@/components/indicators/toast/context';
import { useCartMerge } from '@/features/cart/hooks/use-cart-merge';
import { useRecentlyViewedMerge } from '@/features/recently-viewed/hooks/use-recently-viewed-merge';
import { useRealtimeUnreadCount } from '@/features/messaging/hooks/use-realtime-unread-count';
import { useRealtimeNotifications } from '@/features/notifications/hooks/use-realtime-notifications';
import { useOnlineStatus } from '@/features/messaging/hooks/use-online-status';
import useContextStore, { type ActiveContext } from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';

function sameContext(a: ActiveContext, b: ActiveContext): boolean {
  if (a.type !== b.type) return false;
  return a.type !== 'shop' || b.type !== 'shop' || a.shopId === b.shopId;
}

/**
 * Mounted once by the root layout (inside <Providers>). Owns every session-wide
 * hook and store subscription so no page or nav component has to.
 *
 * This is the ONLY subscriber of the `realtime-unread-<uid>` and
 * `realtime-notifications-<uid>` channels: a second mount elsewhere would share
 * the channel and kill it on its first unmount (see the test asserting exactly
 * two subscribeToTable calls).
 */
export default function SessionEffects(): null {
  const { user, isAuthenticated } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  useCartMerge();
  useRecentlyViewedMerge();
  useRealtimeUnreadCount(user?.id ?? null, isAuthenticated);
  useRealtimeNotifications(user?.id ?? null, isAuthenticated);
  useOnlineStatus(isAuthenticated);

  // Context change → the two context-blind key families go stale, whoever wrote the store.
  useEffect(
    () =>
      useContextStore.subscribe((state, prev) => {
        if (!sameContext(state.activeContext, prev.activeContext)) {
          queryClient.invalidateQueries({ queryKey: ['messages'] });
          queryClient.invalidateQueries({ queryKey: ['orders'] });
        }
      }),
    [queryClient],
  );

  // Sign-out watcher: user → null while on /dashboard/* leaves for / with a toast,
  // unless useLogout set `signingOut` first (its hard redirect is on the way).
  const prevUserRef = useRef(user);
  useEffect(() => {
    const prevUser = prevUserRef.current;
    prevUserRef.current = user;

    if (prevUser && !user) {
      const shell = useShellStore.getState();
      shell.setPendingSell(false);
      useAuthModalStore.getState().reset();
      if (!shell.signingOut && pathname.startsWith('/dashboard')) {
        useContextStore.getState().reset();
        router.replace('/');
        showToast({
          type: 'success',
          message: "You've been signed out",
          description: 'Sign in again to get back to your account.',
        });
      }
      return;
    }

    if (!prevUser && user) {
      useShellStore.getState().setSigningOut(false);
    }
  }, [user, pathname, router, showToast]);

  return null;
}
```

- [ ] **Step 4: Run test to verify it passes**
      Run: `pnpm vitest run src/features/shell/components/session-effects`
      Expected: PASS (11 tests)

- [ ] **Step 5: Lint + typecheck**
      Run: `pnpm exec eslint src/features/shell/components/session-effects && pnpm typecheck`
      Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/session-effects
git commit -m "feat(shell): add SessionEffects — session hooks, context invalidation, sign-out watcher"
```

---

### Task 2.8: `AuthQueryListener`

**Files:**

- Create: `src/features/shell/components/auth-query-listener/index.tsx` (no scss)
- Test: `src/features/shell/components/auth-query-listener/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useAuth`; `useToast`; `useSearchParams`/`useRouter` (`next/navigation`); `useAuthModalStore` (2.4); `sanitizeReturnTo` (2.3); `Continuation` (2.1)
- Produces: default export `AuthQueryListener(): null`; `AUTH_QUERY_PARAMS` (readonly tuple of the seven handled params)

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import AuthQueryListener, { AUTH_QUERY_PARAMS } from '../index';

const authState = vi.hoisted(() => ({
  user: null as { id: string } | null,
  isLoading: false,
}));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({
  pathname: '/',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

/** Puts the browser on `/` + search and feeds the same params to the mocked hook. */
function visit(search: string) {
  window.history.replaceState(null, '', `/${search}`);
  nav.params = new URLSearchParams(search.replace(/^\?/, ''));
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useAuthModalStore.getState().reset();
  visit('');
});

describe('AuthQueryListener — guests', () => {
  it('?register=true&invite=abc opens the register modal with the token and strips the URL', () => {
    visit('?register=true&invite=abc');
    render(<AuthQueryListener />);
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('register');
    expect(s.inviteToken).toBe('abc');
    expect(s.continueWith).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('?login=true opens the login modal', () => {
    visit('?login=true');
    render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(window.location.search).toBe('');
  });

  it('?login=true&returnTo=<same-origin path> opens login with an href continuation', () => {
    visit('?login=true&returnTo=%2Fdashboard%2Forders%3Fx%3D1');
    render(<AuthQueryListener />);
    const s = useAuthModalStore.getState();
    expect(s.modal).toBe('login');
    expect(s.continueWith).toEqual({ kind: 'href', href: '/dashboard/orders?x=1' });
    expect(window.location.search).toBe('');
  });

  it.each([['//evil.com'], ['https://evil.com'], ['/\\evil.com']])(
    'drops returnTo=%s and opens login with no continuation',
    (bad) => {
      visit(`?login=true&returnTo=${encodeURIComponent(bad)}`);
      render(<AuthQueryListener />);
      const s = useAuthModalStore.getState();
      expect(s.modal).toBe('login');
      expect(s.continueWith).toBeNull();
      expect(window.location.search).toBe('');
    },
  );

  it('?verified=true toasts success and opens login', () => {
    visit('?verified=true');
    render(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Email verified',
      description: 'Sign in to get started.',
    });
    expect(useAuthModalStore.getState().modal).toBe('login');
  });

  it('?auth_error=true toasts an error and opens login', () => {
    visit('?auth_error=true');
    render(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledWith({
      type: 'error',
      message: "We couldn't confirm your email",
      description: 'Request a new link from the sign-in dialog.',
    });
    expect(useAuthModalStore.getState().modal).toBe('login');
  });

  it('?account_deleted=true toasts once and does not open a dialog, even across re-renders', () => {
    visit('?account_deleted=true');
    const { rerender } = render(<AuthQueryListener />);
    rerender(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Your account has been deleted',
      description: "We're sorry to see you go.",
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('waits for auth to resolve', () => {
    authState.isLoading = true;
    visit('?login=true');
    const { rerender } = render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(window.location.search).toBe('?login=true');

    authState.isLoading = false;
    rerender(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(window.location.search).toBe('');
  });

  it('strips only the handled params', () => {
    visit('?login=true&utm_source=newsletter');
    render(<AuthQueryListener />);
    expect(window.location.search).toBe('?utm_source=newsletter');
  });

  it('does nothing when no handled param is present', () => {
    visit('?q=rods');
    render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(showToast).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?q=rods');
  });
});

describe('AuthQueryListener — authenticated', () => {
  beforeEach(() => {
    authState.user = { id: 'user-1' };
  });

  it('?login=true shows no dialog and strips the param', () => {
    visit('?login=true');
    render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(nav.replace).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
  });

  it('bare ?register=true only strips', () => {
    visit('?register=true');
    render(<AuthQueryListener />);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it('?register=true&invite=abc routes to the invite page', () => {
    visit('?register=true&invite=abc');
    render(<AuthQueryListener />);
    expect(nav.replace).toHaveBeenCalledWith('/invite/abc');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('valid returnTo → router.replace(href), with or without login=true', () => {
    visit('?returnTo=%2Fdashboard%2Forders%3Fx%3D1');
    render(<AuthQueryListener />);
    expect(nav.replace).toHaveBeenCalledWith('/dashboard/orders?x=1');

    nav.replace.mockClear();
    visit('?login=true&returnTo=%2Fdashboard%2Fmessages');
    render(<AuthQueryListener />);
    expect(nav.replace).toHaveBeenCalledWith('/dashboard/messages');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('invalid returnTo is dropped silently', () => {
    visit('?returnTo=https%3A%2F%2Fevil.com');
    render(<AuthQueryListener />);
    expect(nav.replace).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
  });

  it('?verified=true toasts the confirmed copy only', () => {
    visit('?verified=true');
    render(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Email verified',
      description: 'Your email address is confirmed.',
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('?auth_error=true toasts without a dialog', () => {
    visit('?auth_error=true');
    render(<AuthQueryListener />);
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});

describe('AUTH_QUERY_PARAMS', () => {
  it('lists the seven handled params', () => {
    expect([...AUTH_QUERY_PARAMS]).toEqual([
      'login',
      'register',
      'invite',
      'verified',
      'auth_error',
      'account_deleted',
      'returnTo',
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
      Run: `pnpm vitest run src/features/shell/components/auth-query-listener`
      Expected: FAIL — `Failed to resolve import "../index"`

- [ ] **Step 3: Write the implementation** — `src/features/shell/components/auth-query-listener/index.tsx`

```tsx
'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/features/auth/context';
import { useToast } from '@/components/indicators/toast/context';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { sanitizeReturnTo } from '@/features/shell/utils/sanitize-return-to';
import type { Continuation } from '@/features/shell/types';

/** Every param this listener consumes; all are stripped in one replaceState. */
export const AUTH_QUERY_PARAMS = [
  'login',
  'register',
  'invite',
  'verified',
  'auth_error',
  'account_deleted',
  'returnTo',
] as const;

/**
 * The ONLY useSearchParams consumer in the shell (mounted under
 * <Suspense fallback={null}> in the root layout). URL contract:
 *   ?login=true[&returnTo=<same-origin path>]   ?register=true[&invite=<token>]
 *   ?verified=true   ?auth_error=true   ?account_deleted=true
 * Waits for auth to resolve, then acts once per navigation: the effect reads the
 * live window.location and bails when none of the params is present there.
 */
export default function AuthQueryListener(): null {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    if (isLoading) return;

    const url = new URL(window.location.href);
    const params = url.searchParams;
    if (!AUTH_QUERY_PARAMS.some((key) => params.has(key))) return;

    const login = params.get('login') === 'true';
    const register = params.get('register') === 'true';
    const invite = params.get('invite');
    const verified = params.get('verified') === 'true';
    const authError = params.get('auth_error') === 'true';
    const accountDeleted = params.get('account_deleted') === 'true';
    const returnTo = sanitizeReturnTo(params.get('returnTo'));

    // Strip first so a re-run (searchParams update, auth flip) finds nothing to do.
    for (const key of AUTH_QUERY_PARAMS) params.delete(key);
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);

    const continueWith: Continuation | null = returnTo ? { kind: 'href', href: returnTo } : null;
    const { openLogin, openRegister } = useAuthModalStore.getState();

    if (accountDeleted) {
      showToast({
        type: 'success',
        message: 'Your account has been deleted',
        description: "We're sorry to see you go.",
      });
    }
    if (verified) {
      showToast({
        type: 'success',
        message: 'Email verified',
        description: isAuthenticated
          ? 'Your email address is confirmed.'
          : 'Sign in to get started.',
      });
    }
    if (authError) {
      showToast({
        type: 'error',
        message: "We couldn't confirm your email",
        description: 'Request a new link from the sign-in dialog.',
      });
    }

    if (isAuthenticated) {
      // No dialogs for a signed-in user following a stale link.
      if (register && invite) {
        router.replace(`/invite/${encodeURIComponent(invite)}`);
        return;
      }
      if (returnTo) router.replace(returnTo);
      return;
    }

    if (register) {
      openRegister(invite ?? undefined, { continueWith });
      return;
    }
    if (login || verified || authError) {
      openLogin({ continueWith });
    }
  }, [searchParams, isLoading, isAuthenticated, router, showToast]);

  return null;
}
```

- [ ] **Step 4: Run test to verify it passes**
      Run: `pnpm vitest run src/features/shell/components/auth-query-listener`
      Expected: PASS (20 tests)

- [ ] **Step 5: Lint + typecheck**
      Run: `pnpm exec eslint src/features/shell/components/auth-query-listener && pnpm typecheck`
      Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/auth-query-listener
git commit -m "feat(shell): add auth-aware AuthQueryListener for the seven auth URL params"
```

---

### Task 2.9: `AuthModals`

**Files:**

- Create: `src/features/shell/components/auth-modals/index.tsx`
- Create: `src/features/shell/components/auth-modals/auth-modals.module.scss`
- Test: `src/features/shell/components/auth-modals/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `Modal` (`@/components/layout/modal`, props `isOpen/onClose/ariaLabelledBy/returnFocusTo` — step 1); `Button` (`@/components/controls/button`, props `style/round/outline/onClick`); `LoginForm` (`@/features/auth/components/login-form`, `{ onSuccess?, onClose? }`); `RegisterForm` (`@/features/auth/components/registration-form`, `{ onSuccess?, onSwitchToLogin?, inviteToken?, onInviteAccepted? }`); `useToast`; `useRouter`; `useAuthModalStore` (2.4); `useShellStore` (2.5); `Continuation` (2.1)
- Produces: default export `AuthModals(): JSX.Element` (ids `login-title`, `register-title`)

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import AuthModals from '../index';

const nav = vi.hoisted(() => ({
  pathname: '/',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({
  useToast: () => ({ showToast }),
}));

// The forms are covered by their own suites; stubs expose their callbacks as buttons
vi.mock('@/features/auth/components/login-form', () => ({
  default: ({ onSuccess }: { onSuccess?: () => void }) => (
    <button type="button" onClick={() => onSuccess?.()}>
      login-success
    </button>
  ),
}));
vi.mock('@/features/auth/components/registration-form', () => ({
  default: ({
    onSuccess,
    onSwitchToLogin,
    onInviteAccepted,
    inviteToken,
  }: {
    onSuccess?: () => void;
    onSwitchToLogin?: () => void;
    onInviteAccepted?: (data: { shopName: string }) => void;
    inviteToken?: string;
  }) => (
    <div data-testid="register-form" data-invite={inviteToken ?? ''}>
      <button type="button" onClick={() => onSuccess?.()}>
        register-success
      </button>
      <button type="button" onClick={onSwitchToLogin}>
        switch-to-login
      </button>
      <button type="button" onClick={() => onInviteAccepted?.({ shopName: 'Reel Deals' })}>
        invite-accepted
      </button>
    </div>
  ),
}));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useAuthModalStore.getState().reset();
  useShellStore.getState().reset();
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
});

describe('AuthModals — rendering', () => {
  it('renders nothing while the store is closed', () => {
    render(<AuthModals />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders the Log In dialog from the store', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin());
    expect(screen.getByRole('dialog', { name: /log in/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^register$/i })).toBeInTheDocument();
  });

  it('renders the Create Your Account dialog with the invite token', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openRegister('tok'));
    expect(screen.getByRole('dialog', { name: /create your account/i })).toBeInTheDocument();
    expect(screen.getByTestId('register-form')).toHaveAttribute('data-invite', 'tok');
  });

  it('the header Register button switches to the register modal and keeps the continuation', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } }));
    fireEvent.click(screen.getByRole('button', { name: /^register$/i }));
    expect(useAuthModalStore.getState().modal).toBe('register');
    expect(useAuthModalStore.getState().continueWith).toEqual({ kind: 'sell' });
  });

  it('register → login switch preserves the continuation', () => {
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openRegister(undefined, { continueWith: { kind: 'href', href: '/dashboard/watchlist' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'switch-to-login' }));
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(useAuthModalStore.getState().continueWith).toEqual({
      kind: 'href',
      href: '/dashboard/watchlist',
    });
  });

  it('Escape closes the modal and clears the continuation', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(useAuthModalStore.getState().continueWith).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
    expect(useShellStore.getState().pendingSell).toBe(false);
  });
});

describe('AuthModals — login success continuation', () => {
  it('href continuation: closes, pushes the href, and the store continuation is null afterwards', () => {
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openLogin({ continueWith: { kind: 'href', href: '/dashboard/messages' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'login-success' }));
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(nav.push).toHaveBeenCalledWith('/dashboard/messages');
    expect(useAuthModalStore.getState().continueWith).toBeNull();
  });

  it('sell continuation: sets pendingSell and does not push', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin({ continueWith: { kind: 'sell' } }));
    fireEvent.click(screen.getByRole('button', { name: 'login-success' }));
    expect(useShellStore.getState().pendingSell).toBe(true);
    expect(nav.push).not.toHaveBeenCalled();
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('no continuation: closes without navigating', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openLogin());
    fireEvent.click(screen.getByRole('button', { name: 'login-success' }));
    expect(nav.push).not.toHaveBeenCalled();
    expect(useShellStore.getState().pendingSell).toBe(false);
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});

describe('AuthModals — register success', () => {
  it('plain registration: welcome toast then the continuation', () => {
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openRegister(undefined, { continueWith: { kind: 'href', href: '/dashboard/watchlist' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'register-success' }));
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Welcome to Nessi!',
      description: 'Your account is ready.',
    });
    expect(nav.push).toHaveBeenCalledWith('/dashboard/watchlist');
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(useAuthModalStore.getState().continueWith).toBeNull();
  });

  it('invite accepted: joined toast, push /dashboard, continuation discarded', () => {
    render(<AuthModals />);
    act(() =>
      useAuthModalStore
        .getState()
        .openRegister('tok', { continueWith: { kind: 'href', href: '/listing/abc' } }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'invite-accepted' }));
    fireEvent.click(screen.getByRole('button', { name: 'register-success' }));
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: "You've joined Reel Deals!",
      description: 'You now have access to this shop.',
    });
    expect(nav.push).toHaveBeenCalledTimes(1);
    expect(nav.push).toHaveBeenCalledWith('/dashboard');
    expect(useAuthModalStore.getState().continueWith).toBeNull();
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('invite present but not accepted: error toast, no navigation', () => {
    render(<AuthModals />);
    act(() => useAuthModalStore.getState().openRegister('tok'));
    fireEvent.click(screen.getByRole('button', { name: 'register-success' }));
    expect(showToast).toHaveBeenCalledWith({
      type: 'error',
      message: "We couldn't auto-join the shop.",
      description: 'Try accepting the invite from your dashboard.',
    });
    expect(nav.push).not.toHaveBeenCalled();
    expect(useAuthModalStore.getState().modal).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
      Run: `pnpm vitest run src/features/shell/components/auth-modals`
      Expected: FAIL — `Failed to resolve import "../index"`

- [ ] **Step 3: Write the implementation**

`src/features/shell/components/auth-modals/auth-modals.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

// Moved verbatim from navbar.module.scss `.modalHeader` (the Navbar is deleted in step 7).
.modalHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-300);
  margin-bottom: var(--spacing-400);

  > h2 {
    margin-bottom: 0;
    font-size: var(--font-size-900);
  }
}
```

`src/features/shell/components/auth-modals/index.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '@/components/layout/modal';
import Button from '@/components/controls/button';
import LoginForm from '@/features/auth/components/login-form';
import RegisterForm from '@/features/auth/components/registration-form';
import { useToast } from '@/components/indicators/toast/context';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import type { Continuation } from '@/features/shell/types';
import styles from './auth-modals.module.scss';

/**
 * The Login / Register Modal pair, driven by useAuthModalStore and mounted once
 * by the root layout. Runs the post-login continuation: `href` → router.push,
 * `sell` → shell-store pendingSell (consumed by SellEntryController, step 4).
 */
export default function AuthModals() {
  const router = useRouter();
  const { showToast } = useToast();
  const modal = useAuthModalStore.use.modal();
  const inviteToken = useAuthModalStore.use.inviteToken();
  const returnFocusTo = useAuthModalStore.use.returnFocusTo();
  const close = useAuthModalStore.use.close();
  const switchToLogin = useAuthModalStore.use.switchToLogin();
  const switchToRegister = useAuthModalStore.use.switchToRegister();
  const takeContinuation = useAuthModalStore.use.takeContinuation();
  const [inviteAcceptedShopName, setInviteAcceptedShopName] = useState<string | null>(null);

  const runContinuation = (continuation: Continuation | null) => {
    if (!continuation) return;
    if (continuation.kind === 'href') {
      // Cookies are already written by the @supabase/ssr browser client, so the
      // proxy admits /dashboard/* here.
      router.push(continuation.href);
      return;
    }
    useShellStore.getState().setPendingSell(true);
  };

  const handleLoginSuccess = () => {
    // Take before close(): close() clears continueWith so a dismissed modal never continues.
    const continuation = takeContinuation();
    close();
    runContinuation(continuation);
  };

  const handleRegisterClose = () => {
    setInviteAcceptedShopName(null);
    close();
  };

  const handleRegisterSuccess = () => {
    if (inviteAcceptedShopName) {
      showToast({
        type: 'success',
        message: `You've joined ${inviteAcceptedShopName}!`,
        description: 'You now have access to this shop.',
      });
      setInviteAcceptedShopName(null);
      close(); // any continuation is discarded — the invite flow owns the destination
      router.push('/dashboard');
      return;
    }

    if (inviteToken) {
      // Invite was present but auto-accept failed
      showToast({
        type: 'error',
        message: "We couldn't auto-join the shop.",
        description: 'Try accepting the invite from your dashboard.',
      });
      close();
      return;
    }

    const continuation = takeContinuation();
    close();
    showToast({
      type: 'success',
      message: 'Welcome to Nessi!',
      description: 'Your account is ready.',
    });
    runContinuation(continuation);
  };

  return (
    <>
      <Modal
        isOpen={modal === 'login'}
        onClose={close}
        ariaLabelledBy="login-title"
        returnFocusTo={returnFocusTo}
      >
        <div className={styles.modalHeader}>
          <h2 id="login-title">Log In</h2>
          <Button style="dark" round outline onClick={switchToRegister}>
            Register
          </Button>
        </div>
        <LoginForm onSuccess={handleLoginSuccess} onClose={close} />
      </Modal>

      <Modal
        isOpen={modal === 'register'}
        onClose={handleRegisterClose}
        ariaLabelledBy="register-title"
        returnFocusTo={returnFocusTo}
      >
        <h2 id="register-title">Create Your Account</h2>
        <RegisterForm
          onSuccess={handleRegisterSuccess}
          onSwitchToLogin={switchToLogin}
          inviteToken={inviteToken ?? undefined}
          onInviteAccepted={(data) => setInviteAcceptedShopName(data.shopName)}
        />
      </Modal>
    </>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**
      Run: `pnpm vitest run src/features/shell/components/auth-modals`
      Expected: PASS (12 tests)

- [ ] **Step 5: Lint + stylelint + typecheck**
      Run: `pnpm exec eslint src/features/shell/components/auth-modals && pnpm exec stylelint 'src/features/shell/**/*.scss' && pnpm typecheck`
      Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/auth-modals
git commit -m "feat(shell): add AuthModals with post-login continuation"
```

---

### Task 2.10: Mount the shell in the root layout; slim the Navbar; single realtime owner

Atomic swap — do all four files in one commit so no hook is mounted twice and no modal exists twice at any point.

**Files:**

- Modify: `src/app/(frontend)/layout.tsx:4-8` (imports) and `:32-39` (body). Line numbers are from the pre-step-1 file; step 1 adds `export { metadata }`/`export const viewport` — keep those.
- Modify: `src/components/navigation/navbar/index.tsx` (14 edits, line numbers from the current file)
- Modify: `src/components/navigation/navbar/navbar.module.scss:337-347` (delete the `.modalHeader` block)
- Modify: `src/features/notifications/components/notification-bell/index.tsx:3-21`

**Interfaces:**

- Consumes: `SessionEffects` (2.7), `AuthQueryListener` (2.8), `AuthModals` (2.9), `useAuthModalStore.use.openLogin` (2.4), `useShellStore.use.searchOverlayOpen/openSearch/closeSearch` (2.5), `useLogout` (2.6); existing `SearchOverlay` (`{ isOpen, onClose }`)
- Produces: root layout mounts the shell; Navbar no longer owns session hooks, modals or `useSearchParams`; `useRealtimeNotifications` has exactly one caller

- [ ] **Step 1: Record the pre-state (these counts must drop to 0)**
      Run: `grep -c "useSearchParams\|<Modal\|useCartMerge()\|useRealtimeUnreadCount(\|useOnlineStatus(" src/components/navigation/navbar/index.tsx; grep -c "useRealtimeNotifications(" src/features/notifications/components/notification-bell/index.tsx; grep -c "Loading\.\.\." "src/app/(frontend)/layout.tsx"`
      Expected: `8`, `1`, `1`

- [ ] **Step 2: Root layout** — replace the import block (current lines 4–8) with:

```tsx
import Navbar from '@/components/navigation/navbar';
import OnboardingBanner from '@/components/navigation/onboarding-banner';
import SessionEffects from '@/features/shell/components/session-effects';
import AuthQueryListener from '@/features/shell/components/auth-query-listener';
import AuthModals from '@/features/shell/components/auth-modals';
import Providers from '@/libs/providers';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
```

and replace the `<Providers>…</Providers>` block (current lines 32–39):

```tsx
<Providers>
  <Navbar />
  <OnboardingBanner />
  <SessionEffects />
  <Suspense fallback={null}>
    <AuthQueryListener />
  </Suspense>
  {children}
  <AuthModals />
  <div id="modal-root"></div>
</Providers>
```

`Suspense` stays imported from `react` (line 1). The `<div>Loading...</div>` fallback is gone.

- [ ] **Step 3: Navbar edits** (`src/components/navigation/navbar/index.tsx`)

1. Line 3 → `import React, { useRef, useState, useSyncExternalStore } from 'react';`
2. Line 6 → `import { useRouter } from 'next/navigation';`
3. Delete lines 23–25 (`Modal`, `LoginForm`, `RegisterForm` imports).
4. Delete lines 42–43 (`useCartMerge`, `useRecentlyViewedMerge` imports) and lines 45–48 (the `// Messaging` comment block and both hook imports). Keep line 41 (`CartIcon`).
5. Delete line 55 (`import { logout } …`). After line 59 (`useShop, useShopsByMember`) add:

```tsx
// Shell — session hooks, auth modals and the ?login/?register listener now live in
// features/shell (SessionEffects, AuthModals, AuthQueryListener), mounted by the root layout.
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { useLogout } from '@/features/shell/hooks/use-logout';
```

6. Delete lines 67–70 (`isLoginModalOpen`, `isRegisterModalOpen`, `inviteToken`, `inviteAcceptedShopName` state) and line 74 (`isSearchOverlayOpen` state).
7. Delete lines 86–87 (`useCartMerge();`, `useRecentlyViewedMerge();`), lines 89–91 (comment + `useRealtimeUnreadCount(...)` + `useOnlineStatus(...)`) and line 94 (`const searchParams = useSearchParams();`).
8. Directly after the `useShop(...)` line (current line 93) add:

```tsx
const openLogin = useAuthModalStore.use.openLogin();
const searchOverlayOpen = useShellStore.use.searchOverlayOpen();
const openSearch = useShellStore.use.openSearch();
const closeSearch = useShellStore.use.closeSearch();
const logout = useLogout();
```

9. Delete lines 151–246 inclusive (the query-param `useEffect`, `handleLogout`, `toggleLoginModal`, `toggleRegisterModal`, `handleLoginSuccess`, `handleInviteAccepted`, `handleRegisterSuccess`, `handleRegisterToLogin`). Line 248 (`const firstName = …`) follows the search handlers directly.
10. Line 273: `onClick={() => setSearchOverlayOpen(true)}` → `onClick={openSearch}`
11. Line 416: `<Button onClick={handleLogout} fullWidth>` → `<Button onClick={logout} fullWidth>`
12. Line 517: `<button onClick={toggleLoginModal} className={styles.link}>` → `<button type="button" onClick={() => openLogin()} className={styles.link}>`
13. Delete lines 538–562 (the `{/* Login Modal */}` and `{/* Register Modal */}` blocks).
14. Line 564: `<SearchOverlay isOpen={isSearchOverlayOpen} onClose={() => setSearchOverlayOpen(false)} />` → `<SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch} />`

`showToast`/`useToast` stay (used by the context-switch buttons). Nothing else in the file changes.

- [ ] **Step 4: navbar.module.scss** — delete lines 337–347 (the blank line, `// Modal Styles` comment and the `.modalHeader { … }` block) so the file ends with `.activeIcon`'s closing brace. `.modalHeader` now lives in `auth-modals.module.scss`.

- [ ] **Step 5: NotificationBell** — replace lines 3–9 with:

```tsx
import { useRef, useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { HiOutlineBell } from 'react-icons/hi';
import { useUnreadNotificationCount } from '@/features/notifications/hooks/use-unread-notification-count';
import styles from './notification-bell.module.scss';
```

and replace lines 19–22 with:

```tsx
const { data: unreadData } = useUnreadNotificationCount();
// Realtime invalidation is owned by SessionEffects (features/shell) — one channel per user.
const unreadCount = unreadData?.count ?? 0;
```

(`useAuth` and `useRealtimeNotifications` are no longer imported or called.)

- [ ] **Step 6: Verify**
      Run: `grep -c "useSearchParams\|<Modal\|useCartMerge()\|useRealtimeUnreadCount(\|useOnlineStatus(" src/components/navigation/navbar/index.tsx; grep -c "useRealtimeNotifications(" src/features/notifications/components/notification-bell/index.tsx; grep -c "Loading\.\.\." "src/app/(frontend)/layout.tsx"; grep -rln "useRealtimeNotifications(" src --include='*.tsx' | grep -v __tests__`
      Expected: `0`, `0`, `0`, and the last grep prints only `src/features/shell/components/session-effects/index.tsx`
      Run: `pnpm exec prettier --write src/components/navigation/navbar "src/app/(frontend)/layout.tsx" src/features/notifications/components/notification-bell && pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm test:run && pnpm build`
      Expected: all clean; build succeeds
      Run (dev server up, `pnpm dev`): `/ui-test` at 375×812 — `/` renders with no "Loading..." text; "Sign Up / Log In" click opens the Log In dialog; `/?login=true` opens the dialog and the URL becomes `/`; mobile search button opens the overlay, Escape closes it and focus returns to the button; after signing in with a guest cart item a "Cart merged" toast appears and the Network tab shows `PATCH /api/members/heartbeat`; the WebSocket frames show exactly one `phx_join` for `realtime:realtime-notifications-<uid>`; Log Out from the avatar dropdown lands on `/`.

- [ ] **Step 7: Commit**

```bash
git add "src/app/(frontend)/layout.tsx" src/components/navigation/navbar src/features/notifications/components/notification-bell
git commit -m "refactor(shell): mount SessionEffects/AuthQueryListener/AuthModals in the root layout; slim the Navbar"
```

---

### Task 2.11: Account page uses `useLogout`

**Files:**

- Modify: `src/app/(frontend)/dashboard/account/page.tsx:8`, `:35-42`, `:60-61`, `:130`

**Interfaces:**

- Consumes: `useLogout` (2.6)
- Produces: account-page Log out and delete-account go through the single sign-out path (context reset + `signingOut` + hard redirect)

- [ ] **Step 1: Pre-state**
      Run: `grep -n "services/auth\|window.location.href" "src/app/(frontend)/dashboard/account/page.tsx"`
      Expected: three hits (lines 8, 38, 61)

- [ ] **Step 2: Edit**

Line 8: `import { logout } from '@/features/auth/services/auth';` → `import { useLogout } from '@/features/shell/hooks/use-logout';`

Lines 35–42 (the whole `handleLogout` function) →

```tsx
// Single sign-out implementation: context reset + signingOut flag + hard redirect
const logout = useLogout();
const logoutAfterDelete = useLogout('/?account_deleted=true');
```

Lines 60–61:

```tsx
await logout();
window.location.href = '/?account_deleted=true';
```

→

```tsx
await logoutAfterDelete();
```

Line 130: `<Button style="secondary" onClick={handleLogout}>` → `<Button style="secondary" onClick={logout}>`

- [ ] **Step 3: Verify**
      Run: `grep -c "services/auth\|window.location.href\|handleLogout" "src/app/(frontend)/dashboard/account/page.tsx"; pnpm exec eslint "src/app/(frontend)/dashboard/account/page.tsx" && pnpm typecheck`
      Expected: `0`; clean
      Manual (dev server): from `/dashboard/account` click Log out → lands on `/` with **no** "You've been signed out" toast. Delete a throwaway account → lands on `/?account_deleted=true`, the "Your account has been deleted" toast shows once and the URL becomes `/`.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(frontend)/dashboard/account/page.tsx"
git commit -m "refactor(account): route logout and delete-account through useLogout"
```

---

### Task 2.12: Proxy guest redirect carries `returnTo`

**Files:**

- Modify: `src/proxy.ts:54-60`
- Test: `src/__tests__/proxy.test.ts` (modify `makeRequest` lines 20–30; replace the `/dashboard` guest case lines 91–98; add cases)

**Interfaces:**

- Consumes: `AuthQueryListener` URL contract (2.8)
- Produces: guests requesting `/dashboard/*` or `/shop/transfer/*` are redirected to `/?login=true&returnTo=<encodeURIComponent(pathname + search)>`

- [ ] **Step 1: Update the test**

Replace `makeRequest` (lines 20–30) with:

```ts
function makeRequest(pathname: string, search = '') {
  return {
    headers: new Headers(),
    cookies: {
      getAll: vi.fn().mockReturnValue([]),
      set: vi.fn(),
    },
    nextUrl: { pathname, search },
    url: `http://localhost${pathname}${search}`,
  } as unknown as import('next/server').NextRequest;
}
```

Replace the first `it` inside `describe('proxy — /dashboard', …)` (lines 91–98) with these two cases:

```ts
it('redirects unauthenticated user to /?login=true&returnTo=<path>', async () => {
  mockGetUser(null);
  const request = makeRequest('/dashboard');
  await proxy(request);
  expect(NextResponse.redirect).toHaveBeenCalledOnce();
  const redirectArg = vi.mocked(NextResponse.redirect).mock.calls[0][0] as URL;
  expect(redirectArg.pathname).toBe('/');
  expect(redirectArg.searchParams.get('login')).toBe('true');
  expect(redirectArg.searchParams.get('returnTo')).toBe('/dashboard');
});

it('carries the sub-path and query in returnTo', async () => {
  mockGetUser(null);
  const request = makeRequest('/dashboard/orders', '?x=1');
  await proxy(request);
  const redirectArg = vi.mocked(NextResponse.redirect).mock.calls[0][0] as URL;
  expect(redirectArg.searchParams.get('returnTo')).toBe('/dashboard/orders?x=1');
  expect(redirectArg.toString()).toBe(
    'http://localhost/?login=true&returnTo=%2Fdashboard%2Forders%3Fx%3D1',
  );
});
```

Add a new describe block before `describe('proxy — /onboarding', …)`:

```ts
describe('proxy — /shop/transfer', () => {
  it('redirects unauthenticated user with returnTo', async () => {
    mockGetUser(null);
    const request = makeRequest('/shop/transfer/tok');
    await proxy(request);
    expect(NextResponse.redirect).toHaveBeenCalledOnce();
    const redirectArg = vi.mocked(NextResponse.redirect).mock.calls[0][0] as URL;
    expect(redirectArg.pathname).toBe('/');
    expect(redirectArg.searchParams.get('login')).toBe('true');
    expect(redirectArg.searchParams.get('returnTo')).toBe('/shop/transfer/tok');
  });

  it('lets an authenticated user through', async () => {
    mockGetUser({ id: 'user-1' });
    const request = makeRequest('/shop/transfer/tok');
    await proxy(request);
    expect(NextResponse.redirect).not.toHaveBeenCalled();
  });
});
```

In the `/onboarding` describe's first case, after `expect(redirectArg.pathname).toBe('/');` add `expect(redirectArg.searchParams.get('login')).toBeNull();` (the onboarding redirect must stay bare).

- [ ] **Step 2: Run test to verify it fails**
      Run: `pnpm vitest run src/__tests__/proxy.test.ts`
      Expected: FAIL — `AssertionError: expected null to be 'true'` (3 failing cases)

- [ ] **Step 3: Write the implementation** — replace `src/proxy.ts` lines 54–60 with:

```ts
if (
  !user &&
  (request.nextUrl.pathname.startsWith('/dashboard') ||
    request.nextUrl.pathname.startsWith('/shop/transfer'))
) {
  // Guests land on the home page with the login modal open and continue to the
  // requested page after signing in (AuthQueryListener consumes both params).
  const url = new URL('/', request.url);
  url.searchParams.set('login', 'true');
  url.searchParams.set('returnTo', request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(url);
}
```

- [ ] **Step 4: Run test to verify it passes**
      Run: `pnpm vitest run src/__tests__/proxy.test.ts`
      Expected: PASS (14 tests)

- [ ] **Step 5: Lint + typecheck**
      Run: `pnpm exec eslint src/proxy.ts src/__tests__/proxy.test.ts && pnpm typecheck`
      Expected: clean
      Run (dev server): `curl -sI 'http://localhost:3000/dashboard/orders?x=1' | grep -i '^location'`
      Expected: `location: /?login=true&returnTo=%2Fdashboard%2Forders%3Fx%3D1` (Next may prefix the origin)

- [ ] **Step 6: Commit**

```bash
git add src/proxy.ts src/__tests__/proxy.test.ts
git commit -m "feat(proxy): send guests to /?login=true&returnTo=<path> for protected routes"
```

---

## Step 2 verification (run before opening the PR)

## End-of-step verification (spec §9 row 2 + §10 rows)

### CI gates (all must be green)

```bash
pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build
```

### Ownership greps (each must hold)

```bash
# Navbar no longer owns search params, modals or session hooks
grep -c "useSearchParams\|<Modal\|useCartMerge()\|useRealtimeUnreadCount(\|useOnlineStatus(\|services/auth" src/components/navigation/navbar/index.tsx   # → 0
# exactly one realtime-notifications owner
grep -rln "useRealtimeNotifications(" src --include='*.tsx' | grep -v __tests__          # → only src/features/shell/components/session-effects/index.tsx
# exactly one realtime-unread owner
grep -rln "useRealtimeUnreadCount(" src --include='*.tsx' | grep -v __tests__            # → only src/features/shell/components/session-effects/index.tsx
# root "Loading..." fallback deleted
grep -c "Loading\.\.\." "src/app/(frontend)/layout.tsx"                                 # → 0
# logout() service is called only by useLogout
grep -rn "await logout()" src --include='*.ts' --include='*.tsx' | grep -v __tests__     # → only src/features/shell/hooks/use-logout.ts
# shell tests exist for every deliverable
ls src/features/shell/config/__tests__/routes.test.ts src/features/shell/stores/__tests__/auth-modal-store.test.ts src/features/shell/stores/__tests__/shell-store.test.ts src/features/shell/utils/__tests__/sanitize-return-to.test.ts src/features/shell/hooks/__tests__/use-logout.test.tsx src/features/shell/components/session-effects/__tests__/index.test.tsx src/features/shell/components/auth-query-listener/__tests__/index.test.tsx src/features/shell/components/auth-modals/__tests__/index.test.tsx
pnpm vitest run src/features/shell src/__tests__/proxy.test.ts                           # → 9 files, ~140 tests passing
```

### Proxy contract (dev server running: `pnpm dev`)

```bash
curl -sI 'http://localhost:3000/dashboard/orders?x=1' | grep -i '^location'   # → location: …/?login=true&returnTo=%2Fdashboard%2Forders%3Fx%3D1
curl -sI 'http://localhost:3000/shop/transfer/tok'     | grep -i '^location'   # → location: …/?login=true&returnTo=%2Fshop%2Ftransfer%2Ftok
curl -sI 'http://localhost:3000/onboarding'            | grep -i '^location'   # → no login= param (guest is not redirected)
```

### `/ui-test` assertions (375×812 unless noted; repeat the dialog cases at 1280×800)

- `/` (guest): no "Loading..." text in the static HTML (`curl -s http://localhost:3000/ | grep -c 'Loading...'` → 0); "Sign Up / Log In" opens the Log In dialog (`role=dialog`, name "Log In"); Escape closes it and focus returns to the button.
- `/?login=true` (guest): Log In dialog opens; `location.search === ''`. Signed in: no dialog, URL stripped.
- `/?register=true&invite=<token>` (guest): Create Your Account dialog opens. Signed in: lands on `/invite/<token>`.
- `/?verified=true` (guest): toast "Email verified" + Log In dialog; signed in: toast only ("Your email address is confirmed.").
- `/?auth_error=true`: toast "We couldn't confirm your email"; guest also gets the Log In dialog.
- `/?account_deleted=true`: toast "Your account has been deleted" exactly once; reload → no toast; URL is `/`.
- Guest visits `/dashboard/orders` → URL `/?login=true&returnTo=%2Fdashboard%2Forders` → Log In dialog → sign in → lands on `/dashboard/orders` without a second tap.
- Guest visits `/?login=true&returnTo=//evil.com` and `/?login=true&returnTo=https%3A%2F%2Fevil.com`: dialog opens, sign in → stays on `/` (continuation dropped).
- Sign in with an item in the guest cart → "Cart merged" toast; Network shows `PATCH /api/members/heartbeat` immediately after login and every 60 s.
- Supabase Realtime (DevTools WS frames or the Supabase inspector): exactly one `phx_join` for `realtime:realtime-notifications-<uid>` and one for `realtime:realtime-unread-<uid>`.
- Bell still works: an inserted notification updates the badge (invalidation now comes from `SessionEffects`).
- Log Out from the avatar dropdown → `/` as guest, **no** "You've been signed out" toast. Log out from `/dashboard/account` → same.
- Sign out in a second tab while the first tab is on `/dashboard` → first tab shows "You've been signed out" and is on `/`.
- Delete a throwaway account from `/dashboard/account` → lands on `/?account_deleted=true` → toast once, URL becomes `/`.
- `/invite/<token>` (guest): "Sign Up" opens the register dialog with the invite; "Sign In" opens the Log In dialog; both strip the params.
- Mobile search button (375) opens the overlay; the overlay's Escape closes it and focus returns to the search button.
- No console errors on `/`, `/search?q=rod`, `/listing/[id]`, `/cart`, `/dashboard`, `/dashboard/account`.

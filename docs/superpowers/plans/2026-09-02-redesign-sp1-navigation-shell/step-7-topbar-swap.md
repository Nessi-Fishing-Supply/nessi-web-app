# Step 7: TopBar swap

Part of `../2026-09-02-redesign-sp1-navigation-shell.md` (read its Global Constraints and Execution rules first; the interface contract is `contract.md` in this folder). Spec: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` §9 step 7.

Step 7 replaces the legacy Navbar inside AppShell with the registry-driven TopBar (brand on the green bar, parchment detail bar with back link + title below lg on dashboard routes, minimal logo-only bar on linear flows), built from three new presentational/shell pieces: PrimaryNav (lg text row reusing useTabItems + SellFab pill), SiteSearch (the Navbar combobox moved verbatim and restyled for the green bar) and AccountTrigger/AccountMenu (hub link below lg, non-modal dialog popover at lg) fed by the new useShellIdentity hook. OnboardingBanner takes over sessionStorage dismissal with warning tokens, SideNav becomes lg-only and sticky under --shell-top-inset together with the dashboard row, the five sticky columns and the onboarding page height, and the SearchOverlay/DesktopSearchDropdown surfaces drop raw white. Tasks are ordered so every commit compiles and passes tests: new components land first with their tests (7.1–7.7), AppShell swaps Navbar for TopBar (7.8), pure-SCSS offsets follow (7.9), and only then are navbar/, notification-bar/, notification-bell/, notification-panel/ and controls/dropdown/ deleted with the barrel line (7.10), followed by the browser/a11y verification (7.11).

**Produces:** ShellIdentity, useShellIdentity — src/features/shell/hooks/use-shell-identity.ts; PrimaryNavProps, default PrimaryNav (<nav aria-label="Primary">, display:none below lg) — src/components/navigation/primary-nav/index.tsx; TopBarDetail, TopBarProps, default TopBar (<header role="banner">, private --top-bar-height, mobileBrand/mobileDetail/mobileMinimal/mobileNone + desktopBrand/desktopMinimal/desktopNone classes) — src/components/navigation/top-bar/index.tsx; SiteSearchProps, default SiteSearch (<form role="search" aria-label="Site search">, input#site-search role=combobox, listbox desktop-search-suggestions) — src/features/shell/components/site-search/index.tsx; default AccountMenu (<div role="dialog" aria-label="Account" id=shell-account-menu>, non-modal) — src/features/shell/components/account-menu/index.tsx; default AccountTrigger (placeholder / guest Sign in button / member <Link href="/dashboard"> + button#shell-account-trigger aria-haspopup=dialog) — src/features/shell/components/account-trigger/index.tsx; OnboardingBanner: sessionStorage['nessi-onboarding-dismissed'] via useSyncExternalStore, warning tokens — src/components/navigation/onboarding-banner/index.tsx; AppShell renders TopBar from the route registry (brand link aria-label="Nessi — Home", PrimaryNav + SellFab variant=pill, SearchPill tone=light below md + SiteSearch md+, CartIcon tone=light + AccountTrigger; no banner when topBar and topBarDesktop are both 'none') — src/features/shell/components/app-shell/index.tsx; classes brandLink, logo, pillSlot, siteSearchSlot — app-shell.module.scss; SideNav stylesheet: lg-only, position: sticky; top: var(--shell-top-inset); height: calc(100dvh - var(--shell-top-inset)); overflow-y: auto; width var(--width-sidebar); --surface-page; classes sideNav, list, link ([aria-current='page']), icon, label (step 5 markup unchanged) — src/components/navigation/side-nav/side-nav.module.scss; .dashboardLayout row + min-height calc(100dvh - var(--shell-top-inset)) at lg only; .mainContent flex:1 min-width:0 — src/app/(frontend)/dashboard/dashboard.module.scss; Sticky columns offset by --shell-top-inset: listing-detail .detailsColumn, filter-panel .sidebar (+ max-height), account .sidebar, orders-page .detailColumn (+ max-height), cart-page .summaryColumn; onboarding .page min-height calc(100dvh - var(--shell-top-inset)); search-overlay.module.scss and desktop-search-dropdown.module.scss use --surface-overlay (no --color-white); Deleted: src/components/navigation/navbar/, src/components/navigation/notification-bar/, src/features/notifications/components/notification-bell/, src/features/notifications/components/notification-panel/, src/components/controls/dropdown/; src/components/controls/index.ts drops the Dropdown export line; Tests: use-shell-identity, primary-nav, top-bar, site-search, account-menu, account-trigger, onboarding-banner, app-shell (rewritten) **tests**

**Consumes:** getShellConfig / ShellConfig (topBar, topBarDesktop, detailTitle, backHref, backLabel) via useShellConfig — src/features/shell/config/routes.ts, src/features/shell/hooks/use-shell-config.ts (steps 2, 4); useTabItems, useSellEntry, useKeyboardOpen, useShellBadges (accountDot) — src/features/shell/hooks/_ (step 4); useShellStore (accountMenuOpen, openAccountMenu, closeAccountMenu, toggleAccountMenu, searchOverlayOpen, closeSearch, setKeyboardOpen, signingOut, reset) + selectAnyShellOverlayOpen — src/features/shell/stores/shell-store.ts (step 2); useAuthModalStore.getState().openLogin({ returnFocusTo }) / reset() — src/features/shell/stores/auth-modal-store.ts (step 2); useLogout — src/features/shell/hooks/use-logout.ts (step 2); ACCOUNT_TRIGGER_ID, ACCOUNT_MENU_ID, BODY_CLASS_BOTTOM_BAR, BODY_CLASS_TOP_BAR, BODY_CLASS_TOP_BAR_DESKTOP — src/features/shell/constants.ts (step 2); MAIN_CONTENT_ID, SHELL_BOTTOM_PROBE_ID — src/features/shared/constants/dom-ids.ts (step 1); useIsMounted — src/features/shared/hooks/use-is-mounted.ts (step 1); TabBarItem (variant 'row') + TabItem type — src/components/navigation/tab-bar-item (step 4); BottomTabBar, SellFab (variant 'pill') — src/components/navigation/_ (step 4); SearchPill (tone 'light') — src/features/shell/components/search-pill (step 3); ContextSwitcher (onSwitched) — src/features/shell/components/context-switcher (step 6); SessionEffects, AuthQueryListener, AuthModals, SellEntryController, ContextSheet — src/features/shell/components/\* (steps 2, 4, 6); PageHeader (as='div', titleAs='p', backHref, backLabel) — src/components/layout/page-header (step 1); Avatar (hasDot, decorative, isShop, colorSeed) — src/components/controls/avatar (step 1); CartIcon (tone 'light') — src/features/cart/components/cart-icon (step 1); useShopPermissions().isPending — src/features/shops/hooks/use-shop-permissions.ts (step 1); useRecentSearches, RECENT_SEARCHES_STORAGE_KEY — src/features/listings/hooks/use-recent-searches.ts (step 1); RecentSearches / SearchQuickCategories onClick activation — step 3; --shell-top-inset, body.hasTopBar / body.hasTopBarDesktop rules — src/styles/globals.scss (step 1); Existing: useAuth, useContextStore, useMember, useShop, useShopsByMember, hasAccess, formatMemberName, useAutocomplete, DesktopSearchDropdown, SearchOverlay, OnboardingBanner, Button, AppLink, LogoFull (src/assets/logos/logo_full.svg), LISTING_CATEGORIES

---

## Step 7 — TopBar swap

All paths are relative to the repo root. Every task assumes steps 1–6 have landed on `main` exactly as the interface contract describes (names cited per task in **Interfaces → Consumes**). Run every command from the repo root with pnpm.

Conventions that apply to every task below (verified in-repo):

- Tests: `/// <reference types="@testing-library/jest-dom" />` first line; `cleanup()` + `vi.clearAllMocks()` in `beforeEach`; `fireEvent` only (no user-event); mock `@/features/auth/context` with a `vi.hoisted` state object; mock `next/navigation` with the `nav` object idiom; mock **services** behind `new QueryClient({ defaultOptions: { queries: { retry: false } } })`; drive the real `useContextStore` / `useShellStore` / `useAuthModalStore` with `setState` / `reset()`; `next/link` → `<a>` and `next/image` → `<img>` are globally mocked in `vitest.setup.mts`.
- SCSS: `@use '@/styles/mixins/breakpoints' as *;`, mobile-first base, `@include breakpoint(md|lg)` only, tokens only (`--spacing-*`, `--font-size-*`, `--font-weight-*`, `--radius-*`, `--shadow-*`, `--z-*`, `--height-*`, `--min-touch-target`, `--surface-*`, `--color-*`), no hand-written vendor prefixes.
- Commit message format `<type>(<scope>): <summary>`; end the body with the two attribution lines shown in Task 7.1 Step 6 on every commit.

---

### Task 7.1: `useShellIdentity` hook

**Files:**

- Create: `src/features/shell/hooks/use-shell-identity.ts`
- Test: `src/features/shell/hooks/__tests__/use-shell-identity.test.tsx`

**Interfaces:**

- Consumes: `useIsMounted()` from `@/features/shared/hooks/use-is-mounted` (step 1); `useAuth()` from `@/features/auth/context` (`{ user, isAuthenticated, isLoading }`); `useContextStore.use.activeContext()` from `@/features/context/stores/context-store` (`ActiveContext = { type: 'member' } | { type: 'shop'; shopId: string; shopName?: string }`); `useMember(userId: string, enabled = true)` from `@/features/members/hooks/use-member` (key `['members', id]`, service `getMember` in `@/features/members/services/member`); `useShop(id: string, enabled = true)` from `@/features/shops/hooks/use-shops` (key `['shops', id]`, service `getShop` in `@/features/shops/services/shop`); `formatMemberName(firstName: string, lastName: string)` from `@/features/members/utils/format-name`. `members.first_name`/`last_name` are non-null `string`; `members.avatar_url`, `shops.avatar_url` are `string | null`; `shops.shop_name` is `string` (from `src/types/database.ts`).
- Produces: `export interface ShellIdentity { displayName: string; avatarUrl: string | null; isShop: boolean; colorSeed: string; isReady: boolean; memberName: string | null; shopName: string | null }` and `export function useShellIdentity(): ShellIdentity` in `src/features/shell/hooks/use-shell-identity.ts` — consumed by Tasks 7.5 and 7.6.

- [ ] **Step 1: Write the failing test**

`src/features/shell/hooks/__tests__/use-shell-identity.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { useShellIdentity } from '../use-shell-identity';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));

vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

const getShop = vi.hoisted(() => vi.fn());
vi.mock('@/features/shops/services/shop', () => ({ getShop }));

const MEMBER = {
  id: 'user-1',
  first_name: 'Alex',
  last_name: 'Holloway',
  avatar_url: 'https://cdn.test/alex.webp',
  is_seller: false,
};

const SHOP = { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null, slug: 'reel-deals' };

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  getMember.mockResolvedValue(MEMBER);
  getShop.mockResolvedValue(SHOP);
});

describe('useShellIdentity', () => {
  it('is ready immediately for a guest with an empty identity', () => {
    const { result } = renderHook(() => useShellIdentity(), { wrapper: createWrapper() });

    expect(result.current.isReady).toBe(true);
    expect(result.current.displayName).toBe('');
    expect(result.current.avatarUrl).toBeNull();
    expect(result.current.isShop).toBe(false);
    expect(result.current.memberName).toBeNull();
    expect(result.current.shopName).toBeNull();
    expect(getMember).not.toHaveBeenCalled();
  });

  it('is not ready while auth is still loading', () => {
    authState.isLoading = true;

    const { result } = renderHook(() => useShellIdentity(), { wrapper: createWrapper() });

    expect(result.current.isReady).toBe(false);
    expect(result.current.displayName).toBe('');
  });

  it('uses the members-row name and avatar in member context', async () => {
    authState.user = { id: 'user-1' };

    const { result } = renderHook(() => useShellIdentity(), { wrapper: createWrapper() });

    expect(result.current.isReady).toBe(false);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    expect(result.current.displayName).toBe('Alex Holloway');
    expect(result.current.memberName).toBe('Alex Holloway');
    expect(result.current.avatarUrl).toBe('https://cdn.test/alex.webp');
    expect(result.current.isShop).toBe(false);
    expect(result.current.colorSeed).toBe('user-1');
    expect(result.current.shopName).toBeNull();
    expect(getShop).not.toHaveBeenCalled();
  });

  it('uses the active shop name in shop context and flags isShop', async () => {
    authState.user = { id: 'user-1' };
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });

    const { result } = renderHook(() => useShellIdentity(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isReady).toBe(true));

    expect(result.current.displayName).toBe('Reel Deals');
    expect(result.current.shopName).toBe('Reel Deals');
    expect(result.current.memberName).toBe('Alex Holloway');
    expect(result.current.isShop).toBe(true);
    expect(result.current.colorSeed).toBe('shop-1');
    expect(result.current.avatarUrl).toBeNull();
    expect(getShop).toHaveBeenCalledWith('shop-1');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-shell-identity.test.tsx`
Expected: FAIL with `Error: Failed to resolve import "../use-shell-identity"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/hooks/use-shell-identity.ts`:

```ts
'use client';

import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { formatMemberName } from '@/features/members/utils/format-name';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { useShop } from '@/features/shops/hooks/use-shops';

export interface ShellIdentity {
  /** Shop name in shop context, otherwise the members-row name; '' until isReady. */
  displayName: string;
  avatarUrl: string | null;
  isShop: boolean;
  /** Stable seed for the Avatar gradient: shop id in shop context, else the user id. */
  colorSeed: string;
  /** mounted && auth resolved && (guest || member row resolved) && (member ctx || shop row resolved). */
  isReady: boolean;
  /** Always the member's own name (popover "Logged in as …"), even in shop context. */
  memberName: string | null;
  /** Active shop name in shop context, otherwise null. */
  shopName: string | null;
}

export function useShellIdentity(): ShellIdentity {
  const mounted = useIsMounted();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const activeContext = useContextStore.use.activeContext();

  const isShopCtx = mounted && isAuthenticated && activeContext.type === 'shop';
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const ctxShopName = activeContext.type === 'shop' ? (activeContext.shopName ?? null) : null;

  const { data: member, isError: memberError } = useMember(user?.id ?? '', !!user);
  const { data: shop, isError: shopError } = useShop(shopId, isShopCtx);

  // TanStack v5 keeps disabled queries in status 'pending' forever, so "resolved"
  // is expressed through data/error, never through isPending/isLoading.
  const memberResolved = !isAuthenticated || member !== undefined || memberError;
  const shopResolved = !isShopCtx || shop !== undefined || shopError;
  const isReady = mounted && !authLoading && memberResolved && shopResolved;

  const memberName = member ? formatMemberName(member.first_name, member.last_name) : null;
  const shopName = isShopCtx ? (shop?.shop_name ?? ctxShopName) : null;

  const displayName = !isReady ? '' : isShopCtx ? (shopName ?? '') : (memberName ?? '');
  const avatarUrl = isShopCtx ? (shop?.avatar_url ?? null) : (member?.avatar_url ?? null);
  const colorSeed = isShopCtx ? shopId : (user?.id ?? '');

  return { displayName, avatarUrl, isShop: isShopCtx, colorSeed, isReady, memberName, shopName };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-shell-identity.test.tsx`
Expected: PASS (4 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/shell/hooks/use-shell-identity.ts src/features/shell/hooks/__tests__/use-shell-identity.test.tsx && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/hooks/use-shell-identity.ts src/features/shell/hooks/__tests__/use-shell-identity.test.tsx
git commit -m "feat(shell): add useShellIdentity hook

Resolves the shell's display identity from the members row or the active shop.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.2: `PrimaryNav` (lg text row)

**Files:**

- Create: `src/components/navigation/primary-nav/index.tsx`
- Create: `src/components/navigation/primary-nav/primary-nav.module.scss`
- Test: `src/components/navigation/primary-nav/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `TabBarItem` default export and `TabItem` type from `@/components/navigation/tab-bar-item` (step 4): `TabItem = { id: string; label: string; href: string; icon: IconType; activeIcon: IconType; isActive: boolean; busy?: boolean; dot?: boolean; dotLabel?: string; gate?: (event: React.MouseEvent<HTMLButtonElement>) => void }`, `TabBarItemProps = { item: TabItem; variant?: 'bar' | 'row' }`; a link when `gate` is undefined (`aria-current="page"` when active, `aria-label` = label [+ `, dotLabel`]) and `<button type="button" aria-haspopup="dialog">` when `gate` is defined.
- Produces: `export interface PrimaryNavProps { items: TabItem[]; sell: React.ReactNode; className?: string }` and `export default function PrimaryNav(props: PrimaryNavProps)` rendering `<nav aria-label="Primary">` (display:none below lg) — consumed by Task 7.8.

- [ ] **Step 1: Write the failing test**

`src/components/navigation/primary-nav/__tests__/index.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react';
import { HiOutlineHome, HiHome, HiOutlineSearch, HiSearch } from 'react-icons/hi';
import type { TabItem } from '@/components/navigation/tab-bar-item';
import PrimaryNav from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const items: TabItem[] = [
  { id: 'home', label: 'Home', href: '/', icon: HiOutlineHome, activeIcon: HiHome, isActive: true },
  {
    id: 'browse',
    label: 'Browse',
    href: '/search',
    icon: HiOutlineSearch,
    activeIcon: HiSearch,
    isActive: false,
  },
];

describe('PrimaryNav', () => {
  it('renders a navigation landmark named Primary', () => {
    render(<PrimaryNav items={items} sell={<button type="button">Sell</button>} />);
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
  });

  it('renders one row per item followed by the sell slot', () => {
    render(<PrimaryNav items={items} sell={<button type="button">Sell</button>} />);
    const rows = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(rows[1]).getByRole('link', { name: 'Browse' })).toHaveAttribute(
      'href',
      '/search',
    );
    expect(within(rows[2]).getByRole('button', { name: 'Sell' })).toBeInTheDocument();
  });

  it('marks only the active item with aria-current="page"', () => {
    render(<PrimaryNav items={items} sell={null} />);
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Browse' })).not.toHaveAttribute('aria-current');
  });

  it('renders a gated item as a dialog-opening button, not a link', () => {
    const gate = vi.fn();
    render(
      <PrimaryNav
        items={[{ ...items[1], id: 'inbox', label: 'Inbox', href: '/dashboard/messages', gate }]}
        sell={null}
      />,
    );
    const button = screen.getByRole('button', { name: 'Inbox' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('link', { name: 'Inbox' })).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(gate).toHaveBeenCalledTimes(1);
  });

  it('applies an extra className to the nav element', () => {
    render(<PrimaryNav items={items} sell={null} className="extra" />);
    expect(screen.getByRole('navigation', { name: 'Primary' })).toHaveClass('extra');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/navigation/primary-nav/__tests__/index.test.tsx`
Expected: FAIL with `Error: Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/components/navigation/primary-nav/index.tsx`:

```tsx
'use client';

import React from 'react';
import TabBarItem, { type TabItem } from '@/components/navigation/tab-bar-item';
import styles from './primary-nav.module.scss';

export interface PrimaryNavProps {
  items: TabItem[];
  sell: React.ReactNode;
  className?: string;
}

/**
 * The lg+ text row of the brand TopBar: the same TabItem[] as the BottomTabBar
 * (gating/active logic lives in useTabItems) plus the Sell pill. Hidden below lg
 * with display:none so exactly one "Primary" navigation is exposed per viewport.
 */
export default function PrimaryNav({ items, sell, className }: PrimaryNavProps) {
  return (
    <nav aria-label="Primary" className={`${styles.nav} ${className ?? ''}`}>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id} className={styles.item}>
            <TabBarItem item={item} variant="row" />
          </li>
        ))}
        <li className={`${styles.item} ${styles.sellSlot}`}>{sell}</li>
      </ul>
    </nav>
  );
}
```

`src/components/navigation/primary-nav/primary-nav.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

/* lg-only text row inside the brand TopBar. Below lg the BottomTabBar is the
   exposed "Primary" navigation; display:none removes this one from the a11y tree. */
.nav {
  display: none;

  @include breakpoint(lg) {
    display: flex;
    align-items: center;
    min-width: 0;
  }
}

.list {
  display: flex;
  align-items: center;
  gap: var(--spacing-100);
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  display: flex;
  align-items: center;
}

.sellSlot {
  margin-left: var(--spacing-300);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/navigation/primary-nav/__tests__/index.test.tsx`
Expected: PASS (5 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/components/navigation/primary-nav && pnpm exec stylelint 'src/components/navigation/primary-nav/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/components/navigation/primary-nav
git commit -m "feat(navigation): add PrimaryNav lg text row

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.3: `TopBar` (brand · detail · minimal · none)

**Files:**

- Create: `src/components/navigation/top-bar/index.tsx`
- Create: `src/components/navigation/top-bar/top-bar.module.scss`
- Test: `src/components/navigation/top-bar/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `PageHeader` default export from `@/components/layout/page-header` (step 1 props: `{ title?: string; onBack?: () => void; backHref?: string; backLabel?: string; titleAs?: 'h1' | 'p'; as?: 'header' | 'div'; actions?: React.ReactNode; className?: string }` — `backHref` renders `<Link href={backHref} aria-label={backLabel}>` with `HiChevronLeft`, `titleAs="p"` renders `<p className={styles.title}>` as a direct child of the root). Tokens: `--height-nav-top` (56px), `--z-400`, `--surface-nav`, `--surface-page`, `--color-surface-500`, `--color-white`, `--color-neutral-900`, `--font-weight-500`, `--min-touch-target`, `--spacing-200|300|400|500|600|700`.
- Produces: `export interface TopBarDetail { title: string; backHref: string; backLabel: string }`, `export interface TopBarProps { variant: 'brand' | 'detail' | 'minimal' | 'none'; desktopVariant?: 'brand' | 'minimal' | 'none'; brand: React.ReactNode; search?: React.ReactNode; primaryNav?: React.ReactNode; actions?: React.ReactNode; detail?: TopBarDetail; className?: string }`, `export default function TopBar(props: TopBarProps)` rendering `<header role="banner">` with the private `--top-bar-height` — consumed by Task 7.8 and step 8's showcase.

- [ ] **Step 1: Write the failing test**

`src/components/navigation/top-bar/__tests__/index.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import TopBar from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const brand = (
  <a href="/" aria-label="Nessi — Home">
    Nessi
  </a>
);
const search = (
  <button type="button" aria-label="Search">
    Search
  </button>
);
const actions = (
  <a href="/cart" aria-label="Cart">
    Cart
  </a>
);
const primaryNav = (
  <nav aria-label="Primary">
    <a href="/">Home</a>
  </nav>
);
const detail = { title: 'Orders', backHref: '/dashboard', backLabel: 'Back to account' };

describe('TopBar', () => {
  it('renders exactly one banner landmark and never nests a header', () => {
    const { container } = render(
      <TopBar
        variant="detail"
        desktopVariant="brand"
        brand={brand}
        actions={actions}
        detail={detail}
      />,
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(container.querySelectorAll('header')).toHaveLength(1);
  });

  it('brand variant renders the brand link, search, primary nav and actions', () => {
    const { container } = render(
      <TopBar
        variant="brand"
        brand={brand}
        search={search}
        primaryNav={primaryNav}
        actions={actions}
      />,
    );
    expect(screen.getByRole('link', { name: 'Nessi — Home' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
    expect(container.querySelector('header')!.className).toMatch(/mobileBrand/);
  });

  it('minimal variant renders only the brand link', () => {
    render(
      <TopBar
        variant="minimal"
        desktopVariant="minimal"
        brand={brand}
        search={search}
        primaryNav={primaryNav}
        actions={actions}
      />,
    );
    expect(screen.getByRole('link', { name: 'Nessi — Home' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Search' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Cart' })).not.toBeInTheDocument();
  });

  it('detail variant renders a back link with the registry label/href and a readable title', () => {
    render(<TopBar variant="detail" desktopVariant="brand" brand={brand} detail={detail} />);
    const back = screen.getByRole('link', { name: 'Back to account' });
    expect(back).toHaveAttribute('href', '/dashboard');
    const title = screen.getByText('Orders');
    expect(title.tagName).toBe('P');
    expect(title).not.toHaveAttribute('aria-hidden');
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('detail variant keeps the brand row for lg when desktopVariant is brand', () => {
    render(
      <TopBar
        variant="detail"
        desktopVariant="brand"
        brand={brand}
        actions={actions}
        detail={detail}
      />,
    );
    expect(screen.getByRole('link', { name: 'Nessi — Home' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
  });

  it('does not render the detail row without a detail prop', () => {
    render(<TopBar variant="detail" brand={brand} />);
    expect(screen.queryByRole('link', { name: 'Back to account' })).not.toBeInTheDocument();
  });

  it('applies the per-breakpoint variant classes and any extra className', () => {
    const { container } = render(
      <TopBar variant="none" desktopVariant="brand" brand={brand} className="extra" />,
    );
    const header = container.querySelector('header')!;
    expect(header.className).toMatch(/mobileNone/);
    expect(header.className).toMatch(/desktopBrand/);
    expect(header).toHaveClass('extra');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/navigation/top-bar/__tests__/index.test.tsx`
Expected: FAIL with `Error: Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/components/navigation/top-bar/index.tsx`:

```tsx
'use client';

import React from 'react';
import PageHeader from '@/components/layout/page-header';
import styles from './top-bar.module.scss';

export interface TopBarDetail {
  title: string;
  backHref: string;
  backLabel: string;
}

export interface TopBarProps {
  /** Below lg. 'none' hides the header below lg via CSS. */
  variant: 'brand' | 'detail' | 'minimal' | 'none';
  /** lg and up. Registry rows differ per breakpoint, so it is passed separately. */
  desktopVariant?: 'brand' | 'minimal' | 'none';
  /** `<Link href="/" aria-label="Nessi — Home">` — supplied by AppShell. */
  brand: React.ReactNode;
  /** SearchPill (below md) + SiteSearch (md+), CSS-toggled by the caller's wrappers. */
  search?: React.ReactNode;
  /** `<PrimaryNav …/>` (lg+). */
  primaryNav?: React.ReactNode;
  /** `<CartIcon tone="light"/>` + `<AccountTrigger/>`. */
  actions?: React.ReactNode;
  /** Required when variant === 'detail'. */
  detail?: TopBarDetail;
  className?: string;
}

const MOBILE_CLASS: Record<TopBarProps['variant'], string> = {
  brand: styles.mobileBrand,
  detail: styles.mobileDetail,
  minimal: styles.mobileMinimal,
  none: styles.mobileNone,
};

const DESKTOP_CLASS: Record<NonNullable<TopBarProps['desktopVariant']>, string> = {
  brand: styles.desktopBrand,
  minimal: styles.desktopMinimal,
  none: styles.desktopNone,
};

/**
 * The shell's sticky banner. It owns its own height through the private
 * `--top-bar-height` and never reads `--shell-top-inset` (that token is 0 until
 * hydration); everything offset from the top reads the inset instead.
 */
export default function TopBar({
  variant,
  desktopVariant = 'brand',
  brand,
  search,
  primaryNav,
  actions,
  detail,
  className,
}: TopBarProps) {
  // Search / nav / actions exist only when some breakpoint shows the brand bar;
  // minimal (both breakpoints) renders the logo link alone.
  const showBrandSlots = variant === 'brand' || desktopVariant === 'brand';
  const showDetail = variant === 'detail' && !!detail;

  const headerClassName = [
    styles.header,
    MOBILE_CLASS[variant],
    DESKTOP_CLASS[desktopVariant],
    className ?? '',
  ].join(' ');

  return (
    <header role="banner" className={headerClassName}>
      <div className={styles.brandRow}>
        <div className={styles.brandSlot}>{brand}</div>
        {showBrandSlots && primaryNav ? (
          <div className={styles.primaryNav}>{primaryNav}</div>
        ) : null}
        {showBrandSlots && search ? <div className={styles.search}>{search}</div> : null}
        {showBrandSlots && actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
      {showDetail ? (
        <div className={styles.detailRow}>
          <PageHeader
            as="div"
            titleAs="p"
            backHref={detail.backHref}
            backLabel={detail.backLabel}
            title={detail.title}
            className={styles.detail}
          />
        </div>
      ) : null}
    </header>
  );
}
```

`src/components/navigation/top-bar/top-bar.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

/* The bar owns its own height. It never reads --shell-top-inset (0 before
   hydration); consumers offset from the top with --shell-top-inset instead.
   Surface and text colour live on the per-breakpoint variant classes below —
   every key of MOBILE_CLASS / DESKTOP_CLASS in index.tsx has a real rule here,
   so no map entry resolves to undefined — never on .header itself. */
.header {
  --top-bar-height: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px));

  position: sticky;
  top: 0;
  z-index: var(--z-400);
  height: var(--top-bar-height);

  /* Unitless 0 fallback (stylelint length-zero-no-unit); the calc() above keeps
     0px because calc() rejects a bare 0 next to a length. */
  padding-top: env(safe-area-inset-top, 0);
}

/* ── Below lg: the mobile variant decides ── */

/* Brand chrome. minimal shares it: the spec's top-bar row defines minimal as
   "brand background + logo link only" (linear flows). */
.mobileBrand,
.mobileMinimal {
  background: var(--surface-nav);
  color: var(--color-white);
}

.mobileNone {
  display: none;
}

.mobileDetail {
  background: var(--surface-page);
  color: var(--color-neutral-900);
  box-shadow: inset 0 -1px 0 var(--color-surface-500); /* 1px rule without changing the 56px row */
}

.brandRow {
  display: flex;
  align-items: center;
  gap: var(--spacing-300);
  height: var(--height-nav-top);
  padding: 0 var(--spacing-400);

  @include breakpoint(md) {
    padding: 0 var(--spacing-600);
  }

  @include breakpoint(lg) {
    gap: var(--spacing-500);
    padding: 0 var(--spacing-700);
  }
}

.mobileDetail .brandRow {
  display: none;
}

.brandSlot {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.search {
  display: flex;
  flex: 1;
  min-width: 0;
}

.primaryNav {
  display: none;
}

.actions {
  display: flex;
  align-items: center;
  gap: var(--spacing-200);
  margin-left: auto;
  flex-shrink: 0;
}

.mobileMinimal .search,
.mobileMinimal .actions {
  display: none;
}

.detailRow {
  display: flex;
  height: var(--height-nav-top);
}

.detailRow .detail {
  flex: 1;
  height: var(--height-nav-top);
  background: transparent;
}

.detail > p {
  /* DS detail title: DM Sans 500 at 16px — use --font-size-750 */
  font-size: var(--font-size-750);
  font-weight: var(--font-weight-500);
  color: var(--color-neutral-900);
  text-align: center;
  padding-right: var(--min-touch-target); /* balances the 44px back link so the title is centred */
}

/* ── lg and up: the desktop variant decides ── */
@include breakpoint(lg) {
  .mobileNone {
    display: block;
  }

  .mobileDetail {
    box-shadow: none; /* surface + colour come from .desktopBrand / .desktopMinimal below */
  }

  .mobileDetail .brandRow {
    display: flex;
  }

  .mobileMinimal .search,
  .mobileMinimal .actions {
    display: flex;
  }

  .primaryNav {
    display: flex;
    align-items: center;
    flex-shrink: 0;
  }

  .detailRow {
    display: none;
  }

  /* Declared after the base .mobileDetail rule so, at equal specificity, the
     desktop surface wins for detail-below-lg / brand-at-lg routes. */
  .desktopBrand,
  .desktopMinimal {
    background: var(--surface-nav);
    color: var(--color-white);
  }

  .desktopMinimal .search,
  .desktopMinimal .primaryNav,
  .desktopMinimal .actions {
    display: none;
  }

  .desktopNone {
    display: none;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/navigation/top-bar/__tests__/index.test.tsx`
Expected: PASS (7 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/components/navigation/top-bar && pnpm exec stylelint 'src/components/navigation/top-bar/*.scss' && pnpm typecheck && test "$(grep -c 'var(--shell-top-inset)' src/components/navigation/top-bar/top-bar.module.scss)" = "0" && echo "top-bar does not read --shell-top-inset" && for c in mobileBrand mobileDetail mobileMinimal mobileNone desktopBrand desktopMinimal desktopNone; do grep -qE "^\s*\.${c}[ ,{]" src/components/navigation/top-bar/top-bar.module.scss || { echo "missing rule for .${c}"; exit 1; }; done && echo "every variant class has a rule"`
Expected: clean, then `top-bar does not read --shell-top-inset` (the header comment names the token; only a `var(--shell-top-inset)` read counts), then `every variant class has a rule` (vitest's CSS-module proxy returns a name for any key, so only this grep — and the real build — catches a map entry with no rule)

- [ ] **Step 6: Commit**

```bash
git add src/components/navigation/top-bar
git commit -m "feat(navigation): add TopBar with brand, detail and minimal variants

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.4: `SiteSearch` (md+ combobox moved from the Navbar) + `DesktopSearchDropdown` surface

**Files:**

- Create: `src/features/shell/components/site-search/index.tsx`
- Create: `src/features/shell/components/site-search/site-search.module.scss`
- Test: `src/features/shell/components/site-search/__tests__/index.test.tsx`
- Modify: `src/features/listings/components/desktop-search-dropdown/desktop-search-dropdown.module.scss:7`

**Interfaces:**

- Consumes: behaviour verbatim from `src/components/navigation/navbar/index.tsx:84–137` (the search handlers) and `:169–241` (the combobox form JSX) — **re-locate these by symbol name before copying**; step 2's commit `3d7ae59` slimmed the Navbar from 567 to 432 lines, so the ranges this plan was written against (`:96–149` and `:278–350`) now land mid-function and inside the account dropdown respectively (200 ms blur timer, Escape/arrows only with suggestions, `addRecentSearch`, `router.push('/search?q=')`); `useAutocomplete(query)` from `@/features/listings/hooks/use-autocomplete` (key `['autocomplete', q]`, service `getAutocompleteSuggestions` in `@/features/listings/services/search`, 200 ms debounce, `enabled: q.length >= 2`); `useRecentSearches()` + `RECENT_SEARCHES_STORAGE_KEY` from `@/features/listings/hooks/use-recent-searches` (step 1, uSES + `nessi:recent-searches` event); `DesktopSearchDropdown` from `@/features/listings/components/desktop-search-dropdown` (props `isOpen, query, suggestions, showSuggestions, activeIndex, listId, recentSearches, onSelectSuggestion, onSelectRecentSearch, onRemoveRecentSearch, onClearRecentSearches, onSelectCategory`); `RecentSearches` / `SearchQuickCategories` children fire `onClick` since step 3; `AutocompleteSuggestion` from `@/features/listings/types/search`; `ListingCategory` from `@/features/listings/types/listing`; `LISTING_CATEGORIES[0] = { value: 'rods', label: 'Rods' }`.
- Produces: `export interface SiteSearchProps { className?: string }` and `export default function SiteSearch(props: SiteSearchProps)` — `<form role="search" aria-label="Site search">`, input `id="site-search"` `role="combobox"`, listbox id `desktop-search-suggestions` — consumed by Task 7.8.

- [ ] **Step 1: Write the failing test**

`src/features/shell/components/site-search/__tests__/index.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RECENT_SEARCHES_STORAGE_KEY } from '@/features/listings/hooks/use-recent-searches';
import SiteSearch from '../index';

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

const getAutocompleteSuggestions = vi.hoisted(() => vi.fn());
vi.mock('@/features/listings/services/search', () => ({ getAutocompleteSuggestions }));

function renderSearch() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SiteSearch />
    </QueryClientProvider>,
  );
}

function getInput() {
  return screen.getByRole('combobox', { name: 'Search fishing gear' });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  getAutocompleteSuggestions.mockResolvedValue([]);
});

describe('SiteSearch', () => {
  it('renders a labelled combobox inside a search landmark', () => {
    renderSearch();
    expect(screen.getByRole('search', { name: 'Site search' })).toBeInTheDocument();
    const input = getInput();
    expect(input).toHaveAttribute('id', 'site-search');
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-controls');
  });

  it('opens on focus and submits the typed term to /search?q=, recording it as recent', () => {
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    fireEvent.change(input, { target: { value: 'braid line' } });
    fireEvent.submit(screen.getByRole('search', { name: 'Site search' }));
    expect(nav.push).toHaveBeenCalledWith('/search?q=braid%20line');
    expect(JSON.parse(localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY) ?? '[]')).toEqual([
      'braid line',
    ]);
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('ignores submits shorter than two characters', () => {
    renderSearch();
    fireEvent.change(getInput(), { target: { value: 'a' } });
    fireEvent.submit(screen.getByRole('search', { name: 'Site search' }));
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('keeps the dropdown open on Escape without suggestions and closes it with suggestions', async () => {
    getAutocompleteSuggestions.mockResolvedValue([{ term: 'rod holder', type: 'suggestion' }]);
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveAttribute('aria-expanded', 'true');

    fireEvent.change(input, { target: { value: 'ro' } });
    await screen.findByRole('option', { name: 'rod holder' });
    expect(input).toHaveAttribute('aria-controls', 'desktop-search-suggestions');

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('ArrowDown highlights the first suggestion and Enter submits it', async () => {
    getAutocompleteSuggestions.mockResolvedValue([{ term: 'rod holder', type: 'suggestion' }]);
    renderSearch();
    const input = getInput();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'ro' } });
    await screen.findByRole('option', { name: 'rod holder' });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant', 'desktop-search-suggestions-option-0');
    fireEvent.submit(screen.getByRole('search', { name: 'Site search' }));
    expect(nav.push).toHaveBeenCalledWith('/search?q=rod%20holder');
  });

  it('clicking a quick category pushes /search?category=', () => {
    renderSearch();
    fireEvent.focus(getInput());
    fireEvent.click(screen.getByRole('button', { name: 'Rods' }));
    expect(nav.push).toHaveBeenCalledWith('/search?category=rods');
  });

  it('clicking a recent search navigates to it', () => {
    localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(['fly reel']));
    renderSearch();
    fireEvent.focus(getInput());
    fireEvent.click(screen.getByRole('button', { name: 'fly reel' }));
    expect(nav.push).toHaveBeenCalledWith('/search?q=fly%20reel');
  });

  it('clear button empties the field', () => {
    renderSearch();
    const input = getInput();
    fireEvent.change(input, { target: { value: 'lures' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(input).toHaveValue('');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/site-search/__tests__/index.test.tsx`
Expected: FAIL with `Error: Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/components/site-search/index.tsx`:

```tsx
'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { HiSearch, HiOutlineX } from 'react-icons/hi';
import DesktopSearchDropdown from '@/features/listings/components/desktop-search-dropdown';
import { useAutocomplete } from '@/features/listings/hooks/use-autocomplete';
import { useRecentSearches } from '@/features/listings/hooks/use-recent-searches';
import type { AutocompleteSuggestion } from '@/features/listings/types/search';
import type { ListingCategory } from '@/features/listings/types/listing';
import styles from './site-search.module.scss';

export interface SiteSearchProps {
  className?: string;
}

const INPUT_ID = 'site-search';
const LIST_ID = 'desktop-search-suggestions';
/** Lets a mousedown inside the dropdown land before the field's blur closes it. */
const BLUR_CLOSE_MS = 200;

/**
 * md+ inline search combobox on the green bar. Behaviour is the former Navbar
 * form (navbar/index.tsx L96–149, L278–350) moved verbatim; only the styling is new.
 */
export default function SiteSearch({ className }: SiteSearchProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [open, setOpen] = useState(false);

  const { recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches } =
    useRecentSearches();
  const { data: suggestions = [] } = useAutocomplete(query);
  const hasSuggestions = suggestions.length > 0 && query.length >= 2;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;

    const term =
      activeIndex >= 0 && suggestions[activeIndex] ? suggestions[activeIndex].term : query.trim();

    addRecentSearch(term);
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!hasSuggestions) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev >= suggestions.length - 1 ? 0 : prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleSelectSuggestion = (suggestion: AutocompleteSuggestion) => {
    addRecentSearch(suggestion.term);
    router.push(`/search?q=${encodeURIComponent(suggestion.term)}`);
    setQuery(suggestion.term);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleSelectCategory = (category: ListingCategory) => {
    router.push(`/search?category=${category}`);
    setOpen(false);
    inputRef.current?.blur();
  };

  const handleSelectRecent = (term: string) => {
    router.push(`/search?q=${encodeURIComponent(term)}`);
    setQuery(term);
    setOpen(false);
    inputRef.current?.blur();
  };

  const clearInput = () => {
    setQuery('');
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  return (
    <form
      className={`${styles.form} ${className ?? ''}`}
      role="search"
      aria-label="Site search"
      onSubmit={handleSubmit}
    >
      <label htmlFor={INPUT_ID} className="sr-only">
        Search fishing gear
      </label>
      <div className={styles.field}>
        <span className={styles.icon}>
          <HiSearch aria-hidden="true" />
        </span>
        <input
          ref={inputRef}
          id={INPUT_ID}
          type="search"
          role="combobox"
          className={styles.input}
          placeholder="Search gear, brands, species…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            window.setTimeout(() => setOpen(false), BLUR_CLOSE_MS);
          }}
          onKeyDown={handleKeyDown}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open && hasSuggestions ? LIST_ID : undefined}
          aria-activedescendant={activeIndex >= 0 ? `${LIST_ID}-option-${activeIndex}` : undefined}
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            className={styles.clear}
            onClick={clearInput}
            aria-label="Clear search"
          >
            <HiOutlineX aria-hidden="true" />
          </button>
        )}
        <button className={styles.submit} type="submit" aria-label="Submit search">
          <HiSearch aria-hidden="true" />
        </button>
      </div>
      <DesktopSearchDropdown
        isOpen={open}
        query={query}
        suggestions={suggestions}
        showSuggestions={hasSuggestions}
        activeIndex={activeIndex}
        listId={LIST_ID}
        recentSearches={recentSearches}
        onSelectSuggestion={handleSelectSuggestion}
        onSelectRecentSearch={handleSelectRecent}
        onRemoveRecentSearch={removeRecentSearch}
        onClearRecentSearches={clearRecentSearches}
        onSelectCategory={handleSelectCategory}
      />
    </form>
  );
}
```

`src/features/shell/components/site-search/site-search.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

/* Inline combobox on the green bar (md+). The caller decides when it is shown. */
.form {
  position: relative;
  flex: 1;
  min-width: 0;
  max-width: var(--width-search-dropdown);
}

.field {
  display: flex;
  align-items: center;
  height: var(--height-btn-sm); /* 36px inside the 56px bar */
  padding: 0 var(--spacing-100) 0 var(--spacing-300);
  border-radius: var(--radius-800);
  background: color-mix(in srgb, var(--color-white) 13%, transparent);
  transition: background-color var(--duration-200) var(--easing-out);

  &:focus-within {
    background: color-mix(in srgb, var(--color-white) 20%, transparent);
    box-shadow: 0 0 0 2px var(--surface-page);
  }
}

.icon {
  display: flex;
  align-items: center;
  color: color-mix(in srgb, var(--color-white) 60%, transparent); /* 3.64:1 non-text glyph */

  > svg {
    width: var(--spacing-500);
    height: var(--spacing-500);
  }
}

.input {
  flex: 1;
  min-width: 0;
  padding: 0 var(--spacing-200);
  border: none;
  outline: none;
  background: transparent;
  color: color-mix(in srgb, var(--color-white) 80%, transparent); /* 5.1:1 over the 13% pill */
  font-size: var(--font-size-600);
  line-height: var(--line-height-100);
  appearance: none;

  &::placeholder {
    color: color-mix(in srgb, var(--color-white) 80%, transparent);
  }

  &::-webkit-search-cancel-button {
    display: none;
  }
}

.clear,
.submit {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--height-btn-sm);
  height: var(--height-btn-sm);
  padding: 0;
  border: none;
  border-radius: var(--radius-circle);
  background: none;
  color: color-mix(in srgb, var(--color-white) 80%, transparent);
  cursor: pointer;

  > svg {
    width: var(--spacing-500);
    height: var(--spacing-500);
  }

  &:hover {
    color: var(--color-white);
  }

  &:focus-visible {
    outline: 2px solid var(--surface-page);
    outline-offset: calc(var(--focus-ring-offset) * -1);
  }
}
```

Then edit `src/features/listings/components/desktop-search-dropdown/desktop-search-dropdown.module.scss`, line 7 — before:

```scss
background-color: var(--color-white);
```

after:

```scss
background-color: var(--surface-overlay);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/site-search/__tests__/index.test.tsx`
Expected: PASS (8 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/shell/components/site-search && pnpm exec stylelint 'src/features/shell/components/site-search/*.scss' 'src/features/listings/components/desktop-search-dropdown/*.scss' && pnpm typecheck && test -z "$(grep -n 'color-white' src/features/listings/components/desktop-search-dropdown/desktop-search-dropdown.module.scss)" && echo "dropdown has no raw white"`
Expected: clean, then `dropdown has no raw white`

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/site-search src/features/listings/components/desktop-search-dropdown/desktop-search-dropdown.module.scss
git commit -m "feat(shell): add SiteSearch combobox for the green TopBar

Moves the Navbar's desktop search behaviour verbatim and restyles it; the
suggestions dropdown drops raw white for --surface-overlay.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.5: `AccountMenu` (lg non-modal popover)

**Files:**

- Create: `src/features/shell/components/account-menu/index.tsx`
- Create: `src/features/shell/components/account-menu/account-menu.module.scss`
- Test: `src/features/shell/components/account-menu/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useShellStore` default export from `@/features/shell/stores/shell-store` (step 2: `accountMenuOpen`, `openAccountMenu()`, `closeAccountMenu()`, `toggleAccountMenu()`, `signingOut`, `reset()`; `createSelectors` → `useShellStore.use.accountMenuOpen()`); `ACCOUNT_MENU_ID = 'shell-account-menu'`, `ACCOUNT_TRIGGER_ID = 'shell-account-trigger'` from `@/features/shell/constants` (step 2); `useLogout(redirectTo = '/')` from `@/features/shell/hooks/use-logout` (step 2: `setSigningOut(true)` → `useContextStore.getState().reset()` → `await logout()` from `@/features/auth/services/auth` → `window.location.href`); `useShellBadges()` from `@/features/shell/hooks/use-shell-badges` (step 4: `{ inboxDot, inboxCount, accountDot, accountCount }`, `accountDot` from `useUnreadNotificationCount` → service `getUnreadCount` in `@/features/notifications/services/notifications`; inbox from `useUnreadCount` → `getUnreadCount` in `@/features/messaging/services/messaging`); `useShellIdentity()` (Task 7.1); `ContextSwitcher` from `@/features/shell/components/context-switcher` (step 6: props `{ className?: string; onSwitched?: () => void }`, renders `<ul role="listbox" aria-label="Act as">`, uses `useShopsByMember` + `useContextSwitch` → `useToast`); `useMember`, `useShopsByMember(memberId, enabled)`, `useShopPermissions(shopId)` → `{ permissions, isPending }` (step 1), `hasAccess(permissions, feature)` from `@/features/shops/utils/check-permission`, `ShopPermissionFeature` from `@/features/shops/types/permissions`; `Avatar` (`decorative`, `isShop`, `colorSeed`, `imageUrl`, `size`), `Button` (`onClick`, `fullWidth`) from `@/components/controls/...`.
- Produces: `export default function AccountMenu(): JSX.Element | null` — `null` while `accountMenuOpen` is false; otherwise `<div role="dialog" aria-label="Account" id={ACCOUNT_MENU_ID}>` (no `aria-modal`, no Tab trap) — consumed by Task 7.6.

- [ ] **Step 1: Write the failing test**

`src/features/shell/components/account-menu/__tests__/index.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import AccountMenu from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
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

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

const shopService = vi.hoisted(() => ({
  getShop: vi.fn(),
  getShopsByMember: vi.fn(),
  getMyShopRole: vi.fn(),
}));
vi.mock('@/features/shops/services/shop', () => shopService);

const notificationUnread = vi.hoisted(() => vi.fn());
vi.mock('@/features/notifications/services/notifications', () => ({
  getUnreadCount: notificationUnread,
}));

const messagingUnread = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/services/messaging', () => ({ getUnreadCount: messagingUnread }));

// Never resolves, so useLogout never reaches its hard `window.location.href` redirect.
const logout = vi.hoisted(() => vi.fn(() => new Promise<void>(() => {})));
vi.mock('@/features/auth/services/auth', () => ({ logout }));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const MEMBER = {
  id: 'user-1',
  first_name: 'Alex',
  last_name: 'Holloway',
  avatar_url: null,
  is_seller: false,
};
const SHOP = { id: 'shop-1', shop_name: 'Reel Deals', avatar_url: null, slug: 'reel-deals' };

function tree(queryClient: QueryClient) {
  return (
    <QueryClientProvider client={queryClient}>
      <button type="button" id={ACCOUNT_TRIGGER_ID}>
        Trigger
      </button>
      <button type="button">Outside</button>
      <AccountMenu />
    </QueryClientProvider>
  );
}

function renderMenu() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(tree(queryClient));
  return { ...view, rerenderMenu: () => view.rerender(tree(queryClient)) };
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  getMember.mockResolvedValue(MEMBER);
  shopService.getShopsByMember.mockResolvedValue([]);
  shopService.getShop.mockResolvedValue(SHOP);
  shopService.getMyShopRole.mockResolvedValue(null);
  notificationUnread.mockResolvedValue({ count: 0 });
  messagingUnread.mockResolvedValue({ count: 0 });
  logout.mockImplementation(() => new Promise<void>(() => {}));
});

describe('AccountMenu', () => {
  it('renders nothing while the store says closed', () => {
    renderMenu();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders a non-modal dialog named Account with the member links in order', async () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();

    const dialog = screen.getByRole('dialog', { name: 'Account' });
    expect(dialog).toHaveAttribute('id', ACCOUNT_MENU_ID);
    expect(dialog).not.toHaveAttribute('aria-modal');

    await screen.findByText('Alex Holloway');
    // "Create a shop" appears only once the shops query has settled (loading counts as
    // "has shops"), so wait for it before snapshotting the full link order.
    await screen.findByRole('link', { name: 'Create a shop' });
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links).toEqual([
      '/dashboard',
      '/dashboard/notifications',
      '/dashboard/messages',
      '/dashboard/orders',
      '/dashboard/watchlist',
      '/dashboard/following',
      '/dashboard/shop/create',
      '/dashboard/account',
    ]);
    expect(screen.getByRole('link', { name: 'Account hub' })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it('adds Listings, Sales and Payouts for a member seller', async () => {
    getMember.mockResolvedValue({ ...MEMBER, is_seller: true });
    useShellStore.getState().openAccountMenu();
    renderMenu();

    expect(await screen.findByRole('link', { name: 'Listings' })).toHaveAttribute(
      'href',
      '/dashboard/listings',
    );
    expect(screen.getByRole('link', { name: 'Sales' })).toHaveAttribute('href', '/dashboard/sales');
    expect(screen.getByRole('link', { name: 'Payouts' })).toHaveAttribute(
      'href',
      '/dashboard/payouts',
    );
  });

  it('gates shop items by permission in shop context and shows the identity line', async () => {
    shopService.getShopsByMember.mockResolvedValue([SHOP]);
    shopService.getMyShopRole.mockResolvedValue({
      shop_roles: {
        slug: 'manager',
        permissions: {
          listings: 'full',
          pricing: 'none',
          orders: 'none',
          messaging: 'none',
          shop_settings: 'full',
          members: 'none',
        },
      },
    });
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });
    useShellStore.getState().openAccountMenu();
    renderMenu();

    expect(await screen.findByRole('link', { name: 'Shop settings' })).toHaveAttribute(
      'href',
      '/dashboard/shop/settings',
    );
    expect(screen.getByRole('link', { name: 'Listings' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Roles & permissions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Payouts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create a shop' })).not.toBeInTheDocument();
    expect(
      await screen.findByText('Acting as Reel Deals · Logged in as Alex Holloway'),
    ).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Act as' })).toBeInTheDocument();
    expect(messagingUnread).not.toHaveBeenCalled();
  });

  it('shows a New pill on Notifications when there are unread notifications', async () => {
    notificationUnread.mockResolvedValue({ count: 3 });
    useShellStore.getState().openAccountMenu();
    renderMenu();
    expect(await screen.findByRole('link', { name: 'Notifications New' })).toBeInTheDocument();
  });

  it('closes on Escape and restores focus to the trigger', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
    expect(document.activeElement).toBe(document.getElementById(ACCOUNT_TRIGGER_ID));
  });

  it('closes when focus leaves the dialog but not when it moves inside it', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    const dialog = screen.getByRole('dialog', { name: 'Account' });

    fireEvent.focusOut(dialog, { relatedTarget: screen.getByRole('link', { name: 'Orders' }) });
    expect(useShellStore.getState().accountMenuOpen).toBe(true);

    fireEvent.focusOut(dialog, { relatedTarget: screen.getByRole('button', { name: 'Outside' }) });
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
  });

  it('does not trap Tab', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    const dialog = screen.getByRole('dialog', { name: 'Account' });
    expect(fireEvent.keyDown(dialog, { key: 'Tab' })).toBe(true);
  });

  it('closes on a click outside, but a mousedown on the trigger leaves toggling to the trigger', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    fireEvent.mouseDown(document.getElementById(ACCOUNT_TRIGGER_ID)!);
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside' }));
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
  });

  it('Log out flags signingOut, resets the context and calls the auth service', async () => {
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });
    useShellStore.getState().openAccountMenu();
    renderMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(useShellStore.getState().signingOut).toBe(true);
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
  });

  it('closes itself when the session ends', () => {
    useShellStore.getState().openAccountMenu();
    const { rerenderMenu } = renderMenu();
    authState.user = null;
    rerenderMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/account-menu/__tests__/index.test.tsx`
Expected: FAIL with `Error: Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/components/account-menu/index.tsx`:

```tsx
'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import Avatar from '@/components/controls/avatar';
import Button from '@/components/controls/button';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import ContextSwitcher from '@/features/shell/components/context-switcher';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import { useLogout } from '@/features/shell/hooks/use-logout';
import { useShellBadges } from '@/features/shell/hooks/use-shell-badges';
import { useShellIdentity } from '@/features/shell/hooks/use-shell-identity';
import useShellStore from '@/features/shell/stores/shell-store';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { useShopsByMember } from '@/features/shops/hooks/use-shops';
import type { ShopPermissionFeature } from '@/features/shops/types/permissions';
import { hasAccess } from '@/features/shops/utils/check-permission';
import styles from './account-menu.module.scss';

interface MenuLink {
  href: string;
  label: string;
  pill?: string;
}

/**
 * lg+ account popover. Non-modal: no scrim, no Tab trap; closes on Escape
 * (focus back to the trigger), on focusout to outside, on click-outside and
 * when the session ends. Rendered by AccountTrigger inside the sticky header.
 */
export default function AccountMenu() {
  const accountMenuOpen = useShellStore.use.accountMenuOpen();
  return accountMenuOpen ? <AccountMenuPanel /> : null;
}

function focusTrigger() {
  document.getElementById(ACCOUNT_TRIGGER_ID)?.focus();
}

function isInsideTrigger(node: Node | null) {
  return !!node && !!document.getElementById(ACCOUNT_TRIGGER_ID)?.contains(node);
}

function AccountMenuPanel() {
  const closeAccountMenu = useShellStore.use.closeAccountMenu();
  const { user, isAuthenticated } = useAuth();
  const { displayName, avatarUrl, isShop, colorSeed, memberName, shopName } = useShellIdentity();
  const { accountDot } = useShellBadges();
  const logout = useLogout();
  const activeContext = useContextStore.use.activeContext();
  const rootRef = useRef<HTMLDivElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);

  const isShopCtx = activeContext.type === 'shop';
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';

  const { data: member } = useMember(user?.id ?? '', !!user);
  const { data: shops, isLoading: shopsLoading } = useShopsByMember(user?.id ?? '', !!user);
  const { permissions, isPending: permissionsPending } = useShopPermissions(shopId);

  const isSeller = member?.is_seller === true;
  // Loading counts as "has shops" so the Create-a-shop link never flashes (SideNav rule).
  const hasShops = shopsLoading || (shops?.length ?? 0) > 0;
  const can = (feature: ShopPermissionFeature) =>
    isShopCtx && !permissionsPending && hasAccess(permissions, feature);

  // The panel mounts when the store opens it, so mount === open.
  useEffect(() => {
    firstLinkRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAccountMenu();
        focusTrigger();
      }
    };
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      // The trigger's own click toggles the menu; closing here too would reopen it.
      if (isInsideTrigger(target)) return;
      closeAccountMenu();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [closeAccountMenu]);

  useEffect(() => {
    if (!isAuthenticated) closeAccountMenu();
  }, [isAuthenticated, closeAccountMenu]);

  const handleBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && rootRef.current?.contains(next)) return;
    if (isInsideTrigger(next)) return;
    closeAccountMenu();
  };

  const links: MenuLink[] = [
    { href: '/dashboard', label: 'Account hub' },
    {
      href: '/dashboard/notifications',
      label: 'Notifications',
      pill: accountDot ? 'New' : undefined,
    },
    { href: '/dashboard/messages', label: 'Messages' },
    { href: '/dashboard/orders', label: 'Orders' },
    { href: '/dashboard/watchlist', label: 'Saved' },
    { href: '/dashboard/following', label: 'Following' },
  ];
  if ((!isShopCtx && isSeller) || can('listings')) {
    links.push({ href: '/dashboard/listings', label: 'Listings' });
    links.push({ href: '/dashboard/sales', label: 'Sales' });
  }
  if (!isShopCtx && isSeller) links.push({ href: '/dashboard/payouts', label: 'Payouts' });
  if (can('shop_settings'))
    links.push({ href: '/dashboard/shop/settings', label: 'Shop settings' });
  if (can('members')) links.push({ href: '/dashboard/shop/roles', label: 'Roles & permissions' });
  if (!hasShops) links.push({ href: '/dashboard/shop/create', label: 'Create a shop' });
  links.push({ href: '/dashboard/account', label: 'Account settings' });

  return (
    <div
      ref={rootRef}
      id={ACCOUNT_MENU_ID}
      role="dialog"
      aria-label="Account"
      className={styles.menu}
      onBlur={handleBlur}
    >
      <div className={styles.identity}>
        <Avatar
          size="md"
          name={displayName || 'Account'}
          imageUrl={avatarUrl ?? undefined}
          isShop={isShop}
          colorSeed={colorSeed}
          decorative
        />
        <div className={styles.identityText}>
          <p className={styles.name}>{displayName}</p>
          {isShop && shopName && memberName ? (
            <p className={styles.meta}>
              Acting as {shopName} · Logged in as {memberName}
            </p>
          ) : null}
        </div>
      </div>

      {(shops?.length ?? 0) > 0 ? (
        <div className={styles.section}>
          <ContextSwitcher onSwitched={closeAccountMenu} />
        </div>
      ) : null}

      <ul className={styles.list}>
        {links.map((link, index) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className={styles.item}
              onClick={closeAccountMenu}
              ref={index === 0 ? firstLinkRef : undefined}
            >
              <span>{link.label}</span>
              {link.pill ? <span className={styles.pill}>{link.pill}</span> : null}
            </Link>
          </li>
        ))}
      </ul>

      <div className={styles.footer}>
        <Button onClick={logout} fullWidth>
          Log out
        </Button>
      </div>
    </div>
  );
}
```

`src/features/shell/components/account-menu/account-menu.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

/* Non-modal popover anchored under the AccountTrigger inside the sticky header.
   Sheet tier (--z-800) within the header's own stacking context. lg-only. */
.menu {
  position: absolute;
  top: calc(100% + var(--spacing-200));
  right: 0;
  z-index: var(--z-800);
  display: none;
  width: var(--width-menu);
  max-height: calc(100dvh - var(--shell-top-inset) - var(--spacing-600));
  overflow-y: auto;
  padding: var(--spacing-300);
  border: 1px solid var(--color-surface-500);
  border-radius: var(--radius-600);
  background: var(--surface-overlay);
  color: var(--color-neutral-900);
  box-shadow: var(--shadow-400);

  @include breakpoint(lg) {
    display: block;
  }
}

.identity {
  display: flex;
  align-items: center;
  gap: var(--spacing-300);
  padding: var(--spacing-200) var(--spacing-300) var(--spacing-300);
  border-bottom: 1px solid var(--color-surface-400);
  margin-bottom: var(--spacing-200);
}

.identityText {
  min-width: 0;
}

.name {
  margin: 0;
  font-size: var(--font-size-700);
  font-weight: var(--font-weight-600);
  color: var(--color-neutral-900);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta {
  margin: var(--spacing-50) 0 0;
  font-size: var(--font-size-500);
  color: var(--color-neutral-700);
}

.section {
  padding-bottom: var(--spacing-200);
  border-bottom: 1px solid var(--color-surface-400);
  margin-bottom: var(--spacing-200);
}

.list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  display: flex;
  align-items: center;
  gap: var(--spacing-300);
  min-height: var(--min-touch-target);
  padding: var(--spacing-200) var(--spacing-300);
  border-radius: var(--radius-300);
  color: var(--color-neutral-900);
  font-size: var(--font-size-600);
  font-weight: var(--font-weight-500);
  text-decoration: none;

  &:hover {
    background: var(--surface-sunken);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: calc(var(--focus-ring-offset) * -1);
  }
}

.pill {
  margin-left: auto;
  padding: var(--spacing-50) var(--spacing-200);
  border-radius: var(--radius-800);
  background: var(--color-accent-500);
  color: var(--color-neutral-900);
  font-size: var(--font-size-100);
  font-weight: var(--font-weight-600);
  letter-spacing: var(--letter-spacing-400);
  text-transform: uppercase;
}

.footer {
  padding-top: var(--spacing-300);
  border-top: 1px solid var(--color-surface-400);
  margin-top: var(--spacing-200);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/account-menu/__tests__/index.test.tsx`
Expected: PASS (11 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/shell/components/account-menu && pnpm exec stylelint 'src/features/shell/components/account-menu/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/account-menu
git commit -m "feat(shell): add AccountMenu non-modal popover

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.6: `AccountTrigger` (hub link below lg, popover trigger at lg, guest sign-in)

**Files:**

- Create: `src/features/shell/components/account-trigger/index.tsx`
- Create: `src/features/shell/components/account-trigger/account-trigger.module.scss`
- Test: `src/features/shell/components/account-trigger/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useShellIdentity()` (Task 7.1); `AccountMenu` (Task 7.5); `useShellBadges().accountDot` (step 4); `useShellStore.use.accountMenuOpen()` / `.toggleAccountMenu()` (step 2); `useAuthModalStore.getState().openLogin(opts?: { returnFocusTo?: HTMLElement | null; continueWith?: Continuation | null })` from `@/features/shell/stores/auth-modal-store` (step 2; sets `modal: 'login'`, `returnFocusTo`); `ACCOUNT_TRIGGER_ID`, `ACCOUNT_MENU_ID` (step 2); `Avatar` step-1 props `hasDot`, `decorative` (decorative → root `aria-hidden="true"`, no `role="img"`, `<Image alt="">`); `useAuth()`.
- Produces: `export default function AccountTrigger(): JSX.Element` — consumed by Task 7.8 (TopBar `actions`).

- [ ] **Step 1: Write the failing test**

`src/features/shell/components/account-trigger/__tests__/index.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import AccountTrigger from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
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

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

const shopService = vi.hoisted(() => ({
  getShop: vi.fn(),
  getShopsByMember: vi.fn(),
  getMyShopRole: vi.fn(),
}));
vi.mock('@/features/shops/services/shop', () => shopService);

const notificationUnread = vi.hoisted(() => vi.fn());
vi.mock('@/features/notifications/services/notifications', () => ({
  getUnreadCount: notificationUnread,
}));

const messagingUnread = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/services/messaging', () => ({ getUnreadCount: messagingUnread }));

const logout = vi.hoisted(() => vi.fn(() => new Promise<void>(() => {})));
vi.mock('@/features/auth/services/auth', () => ({ logout }));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const MEMBER = {
  id: 'user-1',
  first_name: 'Alex',
  last_name: 'Holloway',
  avatar_url: 'https://cdn.test/alex.webp',
  is_seller: false,
};

function renderTrigger() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AccountTrigger />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  getMember.mockResolvedValue(MEMBER);
  shopService.getShopsByMember.mockResolvedValue([]);
  shopService.getShop.mockResolvedValue(null);
  shopService.getMyShopRole.mockResolvedValue(null);
  notificationUnread.mockResolvedValue({ count: 0 });
  messagingUnread.mockResolvedValue({ count: 0 });
});

describe('AccountTrigger', () => {
  it('renders a fixed aria-hidden placeholder while auth is loading', () => {
    authState.isLoading = true;
    const { container } = renderTrigger();
    expect(container.querySelector('span[aria-hidden="true"]')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('guest: renders a Sign in button that opens the login modal with returnFocusTo', () => {
    renderTrigger();
    const button = screen.getByRole('button', { name: 'Sign in' });
    fireEvent.click(button);
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(useAuthModalStore.getState().returnFocusTo).toBe(button);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('member: renders the hub link and the popover trigger around a decorative avatar', async () => {
    authState.user = { id: 'user-1' };
    renderTrigger();

    const link = await screen.findByRole('link', { name: 'Account' });
    expect(link).toHaveAttribute('href', '/dashboard');
    expect(link.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(within(link).queryByRole('img')).not.toBeInTheDocument();

    const trigger = screen.getByRole('button', { name: 'Account' });
    expect(trigger).toHaveAttribute('id', ACCOUNT_TRIGGER_ID);
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAttribute('aria-controls', ACCOUNT_MENU_ID);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('member: clicking the trigger toggles the popover and aria-expanded', async () => {
    authState.user = { id: 'user-1' };
    renderTrigger();
    const trigger = await screen.findByRole('button', { name: 'Account' });

    fireEvent.click(trigger);
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: 'Account' })).toBeInTheDocument();

    fireEvent.click(trigger);
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('member with unread notifications: names both controls "Account, new notifications"', async () => {
    authState.user = { id: 'user-1' };
    notificationUnread.mockResolvedValue({ count: 2 });
    renderTrigger();
    expect(
      await screen.findByRole('link', { name: 'Account, new notifications' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Account, new notifications' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/account-trigger/__tests__/index.test.tsx`
Expected: FAIL with `Error: Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/components/account-trigger/index.tsx`:

```tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { HiOutlineUser } from 'react-icons/hi';
import Avatar from '@/components/controls/avatar';
import { useAuth } from '@/features/auth/context';
import AccountMenu from '@/features/shell/components/account-menu';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import { useShellBadges } from '@/features/shell/hooks/use-shell-badges';
import { useShellIdentity } from '@/features/shell/hooks/use-shell-identity';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import styles from './account-trigger.module.scss';

/**
 * Top-right account control of the brand TopBar.
 * - not ready: fixed 40px placeholder (no guest → member flash, no layout shift)
 * - guest: ghost circle button that opens the login modal directly
 * - member: `<Link href="/dashboard">` below lg and a popover trigger at lg,
 *   both wrapping a decorative Avatar; the control carries the accessible name.
 */
export default function AccountTrigger() {
  const { isAuthenticated } = useAuth();
  const { isReady, displayName, avatarUrl, isShop, colorSeed } = useShellIdentity();
  const { accountDot } = useShellBadges();
  const accountMenuOpen = useShellStore.use.accountMenuOpen();
  const toggleAccountMenu = useShellStore.use.toggleAccountMenu();

  if (!isReady) {
    return <span aria-hidden="true" className={styles.placeholder} />;
  }

  if (!isAuthenticated) {
    return (
      <button
        type="button"
        className={styles.guest}
        aria-label="Sign in"
        onClick={(event) =>
          useAuthModalStore.getState().openLogin({ returnFocusTo: event.currentTarget })
        }
      >
        <span className={styles.ghost}>
          <HiOutlineUser aria-hidden="true" />
        </span>
      </button>
    );
  }

  const label = accountDot ? 'Account, new notifications' : 'Account';
  const avatar = (
    <span className={`${styles.avatarWrap} ${isShop ? '' : styles.ring}`}>
      <Avatar
        size="md"
        name={displayName || 'Account'}
        imageUrl={avatarUrl ?? undefined}
        isShop={isShop}
        colorSeed={colorSeed}
        hasDot={accountDot}
        decorative
      />
    </span>
  );

  return (
    <div className={styles.root}>
      <Link href="/dashboard" className={styles.belowLg} aria-label={label}>
        {avatar}
      </Link>
      <button
        id={ACCOUNT_TRIGGER_ID}
        type="button"
        className={styles.lgUp}
        aria-haspopup="dialog"
        aria-expanded={accountMenuOpen}
        aria-controls={ACCOUNT_MENU_ID}
        aria-label={label}
        onClick={toggleAccountMenu}
      >
        {avatar}
      </button>
      <AccountMenu />
    </div>
  );
}
```

`src/features/shell/components/account-trigger/account-trigger.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

.root {
  position: relative; /* anchors the AccountMenu popover */
  display: flex;
  align-items: center;
}

/* Same footprint as the 40px avatar so nothing shifts when identity resolves. */
.placeholder {
  display: inline-block;
  width: var(--spacing-800);
  height: var(--spacing-800);
  border-radius: var(--radius-circle);
}

.guest {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--min-touch-target);
  height: var(--min-touch-target);
  padding: 0;
  border: none;
  border-radius: var(--radius-circle);
  background: none;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--surface-page);
    outline-offset: var(--focus-ring-offset);
  }
}

.ghost {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--spacing-800);
  height: var(--spacing-800);
  border-radius: var(--radius-circle);
  background: var(--color-surface-500);
  color: var(--color-primary-700);

  > svg {
    width: var(--spacing-500);
    height: var(--spacing-500);
  }
}

.belowLg,
.lgUp {
  align-items: center;
  justify-content: center;
  min-width: var(--min-touch-target);
  min-height: var(--min-touch-target);
  padding: 0;
  border: none;
  border-radius: var(--radius-circle);
  background: none;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--surface-page);
    outline-offset: var(--focus-ring-offset);
  }
}

.belowLg {
  display: inline-flex;

  @include breakpoint(lg) {
    display: none;
  }
}

.lgUp {
  display: none;

  @include breakpoint(lg) {
    display: inline-flex;
  }
}

.avatarWrap {
  display: inline-flex;
  border-radius: var(--radius-circle);
}

/* Members get a parchment ring on the green bar (the green gradient is ~1:1
   against --surface-nav); shops keep Avatar's own accent outline. */
.ring {
  box-shadow: 0 0 0 2px var(--surface-page);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/account-trigger/__tests__/index.test.tsx`
Expected: PASS (5 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/shell/components/account-trigger && pnpm exec stylelint 'src/features/shell/components/account-trigger/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/account-trigger
git commit -m "feat(shell): add AccountTrigger with hub link, popover trigger and guest sign-in

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.7: `OnboardingBanner` — sessionStorage dismissal via `useSyncExternalStore` + warning tokens

**Files:**

- Modify: `src/components/navigation/onboarding-banner/index.tsx:1-44` (whole file)
- Modify: `src/components/navigation/onboarding-banner/onboarding-banner.module.scss:1-63` (whole file)
- Test: `src/components/navigation/onboarding-banner/__tests__/index.test.tsx` (new — the component has no test today)

**Interfaces:**

- Consumes: `useAuth()`, `useMember(userId, enabled)` (service `getMember`), `usePathname()`; the storage key `sessionStorage['nessi-onboarding-dismissed']` that `NotificationBar` (`notification-bar/index.tsx:12`) used until now — this component takes it over before the bar is deleted in Task 7.10.
- Produces: unchanged default export `OnboardingBanner()` (`role="status" aria-live="polite"`, dismiss button `aria-label="Dismiss profile completion reminder"`), now persisting dismissal for the session — mounted by `AppShell` (unchanged wiring).

- [ ] **Step 1: Write the failing test**

`src/components/navigation/onboarding-banner/__tests__/index.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OnboardingBanner from '../index';

const DISMISS_KEY = 'nessi-onboarding-dismissed';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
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

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

function renderBanner() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <OnboardingBanner />
    </QueryClientProvider>,
  );
}

async function flushQueries() {
  await waitFor(() => expect(getMember).toHaveBeenCalled());
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  sessionStorage.clear();
  nav.pathname = '/';
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  getMember.mockResolvedValue({ id: 'user-1', onboarding_completed_at: null });
});

describe('OnboardingBanner', () => {
  it('shows a polite status strip for a member whose onboarding is incomplete', async () => {
    renderBanner();
    const status = await screen.findByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Your profile is incomplete');
    expect(screen.getByRole('link', { name: /complete your profile/i })).toHaveAttribute(
      'href',
      '/onboarding',
    );
  });

  it('renders nothing once onboarding is complete', async () => {
    getMember.mockResolvedValue({ id: 'user-1', onboarding_completed_at: '2026-01-01T00:00:00Z' });
    renderBanner();
    await flushQueries();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('renders nothing for guests and never asks for the member row', () => {
    authState.user = null;
    renderBanner();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(getMember).not.toHaveBeenCalled();
  });

  it('renders nothing on /onboarding itself', async () => {
    nav.pathname = '/onboarding';
    renderBanner();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('dismissal is persisted to sessionStorage and survives a remount', async () => {
    renderBanner();
    const close = await screen.findByRole('button', {
      name: 'Dismiss profile completion reminder',
    });
    fireEvent.click(close);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(DISMISS_KEY)).toBe('true');

    cleanup();
    renderBanner();
    await flushQueries();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('starts hidden when the session already dismissed it', async () => {
    sessionStorage.setItem(DISMISS_KEY, 'true');
    renderBanner();
    await flushQueries();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/navigation/onboarding-banner/__tests__/index.test.tsx`
Expected: FAIL — `dismissal is persisted to sessionStorage and survives a remount` fails with `expected null to be 'true'` (the current component keeps dismissal in `useState` only) and `starts hidden when the session already dismissed it` fails with `expected <div role="status"> not to be in the document`.

- [ ] **Step 3: Write minimal implementation**

Replace `src/components/navigation/onboarding-banner/index.tsx` with:

```tsx
'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HiX, HiArrowRight } from 'react-icons/hi';
import { useAuth } from '@/features/auth/context';
import { useMember } from '@/features/members/hooks/use-member';
import styles from './onboarding-banner.module.scss';

/** Session-scoped dismissal. Key inherited from the retired NotificationBar. */
const DISMISS_KEY = 'nessi-onboarding-dismissed';
const DISMISS_EVENT = 'nessi:onboarding-dismissed';

function subscribe(callback: () => void) {
  window.addEventListener(DISMISS_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(DISMISS_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getSnapshot() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === 'true';
  } catch {
    return false;
  }
}

function getServerSnapshot() {
  return false;
}

function dismiss() {
  try {
    sessionStorage.setItem(DISMISS_KEY, 'true');
  } catch {
    // Storage unavailable (private mode quota, disabled storage): nothing to persist.
  }
  window.dispatchEvent(new Event(DISMISS_EVENT));
}

export default function OnboardingBanner() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: member, isLoading: memberLoading } = useMember(user?.id ?? '', !!user);
  const isDismissed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pathname = usePathname();

  // Don't show on the onboarding page itself
  if (pathname === '/onboarding') return null;

  // Don't show while loading, if not authenticated, or if dismissed this session
  if (authLoading || memberLoading || !isAuthenticated || isDismissed) return null;

  // Don't show if onboarding is already complete
  if (member?.onboarding_completed_at) return null;

  return (
    <div className={styles.banner} role="status" aria-live="polite">
      <p className={styles.text}>
        Your profile is incomplete.{' '}
        <Link href="/onboarding" className={styles.link}>
          Complete your profile <HiArrowRight aria-hidden="true" />
        </Link>
      </p>
      <button
        type="button"
        className={styles.close}
        onClick={dismiss}
        aria-label="Dismiss profile completion reminder"
      >
        <HiX aria-hidden="true" />
      </button>
    </div>
  );
}
```

Replace `src/components/navigation/onboarding-banner/onboarding-banner.module.scss` with:

```scss
@use '@/styles/mixins/breakpoints' as *;

/* Warning tokens: warning-700 on warning-100 measures 6.97:1. */
.banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-300);
  padding: var(--spacing-200) var(--spacing-400);
  background-color: var(--color-warning-100);
  color: var(--color-warning-700);
  box-shadow: inset 0 -1px 0 var(--color-warning-200);

  @include breakpoint(md) {
    padding: var(--spacing-200) var(--spacing-600);
  }
}

.text {
  margin: 0;
  font-size: var(--font-size-500);
  text-align: center;
}

.link {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-100);
  color: var(--color-warning-700);
  font-weight: var(--font-weight-700);
  text-decoration: underline;

  &:hover {
    color: var(--color-neutral-900);
  }

  &:focus-visible {
    outline: 2px solid var(--color-warning-700);
    outline-offset: var(--focus-ring-offset);
  }

  > svg {
    width: 1em;
    height: 1em;
  }
}

.close {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: var(--min-touch-target);
  min-height: var(--min-touch-target);
  padding: var(--spacing-200);
  border: none;
  border-radius: var(--radius-200);
  background: none;
  color: var(--color-warning-700);
  cursor: pointer;
  flex-shrink: 0;

  > svg {
    width: var(--spacing-400);
    height: var(--spacing-400);
  }

  &:hover {
    color: var(--color-neutral-900);
  }

  &:focus-visible {
    outline: 2px solid var(--color-warning-700);
    outline-offset: var(--focus-ring-offset);
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/navigation/onboarding-banner/__tests__/index.test.tsx`
Expected: PASS (6 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/components/navigation/onboarding-banner && pnpm exec stylelint 'src/components/navigation/onboarding-banner/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/components/navigation/onboarding-banner
git commit -m "feat(navigation): persist OnboardingBanner dismissal per session and use warning tokens

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.8: `AppShell` renders `TopBar` instead of `Navbar`; `SearchOverlay` surface

**Files:**

- Modify: `src/features/shell/components/app-shell/index.tsx` (step-4 file: remove the `Navbar` import and the `<Navbar />` line in the header slot; add the imports, derivations and `<TopBar …/>` block below — read the file first and cite the exact lines in the commit)
- Modify: `src/features/shell/components/app-shell/app-shell.module.scss` (append the four classes below)
- Modify: `src/features/shell/components/app-shell/__tests__/index.test.tsx` (replace the whole file — the step-4 version mocks `@/components/navigation/navbar`, which is about to disappear)
- Modify: `src/features/listings/components/search-overlay/search-overlay.module.scss:13` and `:99`

**Interfaces:**

- Consumes: step-4 `AppShell` structure (`useShellConfig()` → `ShellConfig { activeTab, bottomBar, topBar, topBarDesktop, detailTitle?, backHref?, backLabel? }`, `useTabItems()`, `useSellEntry()` → `{ onSell, busy }`, `useKeyboardOpen()`, `useShellStore` + `selectAnyShellOverlayOpen`, `BODY_CLASS_*`, `MAIN_CONTENT_ID`, `SHELL_BOTTOM_PROBE_ID`, `BottomTabBar`, `SellFab` (`variant?: 'fab' | 'pill'`), `OnboardingBanner`, `SessionEffects`, `AuthQueryListener`, `AuthModals`, `SellEntryController`, `ContextSheet`, `SearchOverlay`); `TopBar` (Task 7.3); `PrimaryNav` (Task 7.2); `SiteSearch` (Task 7.4); `AccountTrigger` (Task 7.6); `SearchPill` from `@/features/shell/components/search-pill` (step 3: `{ tone?: 'light' | 'dark'; className?: string }`, `<button aria-label="Search">`); `CartIcon` `tone="light"` (step 1); `LogoFull` from `@/assets/logos/logo_full.svg` (svgr component, typed by `src/types/svg.d.ts`).
- Produces: `AppShell` now renders `<header role="banner">` per registry row and no Navbar; the brand link `aria-label="Nessi — Home"`; the last importer of `navigation/navbar` is gone (enables Task 7.10).

- [ ] **Step 1: Write the failing test**

Replace `src/features/shell/components/app-shell/__tests__/index.test.tsx` with:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { MAIN_CONTENT_ID } from '@/features/shared/constants/dom-ids';
import {
  BODY_CLASS_BOTTOM_BAR,
  BODY_CLASS_TOP_BAR,
  BODY_CLASS_TOP_BAR_DESKTOP,
} from '@/features/shell/constants';
import AppShell from '../index';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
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

// Session-wide side-effect components have their own tests; keep the shell test about composition.
vi.mock('@/features/shell/components/session-effects', () => ({ default: () => null }));
vi.mock('@/features/shell/components/auth-query-listener', () => ({ default: () => null }));
vi.mock('@/features/shell/components/auth-modals', () => ({ default: () => null }));
vi.mock('@/features/shell/components/sell-entry-controller', () => ({ default: () => null }));
vi.mock('@/features/shell/components/context-sheet', () => ({ default: () => null }));
vi.mock('@/features/listings/components/search-overlay', () => ({ default: () => null }));
vi.mock('@/components/navigation/onboarding-banner', () => ({ default: () => null }));
vi.mock('@/features/shell/components/site-search', () => ({
  default: () => <form role="search" aria-label="Site search" data-testid="site-search" />,
}));
vi.mock('@/features/shell/components/account-trigger', () => ({
  default: () => <span data-testid="account-trigger" />,
}));
vi.mock('@/features/cart/components/cart-icon', () => ({
  default: () => (
    <a href="/cart" aria-label="Cart">
      Cart
    </a>
  ),
}));
vi.mock('@/assets/logos/logo_full.svg', () => ({
  default: (props: React.SVGProps<SVGSVGElement>) => <svg {...props} />,
}));

const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));
const shopService = vi.hoisted(() => ({
  getShop: vi.fn(),
  getShopsByMember: vi.fn(),
  getMyShopRole: vi.fn(),
}));
vi.mock('@/features/shops/services/shop', () => shopService);
const notificationUnread = vi.hoisted(() => vi.fn());
vi.mock('@/features/notifications/services/notifications', () => ({
  getUnreadCount: notificationUnread,
}));
const messagingUnread = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/services/messaging', () => ({ getUnreadCount: messagingUnread }));

function renderShell() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AppShell>
        <div>
          <h1>Page</h1>
        </div>
      </AppShell>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.body.className = '';
  nav.pathname = '/';
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  getMember.mockResolvedValue(null);
  shopService.getShopsByMember.mockResolvedValue([]);
  shopService.getShop.mockResolvedValue(null);
  shopService.getMyShopRole.mockResolvedValue(null);
  notificationUnread.mockResolvedValue({ count: 0 });
  messagingUnread.mockResolvedValue({ count: 0 });
});

describe('AppShell', () => {
  it('renders the single main landmark with the skip target id and tabIndex -1', () => {
    renderShell();
    const mains = document.querySelectorAll('main');
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute('id', MAIN_CONTENT_ID);
    expect(mains[0]).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute(
      'href',
      `#${MAIN_CONTENT_ID}`,
    );
  });

  it('on / renders the brand TopBar: banner, brand link, both Primary navs, search and actions', () => {
    renderShell();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nessi — Home' })).toHaveAttribute('href', '/');
    expect(screen.getAllByRole('navigation', { name: 'Primary' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByTestId('site-search')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument();
    expect(screen.getByTestId('account-trigger')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /sell/i }).length).toBeGreaterThanOrEqual(2);
    expect(document.body.classList.contains(BODY_CLASS_BOTTOM_BAR)).toBe(true);
    expect(document.body.classList.contains(BODY_CLASS_TOP_BAR)).toBe(true);
    expect(document.body.classList.contains(BODY_CLASS_TOP_BAR_DESKTOP)).toBe(true);
  });

  it('on a dashboard sub-page renders the detail bar with the registry back link and title', () => {
    nav.pathname = '/dashboard/orders';
    renderShell();
    expect(screen.getByRole('link', { name: 'Back to account' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    expect(screen.getByText('Orders').tagName).toBe('P');
    // the lg brand row is still rendered for desktopVariant 'brand'
    expect(screen.getByRole('link', { name: 'Nessi — Home' })).toBeInTheDocument();
  });

  it('on the hub root the detail back link goes home', () => {
    nav.pathname = '/dashboard';
    renderShell();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    expect(screen.getByText('Account').tagName).toBe('P');
  });

  it('on a wizard route renders no TopBar at all and clears every body class', () => {
    nav.pathname = '/dashboard/listings/new';
    renderShell();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(document.body.classList.contains(BODY_CLASS_BOTTOM_BAR)).toBe(false);
    expect(document.body.classList.contains(BODY_CLASS_TOP_BAR)).toBe(false);
    expect(document.body.classList.contains(BODY_CLASS_TOP_BAR_DESKTOP)).toBe(false);
  });

  it('on a thread route keeps the banner for lg (desktop brand) while the mobile bar is none', () => {
    nav.pathname = '/dashboard/messages/abc';
    renderShell();
    expect(screen.getByRole('banner').className).toMatch(/mobileNone/);
    expect(document.body.classList.contains(BODY_CLASS_TOP_BAR)).toBe(false);
    expect(document.body.classList.contains(BODY_CLASS_TOP_BAR_DESKTOP)).toBe(true);
  });

  it('on /onboarding renders the minimal bar: logo link only', () => {
    nav.pathname = '/onboarding';
    renderShell();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nessi — Home' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Search' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('site-search')).not.toBeInTheDocument();
    expect(screen.queryByTestId('account-trigger')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Cart' })).not.toBeInTheDocument();
  });

  it('hides the bottom bar while the keyboard is open but keeps body.hasBottomBar', () => {
    useShellStore.setState({ keyboardOpen: true });
    renderShell();
    const bars = document.querySelectorAll('[data-shell-bottom-bar]');
    expect(bars).toHaveLength(1);
    expect(document.body.classList.contains(BODY_CLASS_BOTTOM_BAR)).toBe(true);
  });

  it('marks the bottom bar inert while a shell overlay is open', () => {
    useShellStore.setState({ searchOverlayOpen: true });
    renderShell();
    expect(document.querySelector('[data-shell-bottom-bar]')).toHaveAttribute('inert');
  });
});
```

Note: the `keyboardOpen` store value is a mirror; the shell's `hidden` prop reads `useKeyboardOpen()` (no text field is focused in this test, so the bar is not hidden — the assertion checks the class is retained, which is the property that matters). If the step-4 test file already contains an equivalent keyboard case that drives `useKeyboardOpen` through `fireEvent.focusIn` on a text input, keep that case instead of the mirror-based one.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/app-shell/__tests__/index.test.tsx`
Expected: FAIL — `on / renders the brand TopBar …` fails with `TestingLibraryElementError: Unable to find an accessible element with the role "banner"` (the shell still renders the Navbar's `<nav>`), and the `/onboarding` / `/dashboard/orders` cases fail on the missing back link and brand link.

- [ ] **Step 3: Write minimal implementation**

(a) `src/features/shell/components/app-shell/index.tsx` — remove:

```tsx
import Navbar from '@/components/navigation/navbar';
```

and add these imports next to the existing shell imports (keep the ones already there):

```tsx
import Link from 'next/link';
import LogoFull from '@/assets/logos/logo_full.svg';
import TopBar from '@/components/navigation/top-bar';
import PrimaryNav from '@/components/navigation/primary-nav';
import CartIcon from '@/features/cart/components/cart-icon';
import SearchPill from '@/features/shell/components/search-pill';
import SiteSearch from '@/features/shell/components/site-search';
import AccountTrigger from '@/features/shell/components/account-trigger';
```

Inside the component body, after `const config = useShellConfig();`, `const items = useTabItems();` and `const { onSell, busy } = useSellEntry();` (all present since step 4), add:

```tsx
// Registry rows with `none` at both breakpoints (wizards) render no banner at all.
const showTopBar = !(config.topBar === 'none' && config.topBarDesktop === 'none');
const detail =
  config.topBar === 'detail' && config.detailTitle && config.backHref && config.backLabel
    ? { title: config.detailTitle, backHref: config.backHref, backLabel: config.backLabel }
    : undefined;
```

Replace the header slot line `<Navbar />` (the element rendered directly after the skip link) with:

```tsx
{
  showTopBar ? (
    <TopBar
      variant={config.topBar}
      desktopVariant={config.topBarDesktop}
      brand={
        <Link href="/" aria-label="Nessi — Home" className={styles.brandLink}>
          <LogoFull className={styles.logo} aria-hidden="true" />
        </Link>
      }
      primaryNav={
        <PrimaryNav
          items={items}
          sell={
            <SellFab variant="pill" onClick={(event) => onSell(event.currentTarget)} busy={busy} />
          }
        />
      }
      search={
        <>
          <div className={styles.pillSlot}>
            <SearchPill tone="light" />
          </div>
          <div className={styles.siteSearchSlot}>
            <SiteSearch />
          </div>
        </>
      }
      actions={
        <>
          <CartIcon tone="light" />
          <AccountTrigger />
        </>
      }
      detail={detail}
    />
  ) : null;
}
```

Everything else in the file (skip link, `<OnboardingBanner />`, `<SessionEffects />`, the `Suspense`-wrapped `AuthQueryListener`, `<main id={MAIN_CONTENT_ID} tabIndex={-1} className={styles.content}>`, `<BottomTabBar …/>`, the probe `div`, `<AuthModals />`, `<SellEntryController />`, `<ContextSheet />`, `<SearchOverlay …/>`, and the two effects) stays exactly as step 4/6 left it. For reference, the render order after this edit is: skip link → `TopBar` → `OnboardingBanner` → `SessionEffects` → `AuthQueryListener` → `main` → `BottomTabBar` → probe → `AuthModals` → `SellEntryController` → `ContextSheet` → `SearchOverlay`.

(b) Append to `src/features/shell/components/app-shell/app-shell.module.scss` (the file already has `@use '@/styles/mixins/breakpoints' as *;`, `.content`, `.probe` and the skip-link rule from step 4):

```scss
/* ── TopBar slots owned by the shell ── */
.brandLink {
  display: inline-flex;
  align-items: center;
  min-height: var(--min-touch-target);
  border-radius: var(--radius-200);

  &:focus-visible {
    outline: 2px solid var(--surface-page);
    outline-offset: var(--focus-ring-offset);
  }
}

.logo {
  height: var(--spacing-600); /* 24px wordmark */
  width: auto;
  fill: var(--color-white);
}

/* Below md the pill opens the overlay; from md the inline combobox takes over.
   Wrappers (not the children) are toggled so SearchPill keeps its own display
   everywhere else (BrowseLanding). */
.pillSlot {
  display: flex;
  flex: 1;
  min-width: 0;

  @include breakpoint(md) {
    display: none;
  }
}

.siteSearchSlot {
  display: none;

  @include breakpoint(md) {
    display: flex;
    flex: 1;
    min-width: 0;
    justify-content: center;
  }
}
```

(c) `src/features/listings/components/search-overlay/search-overlay.module.scss` — line 13, before:

```scss
background-color: var(--color-white);
```

after:

```scss
background-color: var(--surface-overlay);
```

and line 99 (inside `.input &:focus`), before:

```scss
background-color: var(--color-white);
```

after:

```scss
background-color: var(--surface-overlay);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/app-shell/__tests__/index.test.tsx src/features/listings/components/search-overlay/__tests__/index.test.tsx`
Expected: PASS (9 AppShell tests + the existing overlay tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec eslint src/features/shell/components/app-shell && pnpm exec stylelint 'src/features/shell/components/app-shell/*.scss' 'src/features/listings/components/search-overlay/*.scss' && pnpm typecheck && test -z "$(grep -n 'color-white' src/features/listings/components/search-overlay/search-overlay.module.scss)" && echo "overlay has no raw white" && test -z "$(grep -rn 'navigation/navbar' src/features/shell)" && echo "shell no longer imports Navbar"`
Expected: clean, then both echo lines

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/app-shell src/features/listings/components/search-overlay/search-overlay.module.scss
git commit -m "feat(shell): render TopBar from the route registry instead of the legacy Navbar

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.9: lg-only sticky SideNav, dashboard row at lg, five sticky-column offsets, onboarding height

**Files:**

- Modify: `src/components/navigation/side-nav/side-nav.module.scss` (whole file — replaces the **step-5** stylesheet, not the pre-step-5 `ul/li/a` one on today's `main`. Step 5's `index.tsx` references exactly five classes — `styles.sideNav`, `styles.list`, `styles.link`, `styles.icon`, `styles.label` — and every one of them stays defined below; only the `@include breakpoint(md)` icon-rail block and the rules that hid `.label` on the rail are removed)
- Modify: `src/app/(frontend)/dashboard/dashboard.module.scss` (whole file — after step 6 only `.dashboardLayout` and `.mainContent` remain)
- Modify: `src/app/(frontend)/listing/[id]/listing-detail.module.scss:57`
- Modify: `src/features/listings/components/filter-panel/filter-panel.module.scss:12-13`
- Modify: `src/app/(frontend)/dashboard/account/account.module.scss:241`
- Modify: `src/app/(frontend)/dashboard/orders/orders-page.module.scss:51-53`
- Modify: `src/app/(frontend)/cart/cart-page.module.scss:60`
- Modify: `src/app/(frontend)/onboarding/onboarding.module.scss:8`

`src/components/navigation/side-nav/index.tsx` needs no edit in this task. Step 5 (Task 5.2) already replaced the `AppLink` anchors with plain `next/link` class-based markup —

```tsx
<nav aria-label="Dashboard" className={styles.sideNav}>
  <ul className={styles.list}>
    <li>
      <Link href={item.href} className={styles.link} aria-current={isActive ? 'page' : undefined}>
        <span className={styles.icon} aria-hidden="true">
          <Icon />
        </span>
        <span className={styles.label}>{item.label}</span>
      </Link>
    </li>
    …
  </ul>
</nav>
```

— so there is no scoped `AppLink` colour rule left to out-specify (no `!important`, no descendant selectors), and the lg-only/sticky behaviour is purely CSS. Before replacing the stylesheet run `grep -o 'styles\.[A-Za-z]*' src/components/navigation/side-nav/index.tsx | sort -u`; the expected output is exactly `styles.icon`, `styles.label`, `styles.link`, `styles.list`, `styles.sideNav`. If step 5 shipped one more class (for example a separate active-item class next to the `aria-current` attribute), copy that rule from the step-5 file into the new one so no `className` resolves to `undefined` — Step 4 below checks this mechanically.

**Interfaces:**

- Consumes: step 5's SideNav markup and class names (above: `sideNav`, `list`, `link` with `aria-current="page"` on the active item, `icon`, `label`); `--shell-top-inset` (step 1 `globals.scss`: 0px by default, `calc(var(--height-nav-top) + env(safe-area-inset-top, 0px))` under `body.hasTopBar` / `body.hasTopBarDesktop` at lg, toggled by `AppShell`); tokens `--surface-page`, `--surface-raised`, `--color-surface-500`, `--color-primary-100/500/700`, `--color-neutral-700`, `--transition-color` (`src/styles/variables/animations.scss:22`), `--min-touch-target`, `--radius-300`, `--font-size-500`, `--font-weight-500/600`, `--spacing-100/300/400/600`.
- Produces: SideNav hidden below lg, `position: sticky; top: var(--shell-top-inset); height: calc(100dvh - var(--shell-top-inset))` at lg with visible text labels; `.dashboardLayout` row + min-height only at lg; every sticky column offset by the route-aware inset; `/onboarding` page height accounts for the minimal bar.

- [ ] **Step 1: Write the failing verification (style-only task)**

Run:

```bash
grep -o 'styles\.[A-Za-z]*' src/components/navigation/side-nav/index.tsx | sort -u; \
grep -n "breakpoint(md)" src/components/navigation/side-nav/side-nav.module.scss "src/app/(frontend)/dashboard/dashboard.module.scss"; \
grep -L "shell-top-inset" src/components/navigation/side-nav/side-nav.module.scss "src/app/(frontend)/dashboard/dashboard.module.scss" "src/app/(frontend)/listing/[id]/listing-detail.module.scss" src/features/listings/components/filter-panel/filter-panel.module.scss "src/app/(frontend)/dashboard/account/account.module.scss" "src/app/(frontend)/dashboard/orders/orders-page.module.scss" "src/app/(frontend)/cart/cart-page.module.scss" "src/app/(frontend)/onboarding/onboarding.module.scss"
```

Expected before the change: the first grep prints the five step-5 class references (`styles.icon`, `styles.label`, `styles.link`, `styles.list`, `styles.sideNav`); the second grep prints the md icon-rail line(s) in `side-nav.module.scss` and the md row line in `dashboard.module.scss`; the third grep (`-L` = files WITHOUT a match) lists at least the six page/panel files (`side-nav.module.scss` and `dashboard.module.scss` may already read the inset since step 5 — that is fine).

- [ ] **Step 2: Confirm the current state**

Run: `sed -n '50,62p' "src/app/(frontend)/listing/[id]/listing-detail.module.scss"; sed -n '4,18p' src/features/listings/components/filter-panel/filter-panel.module.scss; sed -n '233,245p' "src/app/(frontend)/dashboard/account/account.module.scss"; sed -n '45,58p' "src/app/(frontend)/dashboard/orders/orders-page.module.scss"; sed -n '56,63p' "src/app/(frontend)/cart/cart-page.module.scss"; sed -n '3,9p' "src/app/(frontend)/onboarding/onboarding.module.scss"`
Expected: the five `position: sticky` blocks with `top: var(--spacing-600)` / `top: var(--spacing-400)` and `min-height: calc(100vh - 64px)` on the onboarding page (line numbers may have shifted by a few lines since step 1 padded the bottom bars; anchor on the `position: sticky` lines).

- [ ] **Step 3: Write the styles**

(a) Replace `src/components/navigation/side-nav/side-nav.module.scss` with:

```scss
@use '@/styles/mixins/breakpoints' as *;

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   SideNav — dashboard navigation
   < lg: hidden (the detail TopBar carries wayfinding; the md icon rail was
         retired together with the detail bar in SP1 step 7)
   lg+:  var(--width-sidebar) labelled sidebar, sticky under the route-aware top inset
   Class names are the ones side-nav/index.tsx references since step 5:
   sideNav · list · link · icon · label
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

.sideNav {
  display: none;

  @include breakpoint(lg) {
    position: sticky;
    top: var(--shell-top-inset);
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    width: var(--width-sidebar);
    height: calc(100dvh - var(--shell-top-inset));
    overflow-y: auto;
    padding: var(--spacing-600) var(--spacing-300);
    background: var(--surface-page);
    border-right: 1px solid var(--color-surface-500);
  }
}

.list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-100);
  margin: 0;
  padding: 0;
  list-style: none;
}

.link {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: var(--spacing-300);
  min-height: var(--min-touch-target);
  padding: var(--spacing-300) var(--spacing-400);
  border-radius: var(--radius-300);
  color: var(--color-neutral-700); /* 6.3:1 on --surface-page */
  font-size: var(--font-size-500);
  font-weight: var(--font-weight-500);
  text-decoration: none;
  transition: var(--transition-color);

  &:hover {
    background: var(--surface-raised);
    color: var(--color-primary-500);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }

  &[aria-current='page'] {
    background: var(--color-primary-100);
    color: var(--color-primary-700);
    font-weight: var(--font-weight-600);
  }
}

/* Only the icon span is sized; the label span is plain text (there is no md
   rail left to hide it for). */
.icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--spacing-600);
  height: var(--spacing-600);
  flex-shrink: 0;
  color: var(--color-primary-500);

  > svg {
    width: 100%;
    height: 100%;
  }
}

.label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

(b) Replace `src/app/(frontend)/dashboard/dashboard.module.scss` with:

```scss
@use '@/styles/mixins/breakpoints' as *;

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Dashboard Layout
   < lg: single column, document scroll (the detail TopBar + pill are the chrome;
         no min-height so the messages shell can size itself to one viewport)
   lg+:  sticky SideNav + content row, at least one viewport under the TopBar
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

.dashboardLayout {
  display: flex;
  flex-direction: column;
  background: var(--surface-page);

  @include breakpoint(lg) {
    flex-direction: row;
    min-height: calc(100dvh - var(--shell-top-inset));
  }
}

.mainContent {
  flex: 1;
  min-width: 0;
}
```

(c) `src/app/(frontend)/listing/[id]/listing-detail.module.scss` — inside `.detailsColumn { @include breakpoint(lg) { … } }`, before:

```scss
top: var(--spacing-600);
```

after:

```scss
top: calc(var(--shell-top-inset) + var(--spacing-600));
```

(d) `src/features/listings/components/filter-panel/filter-panel.module.scss` — inside `.sidebar { @include breakpoint(lg) { … } }`, before:

```scss
top: var(--spacing-400);
max-height: calc(100vh - var(--spacing-900));
```

after:

```scss
top: calc(var(--shell-top-inset) + var(--spacing-400));
max-height: calc(100dvh - var(--shell-top-inset) - var(--spacing-900));
```

(the `max-height` companion keeps the sticky panel's bottom inside the viewport now that its top moved down by the bar height).

(e) `src/app/(frontend)/dashboard/account/account.module.scss` — inside `.sidebar { @include breakpoint(lg) { … } }`, before:

```scss
top: var(--spacing-600);
```

after:

```scss
top: calc(var(--shell-top-inset) + var(--spacing-600));
```

(f) `src/app/(frontend)/dashboard/orders/orders-page.module.scss` — inside `.detailColumn { @include breakpoint(lg) { … } }`, before:

```scss
top: var(--spacing-400);
align-self: start;
max-height: calc(100vh - var(--spacing-800));
```

after:

```scss
top: calc(var(--shell-top-inset) + var(--spacing-400));
align-self: start;
max-height: calc(100dvh - var(--shell-top-inset) - var(--spacing-800));
```

(g) `src/app/(frontend)/cart/cart-page.module.scss` — inside `.summaryColumn { @include breakpoint(lg) { … } }`, before:

```scss
top: var(--spacing-600);
```

after:

```scss
top: calc(var(--shell-top-inset) + var(--spacing-600));
```

(h) `src/app/(frontend)/onboarding/onboarding.module.scss` — in `.page`, before:

```scss
min-height: calc(100vh - 64px);
```

after:

```scss
min-height: calc(100dvh - var(--shell-top-inset)); /* the minimal TopBar sets body.hasTopBar */
```

- [ ] **Step 4: Verify**

Run:

```bash
pnpm exec stylelint 'src/components/navigation/side-nav/*.scss' 'src/app/(frontend)/dashboard/dashboard.module.scss' 'src/app/(frontend)/listing/[[]id[]]/listing-detail.module.scss' 'src/features/listings/components/filter-panel/*.scss' 'src/app/(frontend)/dashboard/account/*.scss' 'src/app/(frontend)/dashboard/orders/*.scss' 'src/app/(frontend)/cart/*.scss' 'src/app/(frontend)/onboarding/*.scss' \
&& missing="$(for c in $(grep -o 'styles\.[A-Za-z]*' src/components/navigation/side-nav/index.tsx | sed 's/^styles\.//' | sort -u); do grep -q "^\.$c {" src/components/navigation/side-nav/side-nav.module.scss || echo ".$c"; done)" && test -z "$missing" && echo "every SideNav className has a rule" \
&& test -z "$(grep -n 'AppLink\|!important' src/components/navigation/side-nav/index.tsx src/components/navigation/side-nav/side-nav.module.scss)" && echo "no AppLink, no !important" \
&& test -z "$(grep -n 'breakpoint(md)' src/components/navigation/side-nav/side-nav.module.scss 'src/app/(frontend)/dashboard/dashboard.module.scss')" && echo "no md rail" \
&& test "$(grep -l 'shell-top-inset' src/components/navigation/side-nav/side-nav.module.scss 'src/app/(frontend)/dashboard/dashboard.module.scss' 'src/app/(frontend)/listing/[id]/listing-detail.module.scss' src/features/listings/components/filter-panel/filter-panel.module.scss 'src/app/(frontend)/dashboard/account/account.module.scss' 'src/app/(frontend)/dashboard/orders/orders-page.module.scss' 'src/app/(frontend)/cart/cart-page.module.scss' 'src/app/(frontend)/onboarding/onboarding.module.scss' | wc -l | tr -d ' ')" = "8" && echo "8 inset consumers" \
&& test -z "$(grep -n '100vh - 64px' 'src/app/(frontend)/onboarding/onboarding.module.scss')" && echo "onboarding height tokenised" \
&& pnpm vitest run src/components/navigation/side-nav/__tests__/index.test.tsx
```

Expected: stylelint clean, `every SideNav className has a rule`, `no AppLink, no !important`, `no md rail`, `8 inset consumers`, `onboarding height tokenised`, SideNav tests PASS (step 5's markup test is untouched by this task).

Then `pnpm dev` and check in a browser: at 1280×800 `/dashboard/orders` shows the sidebar under the green bar with each item rendered as a 24px icon **followed by its visible text label** (labels are not clipped or squashed), the current item has the primary-100 background, and the sidebar stays put while scrolling; at 768×1024 `/dashboard/orders` shows no sidebar and the detail bar's back link; at 1280×800 `/dashboard/listings/new` has no sidebar gap (the wizard header touches the top).

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm lint:styles && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/components/navigation/side-nav/side-nav.module.scss "src/app/(frontend)/dashboard/dashboard.module.scss" "src/app/(frontend)/listing/[id]/listing-detail.module.scss" src/features/listings/components/filter-panel/filter-panel.module.scss "src/app/(frontend)/dashboard/account/account.module.scss" "src/app/(frontend)/dashboard/orders/orders-page.module.scss" "src/app/(frontend)/cart/cart-page.module.scss" "src/app/(frontend)/onboarding/onboarding.module.scss"
git commit -m "style(dashboard): lg-only sticky SideNav and route-aware top offsets

Retires the md icon rail together with the detail TopBar; the five sticky
columns and the onboarding page now offset by --shell-top-inset.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.10: Delete the legacy Navbar, NotificationBar, NotificationBell, NotificationPanel and Dropdown; drop the barrel line; run the CI gates

**Files:**

- Delete: `src/components/navigation/navbar/` (`index.tsx`, `navbar.module.scss`)
- Delete: `src/components/navigation/notification-bar/` (`index.tsx`, `notification-bar.module.scss`)
- Delete: `src/features/notifications/components/notification-bell/` (`index.tsx`, `notification-bell.module.scss`)
- Delete: `src/features/notifications/components/notification-panel/` (`index.tsx`, `notification-panel.module.scss`)
- Delete: `src/components/controls/dropdown/` (`index.tsx`, `dropdown.module.scss`)
- Modify: `src/components/controls/index.ts:5`

**Interfaces:**

- Consumes: the fact that after Task 7.8 no file imports `@/components/navigation/navbar`; `notification-bar` was imported only by the navbar (`navbar/index.tsx:22`); `notification-bell` only by the navbar (`:41`) and `notification-panel` only by the bell (`notification-bell/index.tsx:10`); `Dropdown*` only by the navbar through the barrel (`:26`); `src/features/notifications/index.ts` re-exports hooks/services/types only (no bell/panel); no test file references any of these paths (verified: `grep -rln "navigation/navbar\|notification-bar\|notification-bell\|notification-panel\|controls/dropdown" src --include='*.test.tsx' --include='*.test.ts'` is empty).
- Produces: a tree with no legacy nav code; `@/components/controls` barrel keeps `Input, Button, Checkbox, AppLink, Tooltip, Avatar, Tabs, TabItem, QuantityStepper`.

- [ ] **Step 1: Write the failing verification**

Run: `test ! -d src/components/navigation/navbar && test ! -d src/components/navigation/notification-bar && test ! -d src/features/notifications/components/notification-bell && test ! -d src/features/notifications/components/notification-panel && test ! -d src/components/controls/dropdown && echo "legacy nav removed"`
Expected: no output (the first `test` fails because the folders still exist)

- [ ] **Step 2: Prove nothing outside the doomed folders imports them**

Run: `grep -rn "navigation/navbar\|navigation/notification-bar\|notification-bell\|notification-panel\|controls/dropdown\|DropdownItem\|DropdownTitle\|DropdownDivider" src --include='*.ts' --include='*.tsx' | grep -v "^src/components/navigation/navbar/\|^src/components/navigation/notification-bar/\|^src/features/notifications/components/notification-bell/\|^src/features/notifications/components/notification-panel/\|^src/components/controls/dropdown/"`
Expected: exactly one line — `src/components/controls/index.ts:5:export { Dropdown, DropdownItem, DropdownTitle, DropdownDivider } from './dropdown';`

- [ ] **Step 3: Delete and edit**

```bash
git rm -r src/components/navigation/navbar src/components/navigation/notification-bar src/features/notifications/components/notification-bell src/features/notifications/components/notification-panel src/components/controls/dropdown
```

Then edit `src/components/controls/index.ts` — before:

```ts
export { default as Input } from './input';
export { default as Button } from './button';
export { default as Checkbox } from './checkbox';
export { default as AppLink } from './app-link';
export { Dropdown, DropdownItem, DropdownTitle, DropdownDivider } from './dropdown';
export { default as Tooltip } from './tooltip';
export { default as Avatar } from './avatar';
export { default as Tabs } from './tabs';
export type { TabItem } from './tabs';
export { default as QuantityStepper } from './quantity-stepper';
```

after:

```ts
export { default as Input } from './input';
export { default as Button } from './button';
export { default as Checkbox } from './checkbox';
export { default as AppLink } from './app-link';
export { default as Tooltip } from './tooltip';
export { default as Avatar } from './avatar';
export { default as Tabs } from './tabs';
export type { TabItem } from './tabs';
export { default as QuantityStepper } from './quantity-stepper';
```

- [ ] **Step 4: Verify the deletion and run every CI gate**

Run:

```bash
test ! -d src/components/navigation/navbar && test ! -d src/components/navigation/notification-bar && test ! -d src/features/notifications/components/notification-bell && test ! -d src/features/notifications/components/notification-panel && test ! -d src/components/controls/dropdown && echo "legacy nav removed" \
&& test -z "$(grep -rn 'navigation/navbar\|navigation/notification-bar\|notification-bell\|notification-panel\|controls/dropdown\|DropdownItem' src --include='*.ts' --include='*.tsx')" && echo "no dangling imports" \
&& pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build
```

Expected: `legacy nav removed`, `no dangling imports`, then every gate exits 0 (`pnpm build` finishes with the route table and no "Module not found").

- [ ] **Step 5: Lint + typecheck the touched files**

Covered by Step 4 (`pnpm lint`, `pnpm typecheck` over the whole tree).

- [ ] **Step 6: Commit**

```bash
git add -A src/components/navigation src/features/notifications/components src/components/controls
git commit -m "refactor(navigation): delete legacy Navbar, NotificationBar, NotificationBell, NotificationPanel and Dropdown

Every responsibility moved to the shell in SP1 steps 2–7 (ledger in the design
spec §9); the controls barrel drops the Dropdown export line.

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN"
```

---

### Task 7.11: End-of-step browser, accessibility and device verification (no code)

**Files:**

- None created or modified. If any check below fails, fix it in the owning component from Tasks 7.3–7.9 (with its test) and re-run this task before opening the PR.

**Interfaces:**

- Consumes: the dev server (`pnpm dev` → http://localhost:3000), the `/ui-test` skill (Playwright MCP), the `/a11y-audit` skill, and one iPhone with Safari on the same network (or the Xcode Simulator) for the device check.
- Produces: the step-7 PR evidence: Playwright report, a11y report, and a one-line device note in the PR body.

- [ ] **Step 1: Start the dev server**

Run: `pnpm dev`
Expected: `✓ Ready` on http://localhost:3000

- [ ] **Step 2: Run the Playwright smoke via `/ui-test` with these exact assertions**

Invoke `/ui-test` and require each of the following (viewport → route → expectation):

1. 320×568 → `/` → `document.documentElement.scrollWidth <= window.innerWidth` (no horizontal scroll); every control in the banner (`header[role=banner] a, header[role=banner] button`) has a bounding box ≥ 44×44 except the visually-hidden md+ `form[role=search]` which must be `display: none`.
2. 375×812 → `/` → exactly one `header[role=banner]`, background of the banner resolves to `rgb(30, 74, 64)` (`--surface-nav`), `a[aria-label="Nessi — Home"]` visible, `button[aria-label="Search"]` visible, `form[aria-label="Site search"]` hidden, `a[aria-label="Cart"]` visible, guest `button[aria-label="Sign in"]` visible; clicking `button[aria-label="Search"]` opens `dialog[aria-label="Search"]` with focus in `#search-overlay-input`; Tab cycles inside the overlay; Escape closes it and focus returns to the pill.
3. 375×812 → `/` signed in → `a[aria-label^="Account"]` has `href="/dashboard"`; clicking it lands on `/dashboard`; `button#shell-account-trigger` is `display: none`.
4. 1280×800 → `/` signed in → `nav[aria-label="Primary"]` visible inside the banner with links Home, Browse, Inbox, Saved and a button "Sell"; `nav[data-shell-bottom-bar]` is `display: none`; `button#shell-account-trigger` visible with `aria-expanded="false"`; clicking it renders `div[role=dialog][aria-label="Account"]#shell-account-menu` with **no** `aria-modal`; first link focused; Escape closes it and `document.activeElement === button#shell-account-trigger`; reopen → Tab from the last item ("Log out") leaves the dialog and it closes; reopen → click on page content closes it; "Log out" returns to `/` as a guest with **no** "You've been signed out" toast.
5. 1280×800 → `/` → type `ro` in `#site-search` → `role=listbox#desktop-search-suggestions` appears (if the DB has suggestions) → ArrowDown sets `aria-activedescendant`, Enter navigates to `/search?q=…`; Escape with the listbox open sets `aria-expanded="false"`; clicking a recent search navigates.
6. 375×812 → `/dashboard/orders` signed in → banner background resolves to `rgb(237, 224, 203)` (`--surface-page`), `a[aria-label="Back to account"][href="/dashboard"]` visible, a `p` reading "Orders" visible, no avatar link in the banner; `/dashboard` shows `a[aria-label="Back to home"][href="/"]` and "Account"; `/dashboard/account/blocked-members` shows `a[aria-label="Back to account settings"][href="/dashboard/account"]`.
7. 768×1024 → `/dashboard/orders` signed in → `nav[aria-label="Dashboard"]` is `display: none` (md rail retired), the detail bar back link is present, the pill is visible.
8. 1280×800 → `/dashboard/orders` signed in → `nav[aria-label="Dashboard"]` visible, `getComputedStyle(nav).position === 'sticky'` and its `top` equals the banner's `offsetHeight` (56px) after hydration; every `nav[aria-label="Dashboard"] a` shows its text label (the label span's `offsetWidth` is greater than 24); the page scrolls as one document (no inner scrollbar on `.mainContent`).
9. 1280×800 → `/dashboard/listings/new` signed in (seller) → no `header[role=banner]` in the DOM; `getComputedStyle(document.body).getPropertyValue('--shell-top-inset').trim() === '0px'`; the wizard's own sticky header sits at `top: 0` with no 56px gap.
10. 375×812 → `/onboarding` signed in (incomplete profile) → banner present with only `a[aria-label="Nessi — Home"]` (no search pill, no cart, no avatar); no bottom bar; **exactly one** onboarding strip anywhere (`[role=status]` count for the profile strip = 0 on this route) and on `/` exactly one strip whose dismiss button hides it and keeps it hidden after reload within the session.
11. Every route above → `document.querySelectorAll('main').length === 1` and `document.querySelectorAll('header[role=banner]').length <= 1`; no console errors.

- [ ] **Step 3: Run `/a11y-audit`**

Invoke `/a11y-audit` over `/`, `/search`, `/dashboard`, `/dashboard/orders`, `/onboarding` at 375×812 and 1280×800.
Expected: zero violations for `landmark-one-main`, `landmark-no-duplicate-main`, `landmark-no-duplicate-banner`, `aria-valid-attr-value`, `button-name`, `link-name`, `color-contrast`; one exposed `navigation[name=Primary]` per viewport; `navigation[name=Dashboard]` only at 1280; focus order TopBar → content → BottomTabBar; the account popover reports no `aria-modal`.

- [ ] **Step 4: Device check (manual, required before merge — spec §10)**

On iPhone Safari, open the dev server URL, load `/`, tap the search pill once.
Expected: the search overlay opens **and** the software keyboard appears on the first tap (`flushSync` + synchronous focus in `SearchPill`). If the keyboard does not appear, record it in the PR body ("fallback: rAF focus, second tap") — the SearchPill fix belongs to step 3's component, not this step.

- [ ] **Step 5: Final gate re-run**

Run: `pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build`
Expected: all clean

- [ ] **Step 6: Open the PR**

```bash
git push -u origin HEAD
gh pr create --title "feat(shell): SP1 step 7 — TopBar swap" --body "$(cat <<'EOF'
SP1 step 7 of 8 (design spec §9): TopBar (brand / detail / minimal), PrimaryNav, SiteSearch, AccountTrigger + AccountMenu, useShellIdentity, OnboardingBanner session dismissal, lg-only sticky SideNav, five sticky-column offsets, onboarding height, overlay/dropdown surfaces; deletes navbar/, notification-bar/, notification-bell/, notification-panel/, controls/dropdown/.

Verification: CI gates green; /ui-test report and /a11y-audit report attached; iPhone Safari first-tap keyboard: <result>.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN
EOF
)"
```

---

## Step 7 verification (run before opening the PR)

## Step 7 end-of-step verification (spec §9 row 7, expanded)

### CI gates (all must exit 0)

```bash
pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build
```

### Deletions complete, no dangling imports

```bash
test ! -d src/components/navigation/navbar && test ! -d src/components/navigation/notification-bar \
 && test ! -d src/features/notifications/components/notification-bell \
 && test ! -d src/features/notifications/components/notification-panel \
 && test ! -d src/components/controls/dropdown && echo "legacy nav removed"
test -z "$(grep -rn 'navigation/navbar\|navigation/notification-bar\|notification-bell\|notification-panel\|controls/dropdown\|DropdownItem\|DropdownTitle\|DropdownDivider' src --include='*.ts' --include='*.tsx')" && echo "no dangling imports"
```

### Inset ownership

```bash
# TopBar never reads the route-aware inset …
test "$(grep -c 'var(--shell-top-inset)' src/components/navigation/top-bar/top-bar.module.scss)" = "0" && echo "top-bar owns its height"
# … the eight consumers do
test "$(grep -l 'shell-top-inset' src/components/navigation/side-nav/side-nav.module.scss 'src/app/(frontend)/dashboard/dashboard.module.scss' 'src/app/(frontend)/listing/[id]/listing-detail.module.scss' src/features/listings/components/filter-panel/filter-panel.module.scss 'src/app/(frontend)/dashboard/account/account.module.scss' 'src/app/(frontend)/dashboard/orders/orders-page.module.scss' 'src/app/(frontend)/cart/cart-page.module.scss' 'src/app/(frontend)/onboarding/onboarding.module.scss' | wc -l | tr -d ' ')" = "8" && echo "8 inset consumers"
# md rail retired
test -z "$(grep -n 'breakpoint(md)' src/components/navigation/side-nav/side-nav.module.scss 'src/app/(frontend)/dashboard/dashboard.module.scss')" && echo "no md rail"
# no raw white on the two search surfaces
test -z "$(grep -n 'color-white' src/features/listings/components/search-overlay/search-overlay.module.scss src/features/listings/components/desktop-search-dropdown/desktop-search-dropdown.module.scss)" && echo "no raw white"
```

### New tests present and green

```bash
pnpm vitest run src/components/navigation/top-bar src/components/navigation/primary-nav src/features/shell/components/site-search src/features/shell/components/account-trigger src/features/shell/components/account-menu src/features/shell/hooks/__tests__/use-shell-identity.test.tsx src/components/navigation/onboarding-banner src/features/shell/components/app-shell src/components/navigation/side-nav
```

### Playwright smoke (`/ui-test`, dev server on :3000) — exact assertions

1. 320×568 `/`: no horizontal scroll (`scrollWidth <= innerWidth`); banner controls ≥ 44×44; `form[aria-label="Site search"]` is `display: none`.
2. 375×812 `/` (guest): one `header[role=banner]` with computed background `rgb(30, 74, 64)`; `a[aria-label="Nessi — Home"]`, `button[aria-label="Search"]`, `a[aria-label="Cart"]`, `button[aria-label="Sign in"]` visible; tapping Search opens `dialog[aria-label="Search"]` with focus in `#search-overlay-input`, Tab stays inside, Escape closes and focus returns to the pill.
3. 375×812 `/` (member): `a[aria-label^="Account"][href="/dashboard"]` visible and navigates to the hub; `#shell-account-trigger` is `display: none`.
4. 1280×800 `/` (member): `nav[aria-label="Primary"]` in the banner (Home, Browse, Inbox, Saved + "Sell" button); `nav[data-shell-bottom-bar]` `display: none`; `#shell-account-trigger` → click → `div[role=dialog][aria-label="Account"]#shell-account-menu` without `aria-modal`, first link focused; Escape closes and refocuses the trigger; Tab past "Log out" leaves and closes; click outside closes; "Log out" → `/` as guest with no "You've been signed out" toast.
5. 1280×800 `/`: `#site-search` combobox — typing opens the dropdown, ArrowDown sets `aria-activedescendant`, Enter → `/search?q=…`; Escape with suggestions → `aria-expanded="false"`; clicking a recent search navigates.
6. 375×812 `/dashboard/orders`: banner background `rgb(237, 224, 203)`, `a[aria-label="Back to account"][href="/dashboard"]`, `<p>` "Orders", no avatar; `/dashboard` → "Back to home" → `/`; `/dashboard/account/blocked-members` → "Back to account settings" → `/dashboard/account`.
7. 768×1024 `/dashboard/orders`: `nav[aria-label="Dashboard"]` `display: none`; detail bar back link present; pill visible.
8. 1280×800 `/dashboard/orders`: `nav[aria-label="Dashboard"]` visible, `position: sticky`, `top` = banner `offsetHeight` (56px); one document scroll.
9. 1280×800 `/dashboard/listings/new`: no `header[role=banner]`; `--shell-top-inset` computes to `0px`; no 56px gap above the wizard header.
10. 375×812 `/onboarding`: banner with only the logo link; no bottom bar; no profile strip on this route; on `/` exactly one strip whose dismiss persists across reload within the session.
11. Every route above: `document.querySelectorAll('main').length === 1`, `header[role=banner]` count ≤ 1, zero console errors.

### Accessibility (`/a11y-audit` at 375×812 and 1280×800 on `/`, `/search`, `/dashboard`, `/dashboard/orders`, `/onboarding`)

Zero violations for `landmark-one-main`, `landmark-no-duplicate-main`, `landmark-no-duplicate-banner`, `aria-valid-attr-value`, `button-name`, `link-name`, `color-contrast`; exactly one exposed `navigation[name=Primary]` per viewport; `navigation[name=Dashboard]` only at 1280; focus order TopBar → content → BottomTabBar; popover has no `aria-modal` and closes on focusout.

### Device check (manual, before merge)

iPhone Safari: tap the search pill on `/` once → overlay opens and the keyboard appears on the first tap. Record the result in the PR body.

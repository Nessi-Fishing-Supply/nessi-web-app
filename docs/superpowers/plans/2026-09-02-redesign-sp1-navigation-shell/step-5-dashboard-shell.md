# Step 5: Dashboard shell

Part of `../2026-09-02-redesign-sp1-navigation-shell.md` (read its Global Constraints and Execution rules first; the interface contract is `contract.md` in this folder). Spec: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` §9 step 5.

Step 5 makes the dashboard scroll with the document (no fixed-height `.mainContent`, lg min-height from `--shell-top-inset`, md icon rail kept), turns SideNav into a labelled `Dashboard` landmark with `aria-current`, Notifications (both lists) and Payouts (member sellers) items on `--surface-page` with no `!important`, adds the deep-linkable `/dashboard/notifications` page (mark-all-read optimistic on the `['notifications','list',20]` entry, Load more in steps of 20 up to the 100 cap, `keepPreviousData` so rows never flash), and replaces the only `router.back()` **call** in `src` with an explicit `/dashboard/listings` exit in EditWizard (a JSDoc comment in `page-header/index.tsx` still mentions the name — that is the rule being documented, not a call site). Every task compiles and passes on its own; the old Navbar, the step-4 AppShell and the step-2 registry are consumed unchanged, so the app keeps working at 375/768/1280 after each commit.

**Produces:** src/components/navigation/side-nav/index.tsx: default SideNav (no props) — <nav aria-label="Dashboard"> with aria-current="page" on the longest-prefix match (/dashboard exact only); member list adds Notifications (/dashboard/notifications, after Messages) and Payouts (/dashboard/payouts, seller, after Sales); shop list adds Notifications with no requiredFeature; gates on useShopPermissions().isPending; src/components/navigation/side-nav/index.tsx: export function getActiveHref(pathname: string, hrefs: readonly string[]): string | null; src/components/navigation/side-nav/index.tsx: export interface SideNavItem { href: string; label: string; icon: IconType; requiredFeature?: ShopPermissionFeature }; src/components/navigation/side-nav/side-nav.module.scss: classes sideNav, list, link ([aria-current='page'] active state), icon, label — --surface-page background, no !important, md rail min-height calc(100dvh - var(--shell-top-inset)) (step 7 makes it lg-only + sticky); src/app/(frontend)/dashboard/notifications/page.tsx: export const metadata: Metadata = { title: 'Notifications' }; export default function Page(); src/app/(frontend)/dashboard/notifications/notifications-page.tsx: export default function NotificationsPage() — 'use client', <div> root, one <h1>Notifications</h1>, limit state 20→100 in steps of NOTIFICATIONS_PAGE_SIZE, useNotifications(limit, isAuthenticated), Mark all as read (useMarkAllNotificationsRead), Load more (aria-busy while fetching), cap line 'Showing your latest 100 notifications', empty 'All caught up', ErrorState banner + Retry, sr-only 'Loading your notifications'; src/app/(frontend)/dashboard/notifications/notifications-page.module.scss: page, header, heading, markAllRead, list, footer, capNote, empty, emptyIcon, emptyHeading, emptyText, skeletonRow, skeletonCircle, skeletonBody, skeletonTitle, skeletonBodyLine; src/features/notifications/hooks/use-notifications.ts: useNotifications(limit = NOTIFICATIONS_PAGE_SIZE, enabled = true) — unchanged key notificationsListKey(clampedLimit) and queryFn, now with placeholderData: keepPreviousData; src/app/(frontend)/dashboard/dashboard.module.scss: .dashboardLayout (column; background --surface-page; row at md; min-height calc(100dvh - var(--shell-top-inset)) at lg only) and .mainContent (flex:1; min-width:0; no own scroll) — document is the only scroll container; src/features/listings/components/edit-wizard/index.tsx: handleCancel = useEditWizardStore.getState().reset() then router.push('/dashboard/listings'); no `router.back()` call sites remain in `src` (the only textual match left is a step-1 JSDoc comment in `page-header/index.tsx`); Tests: src/components/navigation/side-nav/**tests**/index.test.tsx, src/app/(frontend)/dashboard/notifications/**tests**/notifications-page.test.tsx, src/features/listings/components/edit-wizard/**tests**/index.test.tsx; Route /dashboard/notifications (deep-linkable, listed in both SideNav lists, titled 'Notifications' by DASHBOARD_TITLES, back → /dashboard once the detail TopBar ships in step 7)

**Consumes:** useIsMounted() — src/features/shared/hooks/use-is-mounted.ts (step 1); useShopPermissions(shopId).isPending — src/features/shops/hooks/use-shop-permissions.ts (step 1); useNotifications(limit, enabled) keyed notificationsListKey(limit) — src/features/notifications/hooks/use-notifications.ts (step 1); NOTIFICATIONS*PAGE_SIZE, NOTIFICATIONS_MAX, notificationsListKey, NOTIFICATIONS_LIST_KEY_PREFIX — src/features/notifications/constants.ts (step 1); useMarkAllNotificationsRead / useMarkNotificationRead with setQueriesData on the ['notifications','list'] prefix — step 1; --shell-top-inset (+ body.hasTopBar/.hasTopBarDesktop rules) — src/styles/globals.scss (step 1); --surface-page, --surface-raised, --surface-sunken, --color-surface-400/500, --color-neutral-700/900, --color-primary-500/700, --color-success-500, --spacing-*, --radius-_, --font-size-_, --font-weight-\_, --font-family-serif, --min-touch-target, --height-btn-sm, --duration-500, --easing-out, --transition-color — src/styles/variables/\*.scss; getShellConfig / DASHBOARD_TITLES / SHELL_ROUTES row for /dashboard/notifications — src/features/shell/config/routes.ts (+ **tests**/routes.test.ts) (step 2); AppShell single <main id="main-content"> and the demoted dashboard/layout.tsx <div className={styles.mainContent}> and edit-wizard <div className={styles.stepContainer}> (step 4); NotificationItem — src/features/notifications/components/notification-item/index.tsx; ErrorState — src/components/indicators/error-state/index.tsx; Button — src/components/controls/button/index.tsx (style, outline, loading → aria-busy); useAuth — src/features/auth/context.tsx; useContextStore (activeContext, reset, setState) — src/features/context/stores/context-store.ts; useMember — src/features/members/hooks/use-member.ts; getMember — src/features/members/services/member.ts; useShopsByMember — src/features/shops/hooks/use-shops.ts; getShopsByMember, getMyShopRole — src/features/shops/services/shop.ts; hasAccess — src/features/shops/utils/check-permission.ts; ShopPermissionFeature — src/features/shops/types/permissions.ts; useEditWizardStore (reset, hydrate, title, step) — src/features/listings/stores/edit-wizard-store.ts; updateListing — src/features/listings/services/listing.ts; ListingWithPhotos — src/features/listings/types/listing.ts; getNotifications, markAllAsRead, markAsRead, getUnreadCount — src/features/notifications/services/notifications.ts; Notification, NotificationsResponse — src/features/notifications/types/notification.ts; useToast — src/components/indicators/toast/context.tsx; next/navigation usePathname/useRouter; next/link Link (globally mocked to <a> in vitest.setup.mts); react-icons/hi HiOutlineBell, HiOutlineCash, HiCheckCircle; keepPreviousData — @tanstack/react-query

---

## Step 5 — Dashboard shell

Branch once, before Task 5.1: `git checkout main && git pull && git checkout -b feat/sp1-step-5-dashboard-shell`. Steps 1–4 are merged on `main`; this plan consumes their exports by contract name (`useIsMounted`, `useShopPermissions().isPending`, `useNotifications(limit, enabled)`, `notificationsListKey`, `NOTIFICATIONS_PAGE_SIZE`, `NOTIFICATIONS_MAX`, prefix-aware mark-read hooks, `--shell-top-inset`, the shell-owned `<main id="main-content">`, and the `/dashboard/notifications` registry row). Line numbers below are from `main` at `7fe1aa1`; where an earlier step rewrites a file this is called out.

Every task ends with the same hygiene line — Prettier writes first so the code blocks below never fail `format:check`:

```bash
pnpm exec prettier --write <files> && pnpm exec eslint <ts/tsx files> && pnpm exec stylelint '<scss glob>' && pnpm typecheck
```

---

### Task 5.1: Dashboard layout scrolls with the document

**Files:**

- Modify: `src/app/(frontend)/dashboard/dashboard.module.scss:1-29` (header comment, `.dashboardLayout`, `.mainContent`; lines 31–82 `.page … .shopPlaceholder` stay untouched — step 6 removes them)
- Test: none (style-only — verification commands replace the failing test)

**Interfaces:**

- Consumes: `--shell-top-inset` (`src/styles/globals.scss`, step 1: `0px` at `:root`, `calc(var(--height-nav-top) + env(safe-area-inset-top, 0px))` under `body.hasTopBar`/`.hasTopBarDesktop`), `--surface-page` (`src/styles/variables/colors.scss:88`), `@include breakpoint(md|lg)` (`src/styles/mixins/breakpoints.scss`), the shell-owned scroll container `<main id="main-content">` (`AppShell`, step 4). `src/app/(frontend)/dashboard/layout.tsx` (already `<div className={styles.mainContent}>` after step 4) is not touched.
- Produces: `.dashboardLayout` — column, `background: var(--surface-page)`, row at `md` (rail kept), `min-height: calc(100dvh - var(--shell-top-inset))` at `lg` only; `.mainContent` — `flex: 1; min-width: 0`, **no** `overflow-y`, **no** `height`. Class names unchanged.

- [ ] **Step 1: Record the current state (this is the "failing" check)**

Run: `grep -n "overflow-y\|100vh" "src/app/(frontend)/dashboard/dashboard.module.scss"`
Expected (before): three hits — `13:  min-height: 100vh;`, `24:  overflow-y: auto;`, `27:    height: 100vh;`

- [ ] **Step 2: Replace lines 1–29**

Before (lines 1–29):

```scss
@use '@/styles/mixins/breakpoints' as *;

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Dashboard Layout — responsive sidebar + main
   Mobile: no sidebar, full-width content
   Tablet (md): slim icon-only sidebar (64px)
   Desktop (lg+): full sidebar with labels (240px)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

.dashboardLayout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--color-surface-100);

  @include breakpoint(md) {
    flex-direction: row;
  }
}

.mainContent {
  flex: 1;
  min-width: 0;
  overflow-y: auto;

  @include breakpoint(md) {
    height: 100vh;
  }
}
```

After:

```scss
@use '@/styles/mixins/breakpoints' as *;

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Dashboard Layout — responsive sidebar + main
   Mobile: no sidebar, full-width content
   Tablet (md): slim icon-only rail (var(--width-sidebar-rail)) — retired in SP1 step 7
   Desktop (lg+): full sidebar with labels (var(--width-sidebar))

   The document is the only scroll container. A fixed-height,
   self-scrolling main would double-scroll under a sticky TopBar,
   so `.mainContent` no longer sets height/overflow, and the layout
   has no min-height below lg (the messages shell measures itself
   against the viewport via useAvailableHeight).
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

.dashboardLayout {
  display: flex;
  flex-direction: column;
  background: var(--surface-page);

  @include breakpoint(md) {
    flex-direction: row;
  }

  @include breakpoint(lg) {
    min-height: calc(100dvh - var(--shell-top-inset));
  }
}

.mainContent {
  flex: 1;
  min-width: 0;
}
```

- [ ] **Step 3: Verify the invariant**

Run: `grep -n "overflow-y\|100vh\|color-surface-100" "src/app/(frontend)/dashboard/dashboard.module.scss"`
Expected: no output (exit code 1)

Run: `grep -n "shell-top-inset\|surface-page" "src/app/(frontend)/dashboard/dashboard.module.scss"`
Expected: two hits (`background: var(--surface-page);` and `min-height: calc(100dvh - var(--shell-top-inset));`)

- [ ] **Step 4: Browser sanity (dev server running, signed in)**

`/ui-test` assertions:

- 1280×800 `/dashboard/account`: `window.scrollTo(0, 400); window.scrollY > 0` (the document scrolls, not a nested box).
- 375×812 `/dashboard/messages`: `document.documentElement.scrollHeight === window.innerHeight`.

- [ ] **Step 5: Format + lint**

Run: `pnpm exec prettier --write "src/app/(frontend)/dashboard/dashboard.module.scss" && pnpm exec stylelint "src/app/(frontend)/dashboard/dashboard.module.scss" && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/dashboard/dashboard.module.scss"
git commit -m "style(dashboard): scroll with the document and size the lg row from --shell-top-inset

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5.2: SideNav — `Dashboard` landmark, `aria-current`, Notifications + Payouts items

**Files:**

- Create: `src/components/navigation/side-nav/__tests__/index.test.tsx`
- Modify: `src/components/navigation/side-nav/index.tsx:1-169` (whole file replaced)
- Test: `src/components/navigation/side-nav/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useIsMounted()` → `boolean` (`@/features/shared/hooks/use-is-mounted`, step 1); `useShopPermissions(shopId)` → `{ permissions: ShopPermissions; role; isLoading; isPending }` (`@/features/shops/hooks/use-shop-permissions`, `isPending` from step 1); `hasAccess(permissions, feature)` (`@/features/shops/utils/check-permission:21`); `useContextStore.use.activeContext()` (`@/features/context/stores/context-store`); `useAuth()` → `{ user, isAuthenticated, isLoading }` (`@/features/auth/context`); `useMember(userId, enabled)` (`@/features/members/hooks/use-member:11`); `useShopsByMember(memberId, enabled)` (`@/features/shops/hooks/use-shops:44`); `usePathname` (`next/navigation`); `Link` (`next/link`); icons from `react-icons/hi` (`HiOutlineBell`, `HiOutlineCash` exist in that set). Services mocked in the test: `getMember` (`@/features/members/services/member:8`), `getShopsByMember` + `getMyShopRole` (`@/features/shops/services/shop:50,150`).
- Produces (`src/components/navigation/side-nav/index.tsx`): `export default function SideNav(): JSX.Element` (no props); `export interface SideNavItem { href: string; label: string; icon: IconType; requiredFeature?: ShopPermissionFeature }`; `export function getActiveHref(pathname: string, hrefs: readonly string[]): string | null` (longest-prefix match; `/dashboard` matches exactly only). Markup: `<nav aria-label="Dashboard" className={styles.sideNav}><ul className={styles.list}><li><Link className={styles.link} aria-current="page"?><span className={styles.icon} aria-hidden="true"><Icon/></span><span className={styles.label}>{label}</span></Link></li>…`. Member items in order: Dashboard `/dashboard`, Account `/dashboard/account`, Messages `/dashboard/messages`, Notifications `/dashboard/notifications`, Watchlist `/dashboard/watchlist`, Following `/dashboard/following`, Orders `/dashboard/orders`, [seller] Listings `/dashboard/listings`, Sales `/dashboard/sales`, Payouts `/dashboard/payouts`, [!hasShops] Create a Shop `/dashboard/shop/create`. Shop items: Dashboard, Messages (`messaging`), Notifications (no gate), Listings (`listings`), Sales (`listings`, unchanged — launch checklist), Roles & Permissions (`members`), Shop Settings (`shop_settings`). Class names used by Task 5.3: `sideNav`, `list`, `link`, `icon`, `label`.

- [ ] **Step 1: Write the failing test**

`src/components/navigation/side-nav/__tests__/index.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import SideNav, { getActiveHref } from '../index';

// Mutable auth state so each test can pick the guest or signed-in path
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
  pathname: '/dashboard',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

// Services are mocked (not the hooks) so the real Tanstack hooks run behind a fresh client
const getMember = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));

const getShopsByMember = vi.hoisted(() => vi.fn());
const getMyShopRole = vi.hoisted(() => vi.fn());
vi.mock('@/features/shops/services/shop', () => ({ getShopsByMember, getMyShopRole }));

const MEMBER = { id: 'user-1', first_name: 'Alex', last_name: 'H', is_seller: false };

const STAFF_ROLE = {
  shop_roles: {
    name: 'Staff',
    slug: 'staff',
    permissions: {
      listings: 'view',
      pricing: 'none',
      orders: 'none',
      messaging: 'none',
      shop_settings: 'none',
      members: 'none',
    },
  },
};

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

function renderSideNav() {
  return render(<SideNav />, { wrapper: createWrapper() });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  nav.pathname = '/dashboard';
  useContextStore.getState().reset();
  getMember.mockResolvedValue(MEMBER);
  getShopsByMember.mockResolvedValue([]);
  getMyShopRole.mockResolvedValue(null);
});

describe('getActiveHref', () => {
  it('matches the hub root exactly and never as a prefix', () => {
    const hrefs = ['/dashboard', '/dashboard/orders'];
    expect(getActiveHref('/dashboard', hrefs)).toBe('/dashboard');
    expect(getActiveHref('/dashboard/orders', hrefs)).toBe('/dashboard/orders');
    expect(getActiveHref('/dashboard/payouts', hrefs)).toBeNull();
  });

  it('prefers the longest matching prefix', () => {
    const hrefs = ['/dashboard/account', '/dashboard/account/blocked-members'];
    expect(getActiveHref('/dashboard/account/blocked-members', hrefs)).toBe(
      '/dashboard/account/blocked-members',
    );
    expect(getActiveHref('/dashboard/account', hrefs)).toBe('/dashboard/account');
  });

  it('treats nested routes as their parent item', () => {
    expect(getActiveHref('/dashboard/messages/thread-1', ['/dashboard/messages'])).toBe(
      '/dashboard/messages',
    );
    expect(getActiveHref('/dashboard/listings/abc/edit', ['/dashboard/listings'])).toBe(
      '/dashboard/listings',
    );
  });
});

describe('SideNav — landmark and current page', () => {
  it('renders a navigation landmark named Dashboard', () => {
    renderSideNav();
    expect(screen.getByRole('navigation', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('marks the current page with aria-current="page"', () => {
    nav.pathname = '/dashboard/orders';
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('keeps the parent item current on a nested route', () => {
    nav.pathname = '/dashboard/messages/thread-1';
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('marks only the hub root on /dashboard', () => {
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(document.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });
});

describe('SideNav — member context', () => {
  it('lists Notifications for members', () => {
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/dashboard/notifications',
    );
  });

  it('offers Create a Shop once shops resolve empty, and hides seller items for a non-seller', async () => {
    renderSideNav();
    expect(await screen.findByRole('link', { name: 'Create a Shop' })).toHaveAttribute(
      'href',
      '/dashboard/shop/create',
    );
    expect(screen.queryByRole('link', { name: 'Listings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sales' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Payouts' })).not.toBeInTheDocument();
  });

  it('shows Listings, Sales and Payouts for a seller', async () => {
    getMember.mockResolvedValue({ ...MEMBER, is_seller: true });
    renderSideNav();
    expect(await screen.findByRole('link', { name: 'Payouts' })).toHaveAttribute(
      'href',
      '/dashboard/payouts',
    );
    expect(screen.getByRole('link', { name: 'Listings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sales' })).toBeInTheDocument();
  });

  it('hides Create a Shop while shops are loading and when the member has one', async () => {
    getShopsByMember.mockResolvedValue([{ id: 'shop-1', shop_name: 'Reel Deals' }]);
    renderSideNav();
    expect(screen.queryByRole('link', { name: 'Create a Shop' })).not.toBeInTheDocument();
    await waitFor(() => expect(getShopsByMember).toHaveBeenCalledWith('user-1'));
    expect(screen.queryByRole('link', { name: 'Create a Shop' })).not.toBeInTheDocument();
  });
});

describe('SideNav — shop context', () => {
  beforeEach(() => {
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });
  });

  it('shows every shop item while permissions are pending', () => {
    getMyShopRole.mockReturnValue(new Promise(() => {}));
    renderSideNav();
    expect(screen.getByRole('link', { name: 'Shop Settings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Roles & Permissions' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('gates items by permission once the role resolves, keeping Notifications ungated', async () => {
    getMyShopRole.mockResolvedValue(STAFF_ROLE);
    renderSideNav();
    await waitFor(() => expect(getMyShopRole).toHaveBeenCalledWith('shop-1'));
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Shop Settings' })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('link', { name: 'Messages' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Roles & Permissions' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Listings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/dashboard/notifications',
    );
    expect(screen.queryByRole('link', { name: 'Payouts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create a Shop' })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/navigation/side-nav`
Expected: FAIL — `SyntaxError: The requested module '../index' does not provide an export named 'getActiveHref'` (or, once that resolves, `Unable to find an accessible element with the role "navigation" and name "Dashboard"`).

- [ ] **Step 3: Write minimal implementation**

Replace the whole of `src/components/navigation/side-nav/index.tsx` with:

```tsx
'use client';

import type { IconType } from 'react-icons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  HiOutlineBell,
  HiOutlineCash,
  HiOutlineChatAlt2,
  HiOutlineClipboardList,
  HiOutlineCog,
  HiOutlineCurrencyDollar,
  HiOutlineEye,
  HiOutlineHeart,
  HiOutlineHome,
  HiOutlinePlusCircle,
  HiOutlineShieldCheck,
  HiOutlineShoppingBag,
  HiOutlineUserCircle,
} from 'react-icons/hi';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { useShopsByMember } from '@/features/shops/hooks/use-shops';
import type { ShopPermissionFeature } from '@/features/shops/types/permissions';
import { hasAccess } from '@/features/shops/utils/check-permission';
import styles from './side-nav.module.scss';

export interface SideNavItem {
  href: string;
  label: string;
  icon: IconType;
  requiredFeature?: ShopPermissionFeature;
}

const SHOP_NAV_ITEMS: readonly SideNavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: HiOutlineHome },
  {
    href: '/dashboard/messages',
    label: 'Messages',
    icon: HiOutlineChatAlt2,
    requiredFeature: 'messaging',
  },
  // Notifications are per-user, so no shop permission gates them
  { href: '/dashboard/notifications', label: 'Notifications', icon: HiOutlineBell },
  {
    href: '/dashboard/listings',
    label: 'Listings',
    icon: HiOutlineShoppingBag,
    requiredFeature: 'listings',
  },
  {
    href: '/dashboard/sales',
    label: 'Sales',
    icon: HiOutlineCurrencyDollar,
    requiredFeature: 'listings',
  },
  {
    href: '/dashboard/shop/roles',
    label: 'Roles & Permissions',
    icon: HiOutlineShieldCheck,
    requiredFeature: 'members',
  },
  {
    href: '/dashboard/shop/settings',
    label: 'Shop Settings',
    icon: HiOutlineCog,
    requiredFeature: 'shop_settings',
  },
];

function getMemberNavItems({
  isSeller,
  hasShops,
}: {
  isSeller: boolean;
  hasShops: boolean;
}): SideNavItem[] {
  return [
    { href: '/dashboard', label: 'Dashboard', icon: HiOutlineHome },
    { href: '/dashboard/account', label: 'Account', icon: HiOutlineUserCircle },
    { href: '/dashboard/messages', label: 'Messages', icon: HiOutlineChatAlt2 },
    { href: '/dashboard/notifications', label: 'Notifications', icon: HiOutlineBell },
    { href: '/dashboard/watchlist', label: 'Watchlist', icon: HiOutlineEye },
    { href: '/dashboard/following', label: 'Following', icon: HiOutlineHeart },
    { href: '/dashboard/orders', label: 'Orders', icon: HiOutlineClipboardList },
    ...(isSeller
      ? [
          { href: '/dashboard/listings', label: 'Listings', icon: HiOutlineShoppingBag },
          { href: '/dashboard/sales', label: 'Sales', icon: HiOutlineCurrencyDollar },
          { href: '/dashboard/payouts', label: 'Payouts', icon: HiOutlineCash },
        ]
      : []),
    ...(hasShops
      ? []
      : [{ href: '/dashboard/shop/create', label: 'Create a Shop', icon: HiOutlinePlusCircle }]),
  ];
}

/**
 * Longest-prefix match for `aria-current`. The hub root `/dashboard` only matches
 * exactly — otherwise it would read as "current" on every sub-page.
 */
export function getActiveHref(pathname: string, hrefs: readonly string[]): string | null {
  let best: string | null = null;
  for (const href of hrefs) {
    const matches =
      href === '/dashboard'
        ? pathname === '/dashboard'
        : pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (best === null || href.length > best.length)) {
      best = href;
    }
  }
  return best;
}

export default function SideNav() {
  const mounted = useIsMounted();
  const pathname = usePathname();
  const activeContext = useContextStore.use.activeContext();
  const { user } = useAuth();
  const { data: member } = useMember(user?.id ?? '', !!user);
  const { data: shops, isLoading: shopsLoading } = useShopsByMember(user?.id ?? '', !!user);
  // Loading counts as "has shops" so the Create a Shop item never flashes in
  const hasShops = shopsLoading || (shops?.length ?? 0) > 0;
  const isSeller = member?.is_seller ?? false;

  const isShopContext = mounted && activeContext.type === 'shop';
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  // Gate on isPending (data not yet resolved), never isLoading — see use-shop-permissions
  const { permissions, isPending: permissionsPending } = useShopPermissions(shopId);

  const items = isShopContext
    ? SHOP_NAV_ITEMS.filter(
        (item) =>
          permissionsPending ||
          !item.requiredFeature ||
          hasAccess(permissions, item.requiredFeature),
      )
    : getMemberNavItems({ isSeller, hasShops });

  const activeHref = getActiveHref(
    pathname,
    items.map((item) => item.href),
  );

  return (
    <nav aria-label="Dashboard" className={styles.sideNav}>
      <ul className={styles.list}>
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === activeHref;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={styles.link}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className={styles.icon} aria-hidden="true">
                  <Icon />
                </span>
                <span className={styles.label}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/navigation/side-nav`
Expected: PASS (12 tests)

- [ ] **Step 5: Format + lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/components/navigation/side-nav && pnpm exec eslint src/components/navigation/side-nav && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/components/navigation/side-nav/index.tsx src/components/navigation/side-nav/__tests__/index.test.tsx
git commit -m "feat(side-nav): Dashboard landmark, aria-current, Notifications and Payouts items

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5.3: SideNav styles on `--surface-page`, no `!important`, active state

**Files:**

- Modify: `src/components/navigation/side-nav/side-nav.module.scss:1-111` (whole file replaced — the old `ul`/`li`/`a` selectors no longer match Task 5.2's markup)
- Test: none (style-only — verification commands below)

**Interfaces:**

- Consumes: class names from Task 5.2 (`sideNav`, `list`, `link`, `icon`, `label`, plus the `[aria-current='page']` attribute); tokens `--surface-page`, `--surface-raised`, `--color-surface-500`, `--color-neutral-700`, `--color-primary-500`, `--spacing-100/200/300/400/600`, `--radius-300`, `--font-size-500`, `--font-weight-500/600`, `--min-touch-target`, `--transition-color`, `--shell-top-inset`, `--width-sidebar-rail`, `--width-sidebar`, `--focus-ring-offset`.
- Produces: hidden below `md`; `var(--width-sidebar-rail)` icon rail at `md` (labels visually hidden, still in the a11y tree); `var(--width-sidebar)` labelled sidebar at `lg`; active row `color: --color-primary-500; background: --surface-raised; font-weight 600`; 44px rows; `:focus-visible` ring kept; no `!important`, no raw colours.

- [ ] **Step 1: Record the current state**

Run: `grep -c '!important' src/components/navigation/side-nav/side-nav.module.scss`
Expected (before): `3` — two declarations (lines 55, 73) plus the explanatory comment on line 49; `grep -c` counts matching lines, not occurrences

- [ ] **Step 2: Replace the whole file**

```scss
@use '@/styles/mixins/breakpoints' as *;

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   SideNav — dashboard navigation on the page surface
   Mobile: hidden (content only)
   Tablet (md): slim var(--width-sidebar-rail) icon-only rail (retired in SP1 step 7)
   Desktop (lg+): full var(--width-sidebar) sidebar with labels
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

.sideNav {
  display: none;

  @include breakpoint(md) {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    width: var(--width-sidebar-rail);
    min-height: calc(100dvh - var(--shell-top-inset));
    padding: var(--spacing-600) var(--spacing-200);
    background: var(--surface-page);
    border-right: 1px solid var(--color-surface-500);
  }

  @include breakpoint(lg) {
    width: var(--width-sidebar);
    padding: var(--spacing-600) var(--spacing-300);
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
  justify-content: center;
  gap: var(--spacing-300);
  min-height: var(--min-touch-target);
  padding: var(--spacing-300);
  border-radius: var(--radius-300);
  color: var(--color-neutral-700);
  font-size: var(--font-size-500);
  font-weight: var(--font-weight-500);
  text-decoration: none;
  transition: var(--transition-color);

  @include breakpoint(lg) {
    justify-content: flex-start;
    padding: var(--spacing-300) var(--spacing-400);
  }

  &:hover {
    color: var(--color-primary-500);
    background: var(--surface-raised);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }

  &[aria-current='page'] {
    color: var(--color-primary-500);
    background: var(--surface-raised);
    font-weight: var(--font-weight-600);
  }
}

.icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--spacing-600);
  height: var(--spacing-600);
  color: var(--color-primary-500);

  svg {
    width: 100%;
    height: 100%;
  }
}

/* Label: visually hidden on the icon rail (base = md, the nav is display:none below),
   visible from lg. Stays in the accessibility tree at every width. */
.label {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;

  @include breakpoint(lg) {
    position: static;
    width: auto;
    height: auto;
    margin: 0;
    overflow: visible;
    clip-path: none;
    white-space: normal;
  }
}

@media (prefers-reduced-motion: reduce) {
  .link {
    transition: none;
  }
}
```

- [ ] **Step 3: Verify the invariants**

Run: `grep -c '!important' src/components/navigation/side-nav/side-nav.module.scss`
Expected: `0`

Run: `grep -n "#[0-9a-fA-F]\{3,6\}\|color-surface-100\|100vh\|font-size: 0" src/components/navigation/side-nav/side-nav.module.scss`
Expected: no output

Run: `pnpm vitest run src/components/navigation/side-nav`
Expected: PASS (markup unchanged; styles only)

- [ ] **Step 4: Browser sanity**

`/ui-test` at 768×1024 and 1280×800 on `/dashboard/orders` (signed in): `nav[aria-label="Dashboard"]` is visible; the `a[aria-current="page"]` row has a different `background-color` from its siblings (`getComputedStyle`); at 768 every link's `getBoundingClientRect().height >= 44` and the label text is not visible (`getComputedStyle(label).position === 'absolute'`); at 1280 labels are visible.

- [ ] **Step 5: Format + lint**

Run: `pnpm exec prettier --write src/components/navigation/side-nav/side-nav.module.scss && pnpm exec stylelint 'src/components/navigation/side-nav/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/components/navigation/side-nav/side-nav.module.scss
git commit -m "style(side-nav): move to --surface-page tokens, active row state, drop !important

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5.4: Confirm the registry titles `/dashboard/notifications` (precondition for the new page)

**Files:**

- Modify (only if the guard below finds the case missing): `src/features/shell/config/__tests__/routes.test.ts` (append one `it`)
- Test: `src/features/shell/config/__tests__/routes.test.ts`

**Interfaces:**

- Consumes: `getShellConfig(pathname): ShellConfig`, `DASHBOARD_TITLES`, `SHELL_ROUTES` (`@/features/shell/config/routes`, step 2 — contract §3.9: exact row `/dashboard/notifications` → `{ activeTab: null, bottomBar: true, topBar: 'detail', topBarDesktop: 'brand' }`, title `'Notifications'`, `backHref` defaults to `'/dashboard'`, `backLabel` to `'Back to account'`).
- Produces: nothing new — a verified guarantee that the page shipped in Task 5.5 gets its detail-bar title and back link when the TopBar lands in step 7.

- [ ] **Step 1: Check the registry source**

Run: `grep -n "/dashboard/notifications" src/features/shell/config/routes.ts`
Expected: at least two hits — the `DASHBOARD_TITLES` entry `'/dashboard/notifications': 'Notifications',` and a `SHELL_ROUTES` row with `match: { exact: '/dashboard/notifications' }`. If either hit is missing, step 2 shipped incomplete: add the missing line exactly as contract §3.9 lists it (title entry after `'/dashboard/following': 'Following',`; route row `{ match: { exact: '/dashboard/notifications' }, specificity: 100, config: { activeTab: null, bottomBar: true, topBar: 'detail', topBarDesktop: 'brand' } }` after the `/dashboard/following` row) and continue.

- [ ] **Step 2: Check the table test covers the row**

Run: `grep -c "/dashboard/notifications" src/features/shell/config/__tests__/routes.test.ts`
Expected: `1` or more. If `0`, append this case inside the file's top-level `describe` (the file already imports `getShellConfig`):

```ts
it('titles the notifications page and sends its back link to the hub', () => {
  expect(getShellConfig('/dashboard/notifications')).toEqual({
    activeTab: null,
    bottomBar: true,
    topBar: 'detail',
    topBarDesktop: 'brand',
    detailTitle: 'Notifications',
    backHref: '/dashboard',
    backLabel: 'Back to account',
  });
});
```

- [ ] **Step 3: Run the registry test**

Run: `pnpm vitest run src/features/shell/config`
Expected: PASS

- [ ] **Step 4: Format + lint (only if a file changed)**

Run: `pnpm exec prettier --write src/features/shell/config && pnpm exec eslint src/features/shell/config && pnpm typecheck`
Expected: clean

- [ ] **Step 5: Commit (only if a file changed)**

```bash
git add src/features/shell/config
git commit -m "test(shell): assert the /dashboard/notifications registry row

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5.5: `/dashboard/notifications` page — list, loading, empty, error, mark all as read

**Files:**

- Create: `src/app/(frontend)/dashboard/notifications/page.tsx`
- Create: `src/app/(frontend)/dashboard/notifications/notifications-page.tsx`
- Create: `src/app/(frontend)/dashboard/notifications/notifications-page.module.scss`
- Create: `src/app/(frontend)/dashboard/notifications/__tests__/notifications-page.test.tsx`
- Test: `src/app/(frontend)/dashboard/notifications/__tests__/notifications-page.test.tsx`

**Interfaces:**

- Consumes: `useNotifications(limit = NOTIFICATIONS_PAGE_SIZE, enabled = true): UseQueryResult<NotificationsResponse>` keyed `notificationsListKey(limit)` (`@/features/notifications/hooks/use-notifications`, step 1); `useMarkAllNotificationsRead()` — optimistic `setQueriesData` on prefix `['notifications','list']` (step 1); `NOTIFICATIONS_PAGE_SIZE = 20`, `NOTIFICATIONS_MAX = 100`, `notificationsListKey(limit)` (`@/features/notifications/constants`, step 1); `NotificationItem` (`@/features/notifications/components/notification-item` — `<button aria-label="{label} notification: {title}. Read|Unread">`, marks read + `router.push(link)` on click); `ErrorState` (`@/components/indicators/error-state` — `variant: 'banner'`, `message`, `action: { label, onClick }`, renders `role="alert"`); `useAuth()`; `NotificationsResponse`, `Notification` (`@/features/notifications/types/notification`); services mocked in the test: `getNotifications`, `markAllAsRead`, `markAsRead`, `getUnreadCount` (`@/features/notifications/services/notifications`).
- Produces: route `/dashboard/notifications`; `src/app/(frontend)/dashboard/notifications/page.tsx` → `export const metadata: Metadata = { title: 'Notifications' }`, `export default function Page()`; `notifications-page.tsx` → `export default function NotificationsPage(): JSX.Element` (`'use client'`, `<div>` root, one `<h1>Notifications</h1>`, no `<main>`); copy: `Loading your notifications` (sr-only inside `role="status" aria-busy="true"`), `All caught up` (`<h2>`), error `Something went wrong loading your notifications` + `Retry`, `Mark all as read` button (`aria-busy` while pending, hidden when nothing is unread). SCSS classes (also used by Task 5.6): `page`, `header`, `heading`, `markAllRead`, `list`, `footer`, `capNote`, `empty`, `emptyIcon`, `emptyHeading`, `emptyText`, `skeletonRow`, `skeletonCircle`, `skeletonBody`, `skeletonTitle`, `skeletonBodyLine`.

- [ ] **Step 1: Write the failing test**

`src/app/(frontend)/dashboard/notifications/__tests__/notifications-page.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type {
  Notification,
  NotificationsResponse,
} from '@/features/notifications/types/notification';
import { NOTIFICATIONS_PAGE_SIZE, notificationsListKey } from '@/features/notifications/constants';
import NotificationsPage from '../notifications-page';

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
  pathname: '/dashboard/notifications',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

// Services mocked, hooks real — the optimistic cache writes are what we assert on
const getNotifications = vi.hoisted(() => vi.fn());
const markAllAsRead = vi.hoisted(() => vi.fn());
const markAsRead = vi.hoisted(() => vi.fn());
const getUnreadCount = vi.hoisted(() => vi.fn());

vi.mock('@/features/notifications/services/notifications', () => ({
  getNotifications,
  markAllAsRead,
  markAsRead,
  getUnreadCount,
}));

function makeNotification(i: number, overrides: Partial<Notification> = {}): Notification {
  return {
    id: `n-${i}`,
    user_id: 'user-1',
    type: 'new_message',
    title: `Notification ${i}`,
    body: 'Body text',
    data: null,
    link: null,
    is_read: false,
    created_at: new Date(Date.now() - i * 60_000).toISOString(),
    ...overrides,
  };
}

function makeResponse(count: number, total: number): NotificationsResponse {
  return {
    notifications: Array.from({ length: count }, (_, i) => makeNotification(i + 1)),
    total,
  };
}

const ROW = { name: /notification:/i };

let queryClient: QueryClient;

function renderPage() {
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return render(<NotificationsPage />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = { id: 'user-1' };
  authState.isLoading = false;
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  getNotifications.mockImplementation((limit: number) =>
    Promise.resolve(makeResponse(Math.min(limit, 5), 5)),
  );
  markAllAsRead.mockResolvedValue({ success: true });
  markAsRead.mockResolvedValue({ success: true });
  getUnreadCount.mockResolvedValue({ count: 0 });
});

describe('NotificationsPage — list', () => {
  it('renders one h1, the first page of rows and no main landmark', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Notifications' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(5));
    expect(getNotifications.mock.calls[0]?.[0]).toBe(NOTIFICATIONS_PAGE_SIZE);
    expect(document.querySelector('main')).toBeNull();
  });

  it('announces loading before the first page arrives', () => {
    getNotifications.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading your notifications');
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the empty state and no Mark all as read when there is nothing', async () => {
    getNotifications.mockResolvedValue({ notifications: [], total: 0 });
    renderPage();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'All caught up' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument();
  });

  it('shows an error banner whose Retry refetches', async () => {
    getNotifications.mockRejectedValueOnce(new Error('boom'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong/i);
    getNotifications.mockResolvedValue(makeResponse(2, 2));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(2));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('NotificationsPage — mark all as read', () => {
  it('marks every row read in the list cache before the request resolves', async () => {
    markAllAsRead.mockReturnValue(new Promise(() => {}));
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(5));

    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }));

    await waitFor(() => {
      const entry = queryClient.getQueryData<NotificationsResponse>(
        notificationsListKey(NOTIFICATIONS_PAGE_SIZE),
      );
      expect(entry?.notifications.every((n) => n.is_read)).toBe(true);
    });
    expect(screen.getAllByRole('button', { name: /\. Read$/ })).toHaveLength(5);
    expect(markAllAsRead).toHaveBeenCalledTimes(1);
  });

  it('hides Mark all as read when every row is already read', async () => {
    getNotifications.mockResolvedValue({
      notifications: [makeNotification(1, { is_read: true })],
      total: 1,
    });
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run "src/app/(frontend)/dashboard/notifications"`
Expected: FAIL — `Failed to load url ../notifications-page` (module does not exist yet).

- [ ] **Step 3: Write minimal implementation**

`src/app/(frontend)/dashboard/notifications/page.tsx`:

```tsx
import type { Metadata } from 'next';
import NotificationsPage from './notifications-page';

export const metadata: Metadata = { title: 'Notifications' };

export default function Page() {
  return <NotificationsPage />;
}
```

`src/app/(frontend)/dashboard/notifications/notifications-page.tsx`:

```tsx
'use client';

import { useState } from 'react';
import { HiCheckCircle } from 'react-icons/hi';
import ErrorState from '@/components/indicators/error-state';
import { useAuth } from '@/features/auth/context';
import NotificationItem from '@/features/notifications/components/notification-item';
import { NOTIFICATIONS_PAGE_SIZE } from '@/features/notifications/constants';
import { useMarkAllNotificationsRead } from '@/features/notifications/hooks/use-mark-all-notifications-read';
import { useNotifications } from '@/features/notifications/hooks/use-notifications';
import styles from './notifications-page.module.scss';

const SKELETON_ROWS = 6;

export default function NotificationsPage() {
  const { isAuthenticated } = useAuth();
  // Grows by NOTIFICATIONS_PAGE_SIZE per "Load more" (Task 5.6); each value is its own cache entry
  const [limit] = useState(NOTIFICATIONS_PAGE_SIZE);
  const { data, isPending, isError, refetch } = useNotifications(limit, isAuthenticated);
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = data?.notifications ?? [];
  const hasUnread = notifications.some((n) => !n.is_read);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.heading}>Notifications</h1>
        {hasUnread && (
          <button
            type="button"
            className={styles.markAllRead}
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
            aria-busy={markAllRead.isPending}
          >
            Mark all as read
          </button>
        )}
      </div>

      {isError ? (
        <ErrorState
          variant="banner"
          message="Something went wrong loading your notifications"
          action={{ label: 'Retry', onClick: () => refetch() }}
        />
      ) : isPending ? (
        <div className={styles.list} role="status" aria-busy="true">
          <span className="sr-only">Loading your notifications</span>
          {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
            <div key={i} className={styles.skeletonRow} aria-hidden="true">
              <span className={styles.skeletonCircle} />
              <span className={styles.skeletonBody}>
                <span className={styles.skeletonTitle} />
                <span className={styles.skeletonBodyLine} />
              </span>
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className={styles.empty}>
          <HiCheckCircle className={styles.emptyIcon} aria-hidden="true" />
          <h2 className={styles.emptyHeading}>All caught up</h2>
          <p className={styles.emptyText}>
            New activity on your listings, offers and orders will show up here.
          </p>
        </div>
      ) : (
        <ul className={styles.list}>
          {notifications.map((notification) => (
            <li key={notification.id}>
              <NotificationItem notification={notification} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

`src/app/(frontend)/dashboard/notifications/notifications-page.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Notifications page — single column on the page surface
   Gutters: 16 → 24 (md) → 32 (lg); list is a raised card
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */

.page {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-500);
  width: 100%;
  max-width: var(--width-column);
  padding: var(--spacing-600) var(--spacing-400);

  @include breakpoint(md) {
    padding: var(--spacing-700) var(--spacing-600);
  }

  @include breakpoint(lg) {
    padding: var(--spacing-700);
  }
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-300);
}

.heading {
  margin: 0;
  color: var(--color-neutral-900);
  font-size: var(--font-size-1000);
  font-weight: var(--font-weight-700);

  @include breakpoint(md) {
    font-size: var(--font-size-1100);
  }
}

.markAllRead {
  display: inline-flex;
  align-items: center;
  min-height: var(--min-touch-target);
  padding: var(--spacing-100) var(--spacing-200);
  border: none;
  border-radius: var(--radius-200);
  background: none;
  color: var(--color-primary-500);
  font-size: var(--font-size-500);
  font-weight: var(--font-weight-600);
  cursor: pointer;

  &:hover {
    color: var(--color-primary-700);
    background: var(--surface-raised);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.list {
  margin: 0;
  padding: var(--spacing-100);
  list-style: none;
  background: var(--surface-raised);
  border: 1px solid var(--color-surface-500);
  border-radius: var(--radius-500);

  > li + li {
    border-top: 1px solid var(--color-surface-400);
  }
}

.footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-300);
}

.capNote {
  margin: 0;
  color: var(--color-neutral-700);
  font-size: var(--font-size-500);
  text-align: center;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-300);
  padding: var(--spacing-1000) var(--spacing-400);
  background: var(--surface-raised);
  border-radius: var(--radius-500);
  text-align: center;
}

.emptyIcon {
  width: var(--spacing-900);
  height: var(--spacing-900);
  color: var(--color-success-500);
}

.emptyHeading {
  margin: 0;
  color: var(--color-neutral-900);
  font-family: var(--font-family-serif);
  font-size: var(--font-size-1100);
  font-weight: var(--font-weight-400);
}

.emptyText {
  max-width: 36ch;
  margin: 0;
  color: var(--color-neutral-700);
  font-size: var(--font-size-600);
}

/* Skeleton — same footprint as a NotificationItem row */
.skeletonRow {
  display: flex;
  align-items: flex-start;
  gap: var(--spacing-300);
  padding: var(--spacing-300) var(--spacing-400);
}

.skeletonCircle {
  flex-shrink: 0;
  width: var(--height-btn-sm);
  height: var(--height-btn-sm);
  border-radius: var(--radius-circle);
  background: var(--surface-sunken);
  animation: pulse var(--duration-500) var(--easing-out) infinite alternate;
}

.skeletonBody {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--spacing-200);
  padding-top: var(--spacing-100);
}

.skeletonTitle,
.skeletonBodyLine {
  display: block;
  height: var(--spacing-300);
  border-radius: var(--radius-200);
  background: var(--surface-sunken);
  animation: pulse var(--duration-500) var(--easing-out) infinite alternate;
}

.skeletonTitle {
  width: 60%;
}

.skeletonBodyLine {
  width: 90%;
}

@keyframes pulse {
  from {
    opacity: 1;
  }

  to {
    opacity: 0.45;
  }
}

@media (prefers-reduced-motion: reduce) {
  .skeletonCircle,
  .skeletonTitle,
  .skeletonBodyLine {
    animation: none;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run "src/app/(frontend)/dashboard/notifications"`
Expected: PASS (6 tests)

- [ ] **Step 5: Format + lint + typecheck the touched files**

Run: `pnpm exec prettier --write "src/app/(frontend)/dashboard/notifications" && pnpm exec eslint "src/app/(frontend)/dashboard/notifications" && pnpm exec stylelint "src/app/(frontend)/dashboard/notifications/*.scss" && pnpm typecheck`
Expected: clean (the unused `setLimit` is avoided by destructuring only `[limit]`; Task 5.6 adds the setter)

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/dashboard/notifications"
git commit -m "feat(notifications): add /dashboard/notifications page with optimistic mark-all-read

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5.6: Notifications page — Load more in steps of 20 up to the 100 cap

**Files:**

- Modify: `src/app/(frontend)/dashboard/notifications/notifications-page.tsx` (created in Task 5.5 — three exact edits below)
- Modify: `src/features/notifications/hooks/use-notifications.ts` (`main` L1–9 today; step 1 rewrites this file to `useNotifications(limit, enabled)` — apply the edit to the step-1 version: add `keepPreviousData`)
- Modify: `src/app/(frontend)/dashboard/notifications/__tests__/notifications-page.test.tsx` (append one `describe`)
- Test: `src/app/(frontend)/dashboard/notifications/__tests__/notifications-page.test.tsx`

**Interfaces:**

- Consumes: `NOTIFICATIONS_MAX = 100`, `NOTIFICATIONS_PAGE_SIZE = 20`, `notificationsListKey(limit)` (step 1); `Button` (`@/components/controls/button` — `style`, `outline`, `loading` → renders `aria-busy` + `disabled`); `keepPreviousData` (`@tanstack/react-query`).
- Produces: `useNotifications(limit?, enabled?)` with `placeholderData: keepPreviousData` — the page's growing `limit` keeps the previous list visible while the larger page loads ("Load more" appends without a skeleton flash); the hub's fixed-limit call (`NOTIFICATIONS_PAGE_SIZE`) is unaffected. The contract signature, `notificationsListKey(limit)` key and `queryFn` stay exactly as step 1 wrote them. Page copy `Load more` (`aria-busy="true"` while fetching) and `Showing your latest 100 notifications`; `limit` grows `20 → 40 → 60 → 80 → 100` and never beyond.

- [ ] **Step 1: Write the failing tests**

Append to `src/app/(frontend)/dashboard/notifications/__tests__/notifications-page.test.tsx` (after the last `describe`), and add `NOTIFICATIONS_MAX` to the existing constants import:

```tsx
import {
  NOTIFICATIONS_MAX,
  NOTIFICATIONS_PAGE_SIZE,
  notificationsListKey,
} from '@/features/notifications/constants';
```

```tsx
describe('NotificationsPage — load more', () => {
  const LARGE_TOTAL = 150;

  beforeEach(() => {
    getNotifications.mockImplementation((limit: number) =>
      Promise.resolve(makeResponse(Math.min(limit, LARGE_TOTAL), LARGE_TOTAL)),
    );
  });

  it('requests the next page size, appends the rows and fills the larger cache entry', async () => {
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(20));

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    await waitFor(() => expect(getNotifications.mock.lastCall?.[0]).toBe(40));
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(40));
    expect(queryClient.getQueryData(notificationsListKey(40))).toBeDefined();
  });

  it('keeps the current rows on screen while the next page loads', async () => {
    let resolveNext!: (value: NotificationsResponse) => void;
    getNotifications.mockResolvedValueOnce(makeResponse(20, LARGE_TOTAL)).mockReturnValueOnce(
      new Promise<NotificationsResponse>((resolve) => {
        resolveNext = resolve;
      }),
    );
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(20));

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Load more' })).toHaveAttribute(
        'aria-busy',
        'true',
      ),
    );
    expect(screen.getAllByRole('button', ROW)).toHaveLength(20);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    resolveNext(makeResponse(40, LARGE_TOTAL));
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(40));
  });

  it('hides Load more when every notification is already shown', async () => {
    getNotifications.mockResolvedValue(makeResponse(5, 5));
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(5));
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    expect(screen.queryByText(/showing your latest/i)).not.toBeInTheDocument();
  });

  it('stops at 100 rows and states the cap instead of the button', async () => {
    renderPage();
    await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(20));

    for (const next of [40, 60, 80, 100]) {
      fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
      await waitFor(() => expect(getNotifications.mock.lastCall?.[0]).toBe(next));
      await waitFor(() => expect(screen.getAllByRole('button', ROW)).toHaveLength(next));
    }

    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    expect(
      screen.getByText(`Showing your latest ${NOTIFICATIONS_MAX} notifications`),
    ).toBeInTheDocument();
    expect(getNotifications.mock.lastCall?.[0]).toBe(NOTIFICATIONS_MAX);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run "src/app/(frontend)/dashboard/notifications"`
Expected: FAIL — 4 new failures, first: `Unable to find an accessible element with the role "button" and name "Load more"`.

- [ ] **Step 3: Write minimal implementation**

(a) `src/features/notifications/hooks/use-notifications.ts` — add the `keepPreviousData` import and the `placeholderData` option; keep the key/queryFn/enabled exactly as step 1 wrote them. Expected file after the edit:

```ts
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getNotifications } from '@/features/notifications/services/notifications';
import {
  NOTIFICATIONS_MAX,
  NOTIFICATIONS_PAGE_SIZE,
  notificationsListKey,
} from '@/features/notifications/constants';

export function useNotifications(limit = NOTIFICATIONS_PAGE_SIZE, enabled = true) {
  const clampedLimit = Math.min(limit, NOTIFICATIONS_MAX);
  return useQuery({
    queryKey: notificationsListKey(clampedLimit),
    queryFn: () => getNotifications(clampedLimit),
    enabled,
    // The notifications page grows `limit` in place; keep the current rows on screen
    // while the larger page loads instead of flashing the skeleton.
    placeholderData: keepPreviousData,
  });
}
```

(b) `src/app/(frontend)/dashboard/notifications/notifications-page.tsx` — three edits.

Edit 1 — imports. Before:

```tsx
import { HiCheckCircle } from 'react-icons/hi';
import ErrorState from '@/components/indicators/error-state';
import { useAuth } from '@/features/auth/context';
import NotificationItem from '@/features/notifications/components/notification-item';
import { NOTIFICATIONS_PAGE_SIZE } from '@/features/notifications/constants';
```

After:

```tsx
import { HiCheckCircle } from 'react-icons/hi';
import Button from '@/components/controls/button';
import ErrorState from '@/components/indicators/error-state';
import { useAuth } from '@/features/auth/context';
import NotificationItem from '@/features/notifications/components/notification-item';
import { NOTIFICATIONS_MAX, NOTIFICATIONS_PAGE_SIZE } from '@/features/notifications/constants';
```

Edit 2 — state and derived values. Before:

```tsx
// Grows by NOTIFICATIONS_PAGE_SIZE per "Load more" (Task 5.6); each value is its own cache entry
const [limit] = useState(NOTIFICATIONS_PAGE_SIZE);
const { data, isPending, isError, refetch } = useNotifications(limit, isAuthenticated);
const markAllRead = useMarkAllNotificationsRead();

const notifications = data?.notifications ?? [];
const hasUnread = notifications.some((n) => !n.is_read);
```

After:

```tsx
// Grows by NOTIFICATIONS_PAGE_SIZE per "Load more"; each value is its own cache entry
// (['notifications','list',limit]) so the mark-read updaters keep working on every page size.
const [limit, setLimit] = useState(NOTIFICATIONS_PAGE_SIZE);
const { data, isPending, isError, isFetching, refetch } = useNotifications(limit, isAuthenticated);
const markAllRead = useMarkAllNotificationsRead();

const notifications = data?.notifications ?? [];
const total = data?.total ?? 0;
const hasUnread = notifications.some((n) => !n.is_read);
// The API serves at most NOTIFICATIONS_MAX rows; once we show that many, say so instead of offering more
const atCap = notifications.length >= NOTIFICATIONS_MAX;
const canLoadMore = !atCap && total > notifications.length && limit < NOTIFICATIONS_MAX;

function handleLoadMore() {
  setLimit((current) => Math.min(current + NOTIFICATIONS_PAGE_SIZE, NOTIFICATIONS_MAX));
}
```

Edit 3 — footer after the list. Before:

```tsx
      ) : (
        <ul className={styles.list}>
          {notifications.map((notification) => (
            <li key={notification.id}>
              <NotificationItem notification={notification} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
```

After:

```tsx
      ) : (
        <>
          <ul className={styles.list}>
            {notifications.map((notification) => (
              <li key={notification.id}>
                <NotificationItem notification={notification} />
              </li>
            ))}
          </ul>
          {(canLoadMore || atCap) && (
            <div className={styles.footer}>
              {canLoadMore && (
                <Button style="secondary" outline onClick={handleLoadMore} loading={isFetching}>
                  Load more
                </Button>
              )}
              {atCap && (
                <p className={styles.capNote}>
                  Showing your latest {NOTIFICATIONS_MAX} notifications
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run "src/app/(frontend)/dashboard/notifications" src/features/notifications`
Expected: PASS (10 page tests + the step-1 notification hook tests unchanged)

- [ ] **Step 5: Format + lint + typecheck the touched files**

Run: `pnpm exec prettier --write "src/app/(frontend)/dashboard/notifications" src/features/notifications/hooks/use-notifications.ts && pnpm exec eslint "src/app/(frontend)/dashboard/notifications" src/features/notifications/hooks/use-notifications.ts && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/dashboard/notifications" src/features/notifications/hooks/use-notifications.ts
git commit -m "feat(notifications): load more in steps of 20 up to the 100-row cap

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5.7: EditWizard Cancel exits to `/dashboard/listings` (never `router.back()`)

**Files:**

- Create: `src/features/listings/components/edit-wizard/__tests__/index.test.tsx`
- Modify: `src/features/listings/components/edit-wizard/index.tsx:129-132` (`handleCancel`)
- Test: `src/features/listings/components/edit-wizard/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `useEditWizardStore` (`@/features/listings/stores/edit-wizard-store` — `getState().reset()`, `hydrate(listing)`, `title`, `step`); `ListingWithPhotos` (`@/features/listings/types/listing`); `updateListing` (`@/features/listings/services/listing:56`, mocked); `useToast` (`@/components/indicators/toast/context`, mocked); `useRouter` (`next/navigation`, mocked); the five step components under `@/features/listings/components/create-wizard/steps/*` (mocked — their forms are covered elsewhere); the step-4 demotion of `<main className={styles.stepContainer}>` to `<div>` (`index.tsx:195` on `main`).
- Produces: `handleCancel` = `useEditWizardStore.getState().reset()` **then** `router.push('/dashboard/listings')`; `grep -rn "router\.back()" src | grep -v "page-header/index.tsx"` returns nothing. (the bare `grep -rn "router.back" src` does **not** go quiet: step 1 added a JSDoc line at `src/components/layout/page-header/index.tsx:12` — "Back control as a link to an explicit route (never router.back())." — which is documentation of this very rule, not a call site. Do not delete it to make the gate pass.)

- [ ] **Step 1: Write the failing test**

`src/features/listings/components/edit-wizard/__tests__/index.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { ListingWithPhotos } from '@/features/listings/types/listing';
import useEditWizardStore from '@/features/listings/stores/edit-wizard-store';
import EditWizard from '../index';

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: nav.back }),
  usePathname: () => '/dashboard/listings/listing-1/edit',
  useSearchParams: () => new URLSearchParams(),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const updateListing = vi.hoisted(() => vi.fn());
vi.mock('@/features/listings/services/listing', () => ({ updateListing }));

// The step bodies pull in forms, selectors and pricing maths covered by their own tests;
// this test is about the wizard chrome (header / footer actions).
vi.mock('@/features/listings/components/create-wizard/steps/category-condition-step', () => ({
  default: () => <p>Category step</p>,
}));
vi.mock('@/features/listings/components/create-wizard/steps/details-step', () => ({
  default: () => <p>Details step</p>,
}));
vi.mock('@/features/listings/components/create-wizard/steps/pricing-step', () => ({
  default: () => <p>Pricing step</p>,
}));
vi.mock('@/features/listings/components/create-wizard/steps/shipping-step', () => ({
  default: () => <p>Shipping step</p>,
}));
vi.mock('@/features/listings/components/create-wizard/steps/review-step', () => ({
  default: () => <p>Review step</p>,
}));

const listing: ListingWithPhotos = {
  id: 'listing-1',
  seller_id: 'user-1',
  member_id: 'user-1',
  shop_id: null,
  title: 'Sage X 9ft 5wt',
  description: 'Lightly used',
  brand: 'Sage',
  model: 'X',
  category: 'rods',
  condition: 'like_new',
  price_cents: 45000,
  quantity: 1,
  shipping_paid_by: 'buyer',
  shipping_price_cents: null,
  weight_oz: 16,
  status: 'active',
  is_visible: true,
  cover_photo_url: null,
  location_city: null,
  location_state: null,
  favorite_count: 0,
  inquiry_count: 0,
  view_count: 0,
  watcher_count: 0,
  search_vector: null,
  published_at: '2026-08-01T00:00:00.000Z',
  sold_at: null,
  created_at: '2026-08-01T00:00:00.000Z',
  updated_at: '2026-08-01T00:00:00.000Z',
  deleted_at: null,
  listing_photos: [],
};

const originalReset = useEditWizardStore.getState().reset;

function renderWizard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  return render(<EditWizard listing={listing} />, { wrapper: Wrapper });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  useEditWizardStore.setState({ reset: originalReset });
  originalReset();
});

describe('EditWizard — Cancel', () => {
  it('hydrates the store from the listing on mount', () => {
    renderWizard();
    expect(useEditWizardStore.getState().title).toBe('Sage X 9ft 5wt');
    expect(useEditWizardStore.getState().step).toBe(2);
  });

  it('header Cancel resets the store, then pushes /dashboard/listings — never router.back()', () => {
    const resetSpy = vi.fn(originalReset);
    useEditWizardStore.setState({ reset: resetSpy });
    renderWizard();

    const [headerCancel] = screen.getAllByRole('button', { name: 'Cancel' });
    fireEvent.click(headerCancel);

    expect(resetSpy).toHaveBeenCalledTimes(1);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings');
    expect(nav.back).not.toHaveBeenCalled();
    expect(resetSpy.mock.invocationCallOrder[0]).toBeLessThan(nav.push.mock.invocationCallOrder[0]);
    expect(useEditWizardStore.getState().title).toBe('');
  });

  it('footer Cancel takes the same explicit exit', () => {
    renderWizard();
    const cancels = screen.getAllByRole('button', { name: 'Cancel' });
    fireEvent.click(cancels[cancels.length - 1]);

    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings');
    expect(nav.back).not.toHaveBeenCalled();
  });

  it('renders no main landmark of its own (the shell owns it)', () => {
    renderWizard();
    expect(document.querySelector('main')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Edit: /);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/listings/components/edit-wizard`
Expected: FAIL — 2 failures: `expected "spy" to be called with arguments: [ '/dashboard/listings' ]` … `Received: Number of calls: 0`, and `expected "spy" to not be called at all, but actually been called 1 times` (for `nav.back`).

- [ ] **Step 3: Write minimal implementation**

`src/features/listings/components/edit-wizard/index.tsx` lines 129–132. Before:

```tsx
function handleCancel() {
  useEditWizardStore.getState().reset();
  router.back();
}
```

After:

```tsx
function handleCancel() {
  useEditWizardStore.getState().reset();
  // Explicit exit: the edit route is a server page that redirect()s on auth/ownership
  // failure, so a deep-linked visit may have no usable history — never router.back().
  router.push('/dashboard/listings');
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/listings/components/edit-wizard`
Expected: PASS (4 tests)

Run: `grep -rn "router\.back()" src | grep -v "page-header/index.tsx"`
(the bare `grep -rn "router.back" src` does **not** go quiet: step 1 added a JSDoc line at `src/components/layout/page-header/index.tsx:12` — "Back control as a link to an explicit route (never router.back())." — which is documentation of this very rule, not a call site. Do not delete it to make the gate pass.)
Expected: no output

- [ ] **Step 5: Format + lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/features/listings/components/edit-wizard && pnpm exec eslint src/features/listings/components/edit-wizard && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/listings/components/edit-wizard/index.tsx src/features/listings/components/edit-wizard/__tests__/index.test.tsx
git commit -m "fix(listings): edit wizard Cancel exits to /dashboard/listings instead of router.back()

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5.8: Step verification and PR

**Files:**

- Create: none
- Modify: none (fix-ups only if a gate fails; commit them as `fix(...)`)
- Test: the full suite

**Interfaces:**

- Consumes: everything above.
- Produces: one PR `feat(sp1): step 5 — dashboard shell` to `main`.

- [ ] **Step 1: CI gates**

Run: `pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build`
Expected: all clean; `pnpm build` lists `/dashboard/notifications` among the routes.

- [ ] **Step 2: Step-5 invariants**

Run: `grep -rn "router\.back()" src | grep -v "page-header/index.tsx"; grep -c '!important' src/components/navigation/side-nav/side-nav.module.scss; grep -n "overflow-y\|100vh" "src/app/(frontend)/dashboard/dashboard.module.scss"; grep -n "/dashboard/notifications" src/features/shell/config/routes.ts`
Expected: first grep no output; `0`; no output; two hits (title + route row).

- [ ] **Step 3: Browser checks (`/ui-test`, `pnpm dev` running; a seller account that owns one shop and has more than 20 notifications; the old Navbar dropdown is still the context switcher until step 7)**

- 375×812, signed in: `/dashboard`, `/dashboard/orders`, `/dashboard/watchlist`, `/dashboard/following`, `/dashboard/notifications`, `/dashboard/account`, `/dashboard/account/blocked-members`, `/dashboard/messages`, `/dashboard/listings`, `/dashboard/sales`, `/dashboard/payouts`, `/dashboard/shop/create` — no console errors; `document.querySelectorAll('main').length === 1`; `/dashboard/messages`: `document.documentElement.scrollHeight === window.innerHeight`; the bottom pill is visible on every one of them (`nav[aria-label="Primary"]` not hidden).
- 768×1024, member context: `nav[aria-label="Dashboard"]` is visible and contains links to `/dashboard/sales`, `/dashboard/following`, `/dashboard/payouts`, `/dashboard/notifications`; switch to the shop in the navbar dropdown → the rail contains `/dashboard/shop/settings`, `/dashboard/shop/roles`, `/dashboard/notifications` and no `/dashboard/payouts`. Every rail link `getBoundingClientRect()` is ≥ 44×44.
- 1280×800: on `/dashboard/orders` exactly one `nav[aria-label="Dashboard"] a[aria-current="page"]` and its `href` ends with `/dashboard/orders`; on `/dashboard` the only current link is `/dashboard`; on `/dashboard/notifications` scroll the window (`window.scrollTo(0, 600)`) → `window.scrollY > 0` and no descendant of `#main-content` has `overflow-y: auto` with `clientHeight >= window.innerHeight` (no double scroll).
- `/dashboard/notifications` (any width): throttle to Slow 3G, click **Mark all as read** → `document.querySelectorAll('button[aria-label$="Unread"]').length === 0` before the PATCH resolves (optimistic); reload → still 0. Click **Load more** → 20 more rows per click, the button shows `aria-busy="true"` while loading and existing rows stay on screen; the button disappears once 100 rows are shown and the text `Showing your latest 100 notifications` is present (seed >100 rows or temporarily lower the limits only in the browser test, never in code).
- Deep-linked edit: open `/dashboard/listings/{ownListingId}/edit` in a **new tab** (empty history), click Cancel (header, then repeat with the footer button) → `location.pathname === '/dashboard/listings'` both times.
- Tab title on `/dashboard/notifications` reads `Notifications | Nessi`.

- [ ] **Step 4: Open the PR**

```bash
git push -u origin feat/sp1-step-5-dashboard-shell
gh pr create --base main --title "feat(sp1): step 5 — dashboard shell" --body "$(cat <<'EOF'
## Summary
- Dashboard layout scrolls with the document; lg row sized from `--shell-top-inset` (md icon rail kept until step 7)
- SideNav: `<nav aria-label="Dashboard">`, `aria-current="page"` (longest prefix, hub root exact), Notifications in both lists, Payouts for member sellers, `--surface-page` tokens, no `!important`
- New `/dashboard/notifications` page: optimistic mark-all-read on the `['notifications','list',20]` entry, Load more in steps of 20 up to the 100 cap, `keepPreviousData` so rows never flash
- EditWizard Cancel → `/dashboard/listings` (removes the only `router.back()` **call site** in `src`)

Spec: docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md §9 step 5

## Test plan
- [ ] `pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build`
- [ ] 375 / 768 / 1280 dashboard routes render, one `main`, tablet rail reaches Sales/Following/Payouts/shop routes
- [ ] Notifications: mark-all repaints before the PATCH; Load more appends and stops at 100
- [ ] Deep-linked edit Cancel lands on `/dashboard/listings`
- [ ] No double scroll at 1280

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

## Step 5 verification (run before opening the PR)

## Spec §9 step 5 verification (expanded)

### CI gates (one PR to main; all must be clean)

```bash
pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build
```

Expected: no errors; `pnpm build` lists `/dashboard/notifications` among the routes.

### Focused suites

```bash
pnpm vitest run src/components/navigation/side-nav "src/app/(frontend)/dashboard/notifications" src/features/listings/components/edit-wizard src/features/notifications src/features/shell/config
```

Expected: PASS — SideNav 12, notifications page 10, edit wizard 4, plus the step-1 notification hook tests and the step-2 registry table test (which must contain the `/dashboard/notifications` row).

### Step-5 invariants

```bash
grep -rn "router\.back()" src | grep -v "page-header/index.tsx"   # expected: no output
# (bare `grep -rn "router.back" src` also matches page-header/index.tsx:12, a step-1 JSDoc comment — not a call site)
grep -c '!important' src/components/navigation/side-nav/side-nav.module.scss     # expected: 0
grep -n "overflow-y\|100vh" "src/app/(frontend)/dashboard/dashboard.module.scss" # expected: no output
grep -n "/dashboard/notifications" src/features/shell/config/routes.ts            # expected: DASHBOARD_TITLES entry + SHELL_ROUTES exact row
grep -rn "#[0-9a-fA-F]\{3,6\}" src/components/navigation/side-nav "src/app/(frontend)/dashboard/notifications" --include='*.scss'  # expected: no output (tokens only)
```

### Browser — `/ui-test` (pnpm dev running; seller account owning one shop with >20 notifications; the old Navbar dropdown is still the context switcher until step 7)

- **375×812, every `/dashboard/*`** (`/dashboard`, `/orders`, `/watchlist`, `/following`, `/notifications`, `/account`, `/account/blocked-members`, `/messages`, `/listings`, `/sales`, `/payouts`, `/shop/create`): no console errors; `document.querySelectorAll('main').length === 1`; pill `nav[aria-label="Primary"]` visible; `/dashboard/messages`: `document.documentElement.scrollHeight === window.innerHeight`.
- **768×1024 (tablet still reaches everything via the rail)**: `nav[aria-label="Dashboard"]` visible; member context links present for `/dashboard/sales`, `/dashboard/following`, `/dashboard/payouts`, `/dashboard/notifications`; after switching to the shop: `/dashboard/shop/settings`, `/dashboard/shop/roles`, `/dashboard/notifications` present and `/dashboard/payouts` absent; every rail link ≥ 44×44; label text visually hidden (`position: absolute`).
- **1280×800**: `/dashboard/orders` → exactly one `nav[aria-label="Dashboard"] a[aria-current="page"]` whose `href` ends with `/dashboard/orders`; `/dashboard` → only the `/dashboard` link is current; labels visible; **no double scroll**: on `/dashboard/notifications` `window.scrollTo(0, 600)` gives `window.scrollY > 0` and no descendant of `#main-content` has `overflow-y: auto` with `clientHeight >= window.innerHeight`.
- **Notifications page**: with Slow 3G throttling, click "Mark all as read" → `document.querySelectorAll('button[aria-label$="Unread"]').length === 0` before the PATCH resolves (optimistic repaint), still 0 after reload; "Load more" appends 20 rows per click, shows `aria-busy="true"` while loading with the existing rows still on screen, disappears at 100 rows and the text "Showing your latest 100 notifications" appears; tab title reads "Notifications | Nessi".
- **Deep-linked edit**: open `/dashboard/listings/{ownListingId}/edit` in a new tab (no history) → header Cancel lands on `/dashboard/listings`; repeat with the footer Cancel.
- **Landmarks** (axe via `/a11y-audit` optional in step 5; mandatory after 6 and 7): `landmark-one-main`, `landmark-no-duplicate-main` pass on the routes above; `nav[aria-label="Dashboard"]` is the only navigation besides `Primary` at 1280.

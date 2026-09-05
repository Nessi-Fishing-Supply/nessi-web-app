# Step 8: Docs + showcase

Part of `../2026-09-02-redesign-sp1-navigation-shell.md` (read its Global Constraints and Execution rules first; the interface contract is `contract.md` in this folder). Spec: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` §9 step 8.

Step 8 ships no product behaviour: it replaces the static SVG navigation mock in the dev showcase (§02) with the real shell chrome — three `TopBar` variants, a framed `BottomTabBar` + `SellFab`, `NavGateSheet` triggers, `AccountTrigger` state swatches and account-hub tiles with fixtures — and brings every document that still describes the old Navbar (root `CLAUDE.md`, `features/shell|context|notifications|dashboard|auth|cart|recently-viewed|shops` CLAUDE.md, the ui-tester agent, the launch checklist) in line with the SP1 shell. The showcase work is split into two small page-local client components (`navigation-showcase.tsx`, `hub-showcase.tsx`) with their own Vitest files so it can be tested without rendering the 1,495-line showcase page; the app keeps working after every task because nothing outside `/dev/components` and Markdown changes.

**Produces:** src/app/(frontend)/dev/components/navigation-showcase.tsx: default NavigationShowcase() — renders real TopBar ×3 (brand/detail/minimal), framed BottomTabBar + SellFab from one TabItem[] fixture built from TABS, PrimaryNav row, NavGateSheet preview triggers (useShellStore.setState({ gate })), decorative Avatar swatches for AccountTrigger states; no <main>, no second AccountTrigger/NavGateSheet; src/app/(frontend)/dev/components/navigation-showcase.module.scss: root, block, label, note, shellFrame, frameBody, logo, actions, phoneFrame (contain: paint), pill (two-class override of the lg display:none), triggers, trigger, greenStrip, swatch, swatchCaption, guestGhost, memberRing; src/app/(frontend)/dev/components/hub-showcase.tsx: default HubShowcase() — HubKpiGrid ×3 (seller with the single honest trend, loading with isLoading tiles, shop with the sales-reporting note), HubQuickActions with badgeLabel/subtitle fixtures, HubSalesCard fixture; src/app/(frontend)/dev/components/hub-showcase.module.scss: root, block, label; src/app/(frontend)/dev/components/**tests**/navigation-showcase.test.tsx (7 tests) and **tests**/hub-showcase.test.tsx (6 tests); src/app/(frontend)/dev/components/page.tsx: imports useIsMounted from @/features/shared/hooks/use-is-mounted; §02 renders <NavigationShowcase /> + <HubShowcase />; static SVG nav mock and local useSyncExternalStore helper removed; src/app/(frontend)/dev/components/components.module.scss: .topNav { top: var(--shell-top-inset) }; .navDemo/.navCard/.navCardInner/.topNavDemo/.bottomNavDemo deleted; src/features/shell/CLAUDE.md: full shell documentation (layout tree, directory, route registry table, stores, hooks, components, AuthQueryListener URL contract, insets/body classes/z tiers, data ownership, page conventions, testing, DS deviations); contains no 'navbar' in any casing; CLAUDE.md (root): Routing paragraph + Authentication bullets rewritten for proxy returnTo, AuthModals/useAuthModalStore, AuthQueryListener, SessionEffects, useLogout; src/features/shell/ and src/features/dashboard/ directory lines; shell stores note in State Management; 'navbar avatar' example replaced; src/features/context/CLAUDE.md, src/features/auth/CLAUDE.md: listener mounted once in Providers, Shell consumer block, Key Patterns rewritten (useShellIdentity, useLogout, useIsMounted, SessionEffects invalidation), proxy returnTo, AuthModals continuation, callback param handling, logout bullet; src/features/notifications/CLAUDE.md (full rewrite: dot-only signals, /dashboard/notifications page, ['notifications','list',limit] key, constants, realtime owned by SessionEffects, /dashboard/messages/{thread_id} + /listing/{id} link targets) and src/features/dashboard/CLAUDE.md (full rewrite: AccountHub architecture, useHubSummary enabled matrix, deriveHubStats, sections, states, rules, future summary endpoint); src/features/cart/CLAUDE.md, src/features/recently-viewed/CLAUDE.md, src/features/shops/CLAUDE.md: SessionEffects ownership of merges, CartIcon tone prop + TopBar placement, bottom inset note, guest checkout gate via openLogin(), useShopPermissions().isPending row, Invite Auto-Accept section rewritten for AuthQueryListener/useAuthModalStore/AuthModals; .claude/agents/ui-tester/AGENT.md (full body rewrite: route list, shell chrome, viewports table, Shell/Browse/Dashboard flows), .claude/agents/a11y-auditor/AGENT.md:20 (routes + landmarks), .claude/agents/ui-designer/AGENT.md:128,131 (controls/ and navigation/ component lists); docs/launch-checklist.md: ?redirect= item marked done via returnTo; new section 'UI Overhaul SP1 — deferred by design (2026-09-02)' with summary endpoint, Stripe Connect onboarding, cart icon placement, toast live-region, lightbox z-tier, notification pagination past 100, tablet sidebar; Step-8 gates: grep -rn -i 'navbar' --include=CLAUDE.md . prints nothing; grep -rn '/item/\[id\]' .claude/agents prints nothing; 13 showcase tests in test:run; PR 'SP1 step 8: docs + showcase'

**Consumes:** TopBar — src/components/navigation/top-bar (step 7); PrimaryNav — src/components/navigation/primary-nav (step 7); BottomTabBar — src/components/navigation/bottom-tab-bar (step 4); TabBarItem / TabItem type — src/components/navigation/tab-bar-item (step 4); SellFab — src/components/navigation/sell-fab (step 4); TABS — src/features/shell/config/routes (step 2); useShellStore (openGate, setState, reset) — src/features/shell/stores/shell-store (step 2); useAuthModalStore (reset, modal) — src/features/shell/stores/auth-modal-store (step 2); GuestGateReason — src/features/shell/types (step 2); SearchPill (tone) — src/features/shell/components/search-pill (step 3); CartIcon (tone) — src/features/cart/components/cart-icon (step 1); Avatar (decorative, hasDot, isShop) — src/components/controls/avatar (step 1); useIsMounted — src/features/shared/hooks/use-is-mounted (step 1); LG_MEDIA_QUERY / matchMedia short-circuit in openGate (steps 1–2); HubKpiGrid, HubQuickActions, HubSalesCard — src/features/dashboard/components/\* (step 6); KpiStatTile isLoading, QuickActionCard badgeLabel (step 1); --shell-top-inset body-class token — src/styles/globals.scss (step 1); LogoFull — src/assets/logos/logo_full.svg (existing); NOTIFICATIONS_PAGE_SIZE / NOTIFICATIONS_MAX / notificationsListKey — src/features/notifications/constants.ts (step 1); useShopPermissions().isPending (step 1); SessionEffects, AuthQueryListener, AuthModals, useLogout, sanitizeReturnTo (step 2); ContextSwitcher, ContextSheet, useContextSwitch, AccountHub, useHubSummary, deriveHubStats (step 6); AccountTrigger, AccountMenu, SiteSearch, useShellIdentity (step 7); proxy.ts returnTo redirect (step 2); ContextRevocationListener mounted in src/libs/providers.tsx:18 (existing)

---

# Step 8 — Docs + showcase

Line numbers below are from `main` at `7fe1aa1` (re-read each file before editing; steps 1–7 do not touch these files except `src/features/shell/CLAUDE.md`, which step 2 creates as a stub and this step overwrites). All paths are repo-relative; the repo root contains spaces, so quote every path in shell commands. Every Markdown file except those under `.claude/` (Prettier-ignored via `.prettierignore`) is checked by `pnpm format:check` (`prettier --check .`) — each doc task ends with `pnpm exec prettier --write <file>`.

Design notes that apply to the whole step:

- The showcase page (`/dev/components`) is itself rendered inside `AppShell`, so the live `NavGateSheet`, `AuthModals`, `SearchOverlay` and `AccountTrigger` are already mounted once. The showcase therefore renders **triggers** for the gate sheet (never a second `NavGateSheet`), and static `Avatar` swatches instead of a second `AccountTrigger` (which would duplicate the `shell-account-trigger` / `shell-account-menu` ids).
- `BottomTabBar` is `position: fixed` and `display: none` at `lg`; the showcase contains it with `contain: paint` (makes the frame the containing block for fixed descendants) and a two-class selector that beats the module's `lg` rule.
- `TopBar` is a `role="banner"` element; the showcase renders three of them inside frames. This is a dev-only page (`process.env.NODE_ENV === 'production'` renders "Not Available"), and `/a11y-audit` runs on product routes, not on `/dev/components`.
- `QuickActionCard` (step 1) names its link by `aria-labelledby` (the label only) and puts subtitle + `badgeLabel` into `aria-describedby`; tests query the link by its label and assert the description.
- The step's doc gate is `grep -rn -i 'navbar' --include=CLAUDE.md . | grep -v node_modules` → no output. Every current hit lives in a file this step rewrites (root, context, auth, shops, cart, recently-viewed, notifications), and none of the replacement text below reintroduces the word.

---

### Task 8.1: `NavigationShowcase` — real TopBar ×3, framed BottomTabBar + SellFab, gate triggers, account swatches

**Files:**

- Create: `src/app/(frontend)/dev/components/navigation-showcase.tsx`
- Create: `src/app/(frontend)/dev/components/navigation-showcase.module.scss`
- Test: `src/app/(frontend)/dev/components/__tests__/navigation-showcase.test.tsx`

**Interfaces:**

- Consumes: `TopBar` (default, `@/components/navigation/top-bar`; props `variant`, `desktopVariant?`, `brand`, `search?`, `primaryNav?`, `actions?`, `detail?: { title; backHref; backLabel }`), `PrimaryNav` (default, `@/components/navigation/primary-nav`; `{ items: TabItem[]; sell: ReactNode }`), `BottomTabBar` (default, `@/components/navigation/bottom-tab-bar`; `{ items; sell; hidden?; inert?; className? }`), `SellFab` (default, `@/components/navigation/sell-fab`; `{ onClick(event); busy?; variant?: 'fab' | 'pill' }`; the `fab` variant has `aria-label="Sell your gear"`), `TabItem` (type, `@/components/navigation/tab-bar-item`), `TABS` (`@/features/shell/config/routes`), `useShellStore` (default, `@/features/shell/stores/shell-store`; `openGate`, `setState`, `reset`), `GuestGateReason` (type, `@/features/shell/types`), `SearchPill` (default, `@/features/shell/components/search-pill`; `{ tone?: 'light' | 'dark' }`), `CartIcon` (default, `@/features/cart/components/cart-icon`; `{ tone?: 'dark' | 'light' }`), `Avatar` (default, `@/components/controls/avatar`; `decorative`, `hasDot`, `isShop`; non-decorative renders `role="img"` + `aria-label={name}`), `LogoFull` (`@/assets/logos/logo_full.svg`), `useAuthModalStore` (default, `@/features/shell/stores/auth-modal-store`; test reset only).
- Produces: `export default function NavigationShowcase(): JSX.Element` at `src/app/(frontend)/dev/components/navigation-showcase.tsx` (consumed by Task 8.3).

- [ ] **Step 1: Write the failing test**

`src/app/(frontend)/dev/components/__tests__/navigation-showcase.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import NavigationShowcase from '../navigation-showcase';

// Guest by default; CartIcon → useCartBadgeCount → useAuth
const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const nav = vi.hoisted(() => ({
  pathname: '/dev/components',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

// @svgr/webpack only runs inside Next; Vitest would import the .svg as a URL string.
vi.mock('@/assets/logos/logo_full.svg', () => ({
  default: (props: Record<string, unknown>) => React.createElement('svg', props),
}));

function renderShowcase() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NavigationShowcase />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  // openGate reads matchMedia(LG_MEDIA_QUERY) inside the click handler; happy-dom has none.
  vi.stubGlobal(
    'matchMedia',
    vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
});

describe('NavigationShowcase', () => {
  it('renders the three TopBar variants as banner landmarks with a working detail back link', () => {
    renderShowcase();
    expect(screen.getAllByRole('banner')).toHaveLength(3);
    const back = screen.getByRole('link', { name: 'Back to account' });
    expect(back).toHaveAttribute('href', '/dashboard');
    expect(screen.getByText('Orders')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Nessi — Home' }).length).toBeGreaterThanOrEqual(2);
  });

  it('renders the bottom pill and the lg text row from one TabItem[] fixture', () => {
    renderShowcase();
    // BottomTabBar + PrimaryNav (CSS toggles which one is visible per viewport)
    expect(screen.getAllByRole('navigation', { name: 'Primary' })).toHaveLength(2);
    const homes = screen.getAllByRole('link', { name: 'Home' });
    expect(homes).toHaveLength(2);
    homes.forEach((link) => expect(link).toHaveAttribute('aria-current', 'page'));
    // The Inbox fixture carries a gate, so it is an honest button, and the dot folds into the name
    const inboxes = screen.getAllByRole('button', { name: 'Inbox, 3 unread' });
    expect(inboxes).toHaveLength(2);
    inboxes.forEach((btn) => expect(btn).toHaveAttribute('aria-haspopup', 'dialog'));
    expect(screen.getAllByRole('button', { name: 'Sell your gear' }).length).toBeGreaterThanOrEqual(
      1,
    );
  });

  it('the Inbox fixture opens the real guest gate with the tab destination', () => {
    renderShowcase();
    const [inbox] = screen.getAllByRole('button', { name: 'Inbox, 3 unread' });
    fireEvent.click(inbox);
    expect(useShellStore.getState().gate).toMatchObject({
      reason: 'inbox-guest',
      returnFocusTo: inbox,
      continueWith: { kind: 'href', href: '/dashboard/messages' },
    });
  });

  it('the Sell FAB opens the sell gate with a sell continuation', () => {
    renderShowcase();
    const [fab] = screen.getAllByRole('button', { name: 'Sell your gear' });
    fireEvent.click(fab);
    expect(useShellStore.getState().gate).toMatchObject({
      reason: 'sell-guest',
      continueWith: { kind: 'sell' },
    });
  });

  it('preview buttons set the gate directly so the sheet can be seen at any width', () => {
    renderShowcase();
    const trigger = screen.getByRole('button', {
      name: 'Preview sheet: Sign in to see your saved gear',
    });
    fireEvent.click(trigger);
    const gate = useShellStore.getState().gate;
    expect(gate?.reason).toBe('saved-guest');
    expect(gate?.returnFocusTo).toBe(trigger);
    expect(gate?.continueWith).toBeNull();
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('renders the account trigger states as decorative swatches with visible captions', () => {
    renderShowcase();
    expect(screen.getByText('Guest')).toBeInTheDocument();
    expect(screen.getByText('Member')).toBeInTheDocument();
    expect(screen.getByText('Member · new notifications')).toBeInTheDocument();
    expect(screen.getByText('Shop')).toBeInTheDocument();
    // decorative avatars drop role="img"; the live avatar in the brand preview keeps it
    expect(screen.queryByRole('img', { name: 'Dana Rivers' })).toBeNull();
    expect(screen.getByRole('img', { name: 'Kyle Holloway' })).toBeInTheDocument();
  });

  it('never renders a main landmark (the shell owns it)', () => {
    renderShowcase();
    expect(document.querySelector('main')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run "src/app/(frontend)/dev/components/__tests__/navigation-showcase.test.tsx"`
Expected: FAIL with `Error: Failed to resolve import "../navigation-showcase" from "src/app/(frontend)/dev/components/__tests__/navigation-showcase.test.tsx". Does the file exist?`

- [ ] **Step 3: Write minimal implementation**

`src/app/(frontend)/dev/components/navigation-showcase.tsx`:

```tsx
'use client';

import type { MouseEvent } from 'react';
import Link from 'next/link';
import LogoFull from '@/assets/logos/logo_full.svg';
import Avatar from '@/components/controls/avatar';
import TopBar from '@/components/navigation/top-bar';
import PrimaryNav from '@/components/navigation/primary-nav';
import BottomTabBar from '@/components/navigation/bottom-tab-bar';
import SellFab from '@/components/navigation/sell-fab';
import type { TabItem } from '@/components/navigation/tab-bar-item';
import CartIcon from '@/features/cart/components/cart-icon';
import SearchPill from '@/features/shell/components/search-pill';
import { TABS } from '@/features/shell/config/routes';
import useShellStore from '@/features/shell/stores/shell-store';
import type { GuestGateReason } from '@/features/shell/types';
import styles from './navigation-showcase.module.scss';

// The showcase is a guest-shaped fixture: Home active, Inbox gated (real openGate path), Saved a link.
const DEMO_ITEMS: TabItem[] = TABS.map((tab) => ({
  id: tab.id,
  label: tab.label,
  href: tab.href,
  icon: tab.icon,
  activeIcon: tab.activeIcon,
  isActive: tab.id === 'home',
  dot: tab.id === 'inbox',
  dotLabel: tab.id === 'inbox' ? '3 unread' : undefined,
  gate:
    tab.id === 'inbox'
      ? (event: MouseEvent<HTMLButtonElement>) =>
          useShellStore
            .getState()
            .openGate('inbox-guest', event.currentTarget, { kind: 'href', href: tab.href })
      : undefined,
}));

const GUEST_GATES: { reason: GuestGateReason; title: string }[] = [
  { reason: 'inbox-guest', title: 'Sign in to see your messages' },
  { reason: 'saved-guest', title: 'Sign in to see your saved gear' },
  { reason: 'sell-guest', title: 'Sign in to sell your gear' },
];

function onSell(event: MouseEvent<HTMLButtonElement>) {
  useShellStore.getState().openGate('sell-guest', event.currentTarget, { kind: 'sell' });
}

// Same node AppShell passes to the TopBar `brand` slot.
const brand = (
  <Link href="/" aria-label="Nessi — Home">
    <LogoFull className={styles.logo} aria-hidden="true" />
  </Link>
);

export default function NavigationShowcase() {
  return (
    <div className={styles.root}>
      {/* ── TopBar variants ─────────────────────────────────────────── */}
      <div className={styles.block}>
        <p className={styles.label}>
          TopBar · brand (below lg: logo · search pill · cart · avatar; lg+: adds the Primary row)
        </p>
        <div className={styles.shellFrame}>
          <TopBar
            variant="brand"
            brand={brand}
            search={<SearchPill tone="light" />}
            primaryNav={
              <PrimaryNav items={DEMO_ITEMS} sell={<SellFab variant="pill" onClick={onSell} />} />
            }
            actions={
              <span className={styles.actions}>
                <CartIcon tone="light" />
                <span className={styles.memberRing}>
                  <Avatar size="md" name="Kyle Holloway" />
                </span>
              </span>
            }
          />
          <div className={styles.frameBody} />
        </div>
      </div>

      <div className={styles.block}>
        <p className={styles.label}>
          TopBar · detail (dashboard sub-pages below lg: 44px back link + readable title; at lg the
          registry falls back to brand)
        </p>
        <div className={styles.shellFrame}>
          <TopBar
            variant="detail"
            desktopVariant="brand"
            brand={brand}
            detail={{ title: 'Orders', backHref: '/dashboard', backLabel: 'Back to account' }}
          />
          <div className={styles.frameBody} />
        </div>
      </div>

      <div className={styles.block}>
        <p className={styles.label}>
          TopBar · minimal (linear flows: /onboarding, /auth/*, /invite/*, /shop/transfer/*)
        </p>
        <div className={styles.shellFrame}>
          <TopBar variant="minimal" desktopVariant="minimal" brand={brand} />
          <div className={styles.frameBody} />
        </div>
      </div>

      {/* ── BottomTabBar + SellFab ──────────────────────────────────── */}
      <div className={styles.block}>
        <p className={styles.label}>
          BottomTabBar + SellFab (glass pill, below lg; framed here so it does not escape to the
          viewport)
        </p>
        <div className={styles.phoneFrame}>
          <BottomTabBar
            className={styles.pill}
            items={DEMO_ITEMS}
            sell={<SellFab onClick={onSell} />}
          />
        </div>
        <p className={styles.note}>
          Inbox is a guest gate (<code>button[aria-haspopup=&quot;dialog&quot;]</code>) that opens
          the shell&apos;s <code>NavGateSheet</code> with <code>continueWith</code> set to the tab
          href; Home is the active link; the FAB opens the Sell gate.
        </p>
      </div>

      {/* ── NavGateSheet triggers ───────────────────────────────────── */}
      <div className={styles.block}>
        <p className={styles.label}>NavGateSheet · guest reasons</p>
        <div className={styles.triggers}>
          {GUEST_GATES.map(({ reason, title }) => (
            <button
              key={reason}
              type="button"
              className={styles.trigger}
              onClick={(event) =>
                useShellStore.setState({
                  gate: { reason, returnFocusTo: event.currentTarget, continueWith: null },
                })
              }
            >
              Preview sheet: {title}
            </button>
          ))}
        </div>
        <p className={styles.note}>
          These previews write <code>gate</code> straight into <code>useShellStore</code> so the
          sheet is visible at every width. The real <code>openGate()</code> path (used by the tab
          items above) short-circuits to the login dialog at lg.
        </p>
      </div>

      {/* ── AccountTrigger states ───────────────────────────────────── */}
      <div className={styles.block}>
        <p className={styles.label}>AccountTrigger · states on the green bar</p>
        <div className={styles.greenStrip}>
          <figure className={styles.swatch}>
            <span className={styles.guestGhost} aria-hidden="true" />
            <figcaption className={styles.swatchCaption}>Guest</figcaption>
          </figure>
          <figure className={styles.swatch}>
            <span className={styles.memberRing}>
              <Avatar size="md" name="Dana Rivers" decorative />
            </span>
            <figcaption className={styles.swatchCaption}>Member</figcaption>
          </figure>
          <figure className={styles.swatch}>
            <span className={styles.memberRing}>
              <Avatar size="md" name="Dana Rivers" decorative hasDot />
            </span>
            <figcaption className={styles.swatchCaption}>Member · new notifications</figcaption>
          </figure>
          <figure className={styles.swatch}>
            <Avatar size="md" name="Fable Fly Co" isShop decorative />
            <figcaption className={styles.swatchCaption}>Shop</figcaption>
          </figure>
        </div>
        <p className={styles.note}>
          The live <code>AccountTrigger</code> is the one in this page&apos;s own TopBar (it owns
          the <code>shell-account-trigger</code> / <code>shell-account-menu</code> ids, so it is not
          duplicated here). Guest → <code>openLogin()</code>; member below lg → link to
          <code>/dashboard</code>; member at lg → non-modal <code>AccountMenu</code>.
        </p>
      </div>
    </div>
  );
}
```

`src/app/(frontend)/dev/components/navigation-showcase.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

.root {
  display: grid;
  gap: var(--spacing-700);
}

.block {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-300);
}

.label {
  margin: 0;
  font-size: var(--font-size-200);
  font-weight: var(--font-weight-600);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-500);
  color: var(--color-neutral-600);
}

.note {
  margin: 0;
  font-size: var(--font-size-500);
  line-height: var(--line-height-300);
  color: var(--color-neutral-700);

  code {
    font-size: var(--font-size-400);
    background: var(--surface-raised);
    border: 1px solid var(--color-surface-500);
    padding: 0 var(--spacing-100);
    border-radius: var(--radius-100);
  }
}

// A sticky TopBar inside an overflow-hidden frame sticks to the frame, not the viewport.
.shellFrame {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--color-surface-500);
  border-radius: var(--radius-500);
  background: var(--surface-page);
}

.frameBody {
  height: var(--spacing-1000);
}

.logo {
  height: var(--spacing-600);
  width: auto;
  fill: var(--color-white);
}

.actions {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-200);
}

// contain: paint makes the frame the containing block for the fixed pill and clips it.
.phoneFrame {
  position: relative;
  contain: paint;
  height: var(--spacing-1200);
  max-width: var(--width-phone-frame);
  margin: 0 auto;
  border: 1px solid var(--color-surface-500);
  border-radius: var(--radius-600);
  background: var(--surface-page);

  @include breakpoint(md) {
    height: calc(var(--spacing-1200) + var(--spacing-1000));
  }
}

// Two classes beat the module's single-class `display: none` at lg.
.phoneFrame .pill {
  display: flex;
}

.triggers {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-200);
}

.trigger {
  min-height: var(--min-touch-target);
  padding: 0 var(--spacing-400);
  border: 1px solid var(--color-primary-500);
  border-radius: var(--radius-800);
  background: var(--surface-raised);
  color: var(--color-primary-500);
  font: inherit;
  font-size: var(--font-size-600);
  font-weight: var(--font-weight-500);
  cursor: pointer;

  &:hover {
    background: var(--surface-overlay);
  }

  &:focus-visible {
    outline: var(--spacing-50) solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }
}

.greenStrip {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--spacing-600);
  padding: var(--spacing-400);
  background: var(--surface-nav);
  border-radius: var(--radius-500);
}

.swatch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-200);
  margin: 0;
}

.swatchCaption {
  font-size: var(--font-size-300);
  color: var(--color-white);
  text-align: center;
}

.guestGhost {
  display: block;
  width: var(--spacing-800);
  height: var(--spacing-800);
  border-radius: var(--radius-circle);
  background: var(--color-surface-500);
}

// Member ring on the green bar: the default green gradient is ~1:1 against --surface-nav.
.memberRing {
  display: inline-flex;
  border-radius: var(--radius-circle);
  box-shadow: 0 0 0 var(--spacing-50) var(--surface-page);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run "src/app/(frontend)/dev/components/__tests__/navigation-showcase.test.tsx"`
Expected: PASS (7 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec prettier --write "src/app/(frontend)/dev/components/navigation-showcase.tsx" "src/app/(frontend)/dev/components/navigation-showcase.module.scss" "src/app/(frontend)/dev/components/__tests__/navigation-showcase.test.tsx" && pnpm exec eslint "src/app/(frontend)/dev/components/navigation-showcase.tsx" "src/app/(frontend)/dev/components/__tests__/navigation-showcase.test.tsx" && pnpm exec stylelint "src/app/(frontend)/dev/components/navigation-showcase.module.scss" && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/dev/components/navigation-showcase.tsx" "src/app/(frontend)/dev/components/navigation-showcase.module.scss" "src/app/(frontend)/dev/components/__tests__/navigation-showcase.test.tsx"
git commit -m "feat(showcase): render the real shell chrome in the navigation section"
```

---

### Task 8.2: `HubShowcase` — account-hub tiles with fixture data

**Files:**

- Create: `src/app/(frontend)/dev/components/hub-showcase.tsx`
- Create: `src/app/(frontend)/dev/components/hub-showcase.module.scss`
- Test: `src/app/(frontend)/dev/components/__tests__/hub-showcase.test.tsx`

**Interfaces:**

- Consumes: `HubKpiGrid` (default, `@/features/dashboard/components/hub-kpi-grid`; `{ tiles: HubKpiTile[]; note?: string }`, `HubKpiTile = { id; label; value; trend?: KpiTrend; isLoading? }`), `HubQuickActions` (default, `@/features/dashboard/components/hub-quick-actions`; `{ actions: HubQuickAction[] }`, `HubQuickAction = { id; icon; label; href; badge?; badgeLabel?; subtitle?; badgeLoading? }` — no `highlighted` prop), `HubSalesCard` (default, `@/features/dashboard/components/hub-sales-card`; `{ weeklyOrders: number[]; ordersLast8Weeks: number; ordersThisWeek: number }`; renders the sr-only text `${ordersLast8Weeks} orders in the last 8 weeks, ${ordersThisWeek} this week`), `KpiStatTile` `isLoading` (renders `—`, `aria-busy="true"`, still renders `label`), `QuickActionCard` (step 1): the `<Link>` is named by `aria-labelledby={labelId}` (label text only, e.g. `'Orders'`) and described by `aria-describedby="{subtitleId} {badgeId}"` (subtitle span first, then the sr-only `badgeLabel` span; the visible badge is `aria-hidden`), so `toHaveAccessibleDescription` sees `"1 awaiting your confirmation 2 active orders"` for the Orders fixture.
- Produces: `export default function HubShowcase(): JSX.Element` at `src/app/(frontend)/dev/components/hub-showcase.tsx` (consumed by Task 8.3).

- [ ] **Step 1: Write the failing test**

`src/app/(frontend)/dev/components/__tests__/hub-showcase.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import HubShowcase from '../hub-showcase';

const nav = vi.hoisted(() => ({
  pathname: '/dev/components',
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace, back: vi.fn() }),
  useSearchParams: () => nav.params,
}));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('HubShowcase', () => {
  it('renders the seller KPI grid with the only honest trend', () => {
    render(<HubShowcase />);
    // The seller grid and the loading grid share these four labels (2 each).
    expect(screen.getAllByText('Active listings')).toHaveLength(2);
    expect(screen.getAllByText('To ship')).toHaveLength(2);
    expect(screen.getAllByText('Pending escrow')).toHaveLength(2);
    expect(screen.getAllByText('Sales this month')).toHaveLength(2);
    // Only the seller grid carries a trend row.
    expect(screen.getByText('+25%')).toBeInTheDocument();
    expect(screen.getByText('vs last month')).toBeInTheDocument();
    expect(screen.getByText('$412.50')).toBeInTheDocument();
  });

  it('renders four loading tiles with an em dash and aria-busy', () => {
    render(<HubShowcase />);
    const dashes = screen.getAllByText('—');
    expect(dashes).toHaveLength(4);
    dashes.forEach((dash) => expect(dash.closest('[aria-busy="true"]')).not.toBeNull());
  });

  it('renders the shop-context grid with the sales-reporting note', () => {
    render(<HubShowcase />);
    expect(screen.getByText('Total views')).toBeInTheDocument();
    expect(screen.getByText('Watchers')).toBeInTheDocument();
    expect(screen.getByText('1,284')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Shop sales reporting is coming — your personal sales are under your member profile',
      ),
    ).toBeInTheDocument();
  });

  it('names quick actions by their label and folds badge/subtitle text into the description', () => {
    render(<HubShowcase />);
    const messages = screen.getByRole('link', { name: 'Messages' });
    expect(messages).toHaveAttribute('href', '/dashboard/messages');
    expect(messages).toHaveAccessibleDescription('3 unread');

    // Subtitle + badgeLabel are description, not name (QuickActionCard uses aria-labelledby).
    const orders = screen.getByRole('link', { name: 'Orders' });
    expect(orders).toHaveAttribute('href', '/dashboard/orders');
    expect(orders).toHaveAccessibleDescription(/1 awaiting your confirmation/);
    expect(orders).toHaveAccessibleDescription(/2 active orders/);
    expect(screen.getByText('1 awaiting your confirmation')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Listings' })).toHaveAccessibleDescription('4 drafts');
  });

  it('renders the sales card with its screen-reader summary', () => {
    render(<HubShowcase />);
    expect(screen.getByText('18 orders in the last 8 weeks, 5 this week')).toBeInTheDocument();
  });

  it('never renders a main landmark', () => {
    render(<HubShowcase />);
    expect(document.querySelector('main')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run "src/app/(frontend)/dev/components/__tests__/hub-showcase.test.tsx"`
Expected: FAIL with `Error: Failed to resolve import "../hub-showcase" from "src/app/(frontend)/dev/components/__tests__/hub-showcase.test.tsx". Does the file exist?`

- [ ] **Step 3: Write minimal implementation**

`src/app/(frontend)/dev/components/hub-showcase.tsx`:

```tsx
'use client';

import type { ComponentProps } from 'react';
import { HiInbox, HiOutlineBell, HiOutlineShoppingBag, HiOutlineTag } from 'react-icons/hi';
import HubKpiGrid from '@/features/dashboard/components/hub-kpi-grid';
import HubQuickActions from '@/features/dashboard/components/hub-quick-actions';
import HubSalesCard from '@/features/dashboard/components/hub-sales-card';
import styles from './hub-showcase.module.scss';

type KpiTiles = ComponentProps<typeof HubKpiGrid>['tiles'];
type QuickActions = ComponentProps<typeof HubQuickActions>['actions'];

const SELLER_TILES: KpiTiles = [
  { id: 'active', label: 'Active listings', value: '12' },
  { id: 'to-ship', label: 'To ship', value: '2' },
  { id: 'escrow', label: 'Pending escrow', value: '$412.50' },
  {
    id: 'month',
    label: 'Sales this month',
    value: '5',
    trend: { direction: 'up', value: '+25%', period: 'vs last month' },
  },
];

const LOADING_TILES: KpiTiles = [
  { id: 'active', label: 'Active listings', value: '—', isLoading: true },
  { id: 'to-ship', label: 'To ship', value: '—', isLoading: true },
  { id: 'escrow', label: 'Pending escrow', value: '—', isLoading: true },
  { id: 'month', label: 'Sales this month', value: '—', isLoading: true },
];

const SHOP_TILES: KpiTiles = [
  { id: 'active', label: 'Active', value: '31' },
  { id: 'drafts', label: 'Drafts', value: '4' },
  { id: 'views', label: 'Total views', value: '1,284' },
  { id: 'watchers', label: 'Watchers', value: '57' },
];

const SHOP_NOTE =
  'Shop sales reporting is coming — your personal sales are under your member profile';

const ACTIONS: QuickActions = [
  {
    id: 'messages',
    icon: <HiInbox />,
    label: 'Messages',
    href: '/dashboard/messages',
    badge: 3,
    badgeLabel: '3 unread',
  },
  {
    id: 'notifications',
    icon: <HiOutlineBell />,
    label: 'Notifications',
    href: '/dashboard/notifications',
    badge: 1,
    badgeLabel: '1 unread',
  },
  {
    id: 'orders',
    icon: <HiOutlineShoppingBag />,
    label: 'Orders',
    href: '/dashboard/orders',
    badge: 2,
    badgeLabel: '2 active orders',
    subtitle: '1 awaiting your confirmation',
  },
  {
    id: 'listings',
    icon: <HiOutlineTag />,
    label: 'Listings',
    href: '/dashboard/listings',
    badge: 4,
    badgeLabel: '4 drafts',
  },
];

const WEEKLY_ORDERS = [1, 0, 2, 3, 1, 4, 2, 5];

export default function HubShowcase() {
  return (
    <div className={styles.root}>
      <div className={styles.block}>
        <p className={styles.label}>Account hub · KPI grid (member seller)</p>
        <HubKpiGrid tiles={SELLER_TILES} />
      </div>

      <div className={styles.block}>
        <p className={styles.label}>Account hub · KPI grid (loading)</p>
        <HubKpiGrid tiles={LOADING_TILES} />
      </div>

      <div className={styles.block}>
        <p className={styles.label}>Account hub · KPI grid (shop context, no trend)</p>
        <HubKpiGrid tiles={SHOP_TILES} note={SHOP_NOTE} />
      </div>

      <div className={styles.block}>
        <p className={styles.label}>
          Account hub · quick actions (badge text via aria-describedby)
        </p>
        <HubQuickActions actions={ACTIONS} />
      </div>

      <div className={styles.block}>
        <p className={styles.label}>Account hub · sales card (8 weekly buckets)</p>
        <HubSalesCard weeklyOrders={WEEKLY_ORDERS} ordersLast8Weeks={18} ordersThisWeek={5} />
      </div>
    </div>
  );
}
```

`src/app/(frontend)/dev/components/hub-showcase.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

.root {
  display: grid;
  gap: var(--spacing-700);
  margin-top: var(--spacing-800);
}

.block {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-300);
}

.label {
  margin: 0;
  font-size: var(--font-size-200);
  font-weight: var(--font-weight-600);
  text-transform: uppercase;
  letter-spacing: var(--letter-spacing-500);
  color: var(--color-neutral-600);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run "src/app/(frontend)/dev/components/__tests__/hub-showcase.test.tsx"`
Expected: PASS (6 tests)

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec prettier --write "src/app/(frontend)/dev/components/hub-showcase.tsx" "src/app/(frontend)/dev/components/hub-showcase.module.scss" "src/app/(frontend)/dev/components/__tests__/hub-showcase.test.tsx" && pnpm exec eslint "src/app/(frontend)/dev/components/hub-showcase.tsx" "src/app/(frontend)/dev/components/__tests__/hub-showcase.test.tsx" && pnpm exec stylelint "src/app/(frontend)/dev/components/hub-showcase.module.scss" && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/dev/components/hub-showcase.tsx" "src/app/(frontend)/dev/components/hub-showcase.module.scss" "src/app/(frontend)/dev/components/__tests__/hub-showcase.test.tsx"
git commit -m "feat(showcase): add account hub tile fixtures"
```

---

### Task 8.3: Wire the showcase page — delete the static SVG mock, mount the live previews, share `useIsMounted`

**Files:**

- Modify: `src/app/(frontend)/dev/components/page.tsx:3-13` (imports + local `useIsMounted`), `:75` (add imports after it), `:481-632` (§02 body), keep `:478-480` and `:633`
- Modify: `src/app/(frontend)/dev/components/components.module.scss:19` (`.topNav` sticky offset), `:503-663` (delete the nav demo block: `.navDemo`, `.navCard`, `.navCardInner`, `.topNavDemo`, `.bottomNavDemo` and their nested rules)
- Test: the two tests from Tasks 8.1/8.2 plus `pnpm typecheck` (page has no unit test; it needs a dozen providers)

**Interfaces:**

- Consumes: `NavigationShowcase` (Task 8.1), `HubShowcase` (Task 8.2), `useIsMounted` (`@/features/shared/hooks/use-is-mounted`, step 1), `--shell-top-inset` (globals.scss, step 1).
- Produces: nothing new; `/dev/components#navigation` renders the live previews.

- [ ] **Step 1: Write the failing check**

Run: `grep -c "NavigationShowcase\|HubShowcase" "src/app/(frontend)/dev/components/page.tsx"; grep -c "topNavDemo\|bottomNavDemo\|navDemo" "src/app/(frontend)/dev/components/page.tsx" "src/app/(frontend)/dev/components/components.module.scss"`
Expected before: `0`, then `src/app/(frontend)/dev/components/page.tsx:3` and `src/app/(frontend)/dev/components/components.module.scss:3` (the static mock is still there; `grep -c` counts matching lines).

- [ ] **Step 2: Confirm the current state fails the check**

Run the command above. Expected: first count `0` (FAIL — the page does not mount the previews yet).

- [ ] **Step 3: Edit the page and stylesheet**

`page.tsx` — replace lines 3–13:

Before:

```tsx
import { useState, useMemo, useSyncExternalStore } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { HiInbox, HiPlus, HiCheck } from 'react-icons/hi';

// Client-only mount detection without useEffect + setState
const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;
function useIsMounted() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
```

After:

```tsx
import { useState, useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { HiInbox, HiPlus, HiCheck } from 'react-icons/hi';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
```

`page.tsx` — after line 75 (`import styles from './components.module.scss';`) add:

```tsx
import NavigationShowcase from './navigation-showcase';
import HubShowcase from './hub-showcase';
```

`page.tsx` — replace lines 481–632 (from `<p className={styles.sectionDesc}>` through the `</div>` that closes `styles.navDemo`; keep line 478 `<section id="navigation" …>`, lines 479–480 number/title and line 633 `</section>`):

```tsx
        <p className={styles.sectionDesc}>
          Two nav bars, rendered from the real shell components. The top bar is forest green —
          brand anchor, search, cart, account — and becomes a parchment <code>detail</code> row
          (44px back link + readable title) on dashboard sub-pages below 1024px, or a logo-only{' '}
          <code>minimal</code> row on linear flows. The bottom bar is a floating parchment glass
          pill: Home · Browse · Sell (FAB) · Inbox · Saved; at 1024px it is removed and the{' '}
          <code>Primary</code> text row in the top bar takes over. Account lives top-right, never
          in the bottom row. This page is wrapped by the live shell too, so the previews sit inside
          frames and the gate triggers open the shell&apos;s own sheet.
        </p>

        <NavigationShowcase />
        <HubShowcase />
```

`components.module.scss` — line 19, inside `.topNav`:

Before: `  top: 0;`
After: `  top: var(--shell-top-inset);`

`components.module.scss` — delete lines 503–663 (from `// ─── Navigation Section ───…` through the closing `}` of `.bottomNavDemo` and the blank line that follows), so that line 502 (the blank line after `.shadowLabel`) is directly followed by `// ─── Component Cards ───…` (currently line 664).

- [ ] **Step 4: Run the checks and both tests**

Run: `grep -c "NavigationShowcase\|HubShowcase" "src/app/(frontend)/dev/components/page.tsx" && ! grep -n "topNavDemo\|bottomNavDemo\|navDemo\|navCard\|useSyncExternalStore" "src/app/(frontend)/dev/components/page.tsx" "src/app/(frontend)/dev/components/components.module.scss" && pnpm vitest run "src/app/(frontend)/dev/components/__tests__/"`
Expected: `4` (two imports + two JSX usages), the negated grep prints nothing, 13 tests PASS.

- [ ] **Step 5: Lint + typecheck the touched files**

Run: `pnpm exec prettier --write "src/app/(frontend)/dev/components/page.tsx" "src/app/(frontend)/dev/components/components.module.scss" && pnpm exec eslint "src/app/(frontend)/dev/components/page.tsx" && pnpm exec stylelint "src/app/(frontend)/dev/components/components.module.scss" && pnpm typecheck`
Expected: clean (no `no-unused-vars` for `useSyncExternalStore`, no unknown class warnings).

Manual check (dev server `pnpm dev`, then open `http://localhost:3000/dev/components#navigation`): at 375×812 the three TopBar frames render, the phone frame shows the pill with the FAB floating above it **inside** the frame (the page's own live pill is unaffected), "Preview sheet: Sign in to see your saved gear" opens the shell's `NavGateSheet`, Escape closes it and focus returns to the button; at 1280×800 the brand frame shows Home · Browse · Inbox · Saved · Sell, the framed pill is still visible (forced), and the showcase's own sticky sub-nav sits directly under the shell TopBar with no overlap.

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/dev/components/page.tsx" "src/app/(frontend)/dev/components/components.module.scss"
git commit -m "refactor(showcase): replace the static nav mock with live shell previews"
```

---

### Task 8.4: `src/features/shell/CLAUDE.md` — full rewrite

**Files:**

- Modify (overwrite the step-2 stub): `src/features/shell/CLAUDE.md`

**Interfaces:**

- Consumes: every exported name from steps 2–7 as documented in the interface contract (`routes.ts`, both stores, hooks, components, `constants.ts`, `types.ts`, `sanitize-return-to.ts`).
- Produces: the canonical shell documentation referenced by the root `CLAUDE.md` (Task 8.5) and the feature docs (Tasks 8.6–8.8). The file must not contain the word `navbar` in any casing (step gate, Task 8.11).

- [ ] **Step 1: Failing check**

Run: `grep -c "AuthQueryListener\|SHELL_ROUTES\|useShellStore\|--shell-bottom-inset" src/features/shell/CLAUDE.md`
Expected before: a number `< 4` (the stub does not document these).

- [ ] **Step 2: Confirm**

Run the command above. Expected: FAIL (count `< 4`).

- [ ] **Step 3: Write the file**

`src/features/shell/CLAUDE.md` (complete content):

````markdown
# Shell Feature

## Overview

The shell owns every piece of persistent chrome: the sticky forest-green **TopBar** (brand · search · cart · account), the floating parchment-glass **BottomTabBar** (Home · Browse · Sell FAB · Inbox · Saved), the lg **Primary** text row + account popover, the single `main#main-content` landmark, the skip link, the auth dialogs, the guest/permission gate sheet, the context sheet, and every session-wide side effect (merges, realtime channels, heartbeat, sign-out watcher, URL-param handling). Pages never render chrome; they register their treatment in the route registry and render a `<div>` root with one `<h1>`.

Design source: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` (Nessi DS v2.1). Desktop is `lg` (1024px) for every chrome decision.

## Layout tree

```
src/app/(frontend)/layout.tsx   Server Component — exports metadata + viewport (viewportFit: 'cover')
└─ <Providers>                  QueryClient · Auth · Toast · ContextRevocationListener (mounted once here)
   └─ <AppShell>                components/app-shell ('use client')
      ├─ <a href="#main-content" className={styles.skipLink}>Skip to content</a>
      ├─ <TopBar variant={config.topBar} desktopVariant={config.topBarDesktop} …/>   <header role="banner">, sticky, --z-400
      ├─ <OnboardingBanner />
      ├─ <SessionEffects />                          renders null; owns every session-wide hook
      ├─ <Suspense fallback={null}><AuthQueryListener /></Suspense>   the ONLY useSearchParams consumer
      ├─ <main id="main-content" tabIndex={-1} className={styles.content}>{children}</main>
      ├─ <BottomTabBar items sell hidden inert />    <nav aria-label="Primary">, fixed, --z-600, display:none at lg
      ├─ <div id="shell-bottom-probe" aria-hidden /> fixed 1px probe; useAvailableHeight reads offsetHeight
      ├─ <AuthModals />                              Login/Register Modal pair + post-login continuation
      ├─ <SellEntryController />                     NavGateSheet + the one SellerOnboardingModal
      ├─ <ContextSheet />                            BottomSheet + ContextSwitcher
      └─ <SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch} />
   └─ <div id="modal-root" />
```

## Directory structure

```
src/features/shell/
├── CLAUDE.md
├── types.ts                    TabId, NavGateReason, GuestGateReason, Continuation, GateState, TopBarVariant, TopBarDesktopVariant
├── constants.ts                BODY_CLASS_BOTTOM_BAR/TOP_BAR/TOP_BAR_DESKTOP, ACCOUNT_TRIGGER_ID, ACCOUNT_MENU_ID, KEYBOARD_* constants
├── config/routes.ts            TABS, SHELL_ROUTES, DEFAULT_SHELL_CONFIG, DASHBOARD_TITLES, getDashboardTitle, getShellConfig
├── stores/auth-modal-store.ts  login/register dialog state + continueWith
├── stores/shell-store.ts       overlays, gate, pendingSell, keyboardOpen, signingOut
├── utils/sanitize-return-to.ts same-origin path check for ?returnTo
├── hooks/                      use-shell-config, use-tab-items, use-shell-badges, use-shell-identity, use-sell-entry,
│                               use-context-switch, use-logout, use-keyboard-open
└── components/                 app-shell, session-effects, auth-query-listener, auth-modals, search-pill, site-search,
                                account-trigger, account-menu, context-switcher, context-sheet, nav-gate-sheet,
                                sell-entry-controller, sell-cta
```

Presentational navigation primitives (no data hooks, no `@/features/*` imports) live in `src/components/navigation/`: `top-bar`, `primary-nav`, `bottom-tab-bar`, `tab-bar-item`, `sell-fab`, plus the pre-existing `side-nav` (lg-only dashboard rail) and `onboarding-banner`.

## Route registry (`config/routes.ts`)

`getShellConfig(pathname)` is pure and SSR-safe: normalise the path (strip a trailing `/` except for `/`), collect every `SHELL_ROUTES` row whose `match` (`{ exact } | { prefix } | { test }`) hits, keep the highest `specificity` (tie → first in the array), merge its `config` over `DEFAULT_SHELL_CONFIG` (`{ activeTab: null, bottomBar: true, topBar: 'brand', topBarDesktop: 'brand' }`), and for `topBar: 'detail'` fill `detailTitle` from `getDashboardTitle`, `backHref` (`/dashboard`) and `backLabel` (`Back to account`).

| Route(s)                                                   | activeTab | bottomBar | topBar (< lg)                 | topBarDesktop | Why the deviation                                                   |
| ---------------------------------------------------------- | --------- | --------- | ----------------------------- | ------------- | ------------------------------------------------------------------- |
| `/`                                                        | home      | yes       | brand                         | brand         |                                                                     |
| `/search*`, `/category/*`                                  | browse    | yes       | brand                         | brand         | Browse root is `/search` (landing when no `q`)                      |
| `/sell`, `/member/*`, `/shop/*`, `/listing/*`, `/cart`     | —         | yes       | brand                         | brand         | pill persists; purchase/checkout bars are lifted                    |
| `/dashboard` (exact)                                       | —         | yes       | detail "Account" → `/`        | brand         |                                                                     |
| `/dashboard/messages` (exact)                              | inbox     | yes       | detail "Inbox" → `/dashboard` | brand         |                                                                     |
| `/dashboard/messages/[id]`                                 | inbox     | **no**    | **none**                      | brand         | thread owns its back header + compose bar                           |
| `/dashboard/watchlist`, `/dashboard/following`             | saved     | yes       | detail                        | brand         |                                                                     |
| `/dashboard/account/blocked-members`                       | —         | yes       | detail → `/dashboard/account` | brand         | `backLabel` "Back to account settings"                              |
| other `/dashboard/*`                                       | —         | yes       | detail `DASHBOARD_TITLES`     | brand         | Notifications, Orders, Sales, Listings, Payouts, …                  |
| `/dashboard/listings/new`, `/dashboard/listings/[id]/edit` | —         | **no**    | **none**                      | **none**      | wizards own header + footer; explicit exit to `/dashboard/listings` |
| `/onboarding`, `/auth/*`, `/invite/*`, `/shop/transfer/*`  | —         | **no**    | minimal                       | minimal       | linear flows keep the logo/home link                                |

**Adding a route:** add a `SHELL_ROUTES` row with an explicit `match` + `specificity` (exact 100, test 90, `/shop/transfer/` 30, other prefixes 20, `/dashboard/` 10), a `note` on every row that hides the pill or a top bar, and extend `config/__tests__/routes.test.ts`. Unregistered paths inherit brand + pill. A route that hides chrome must offer its own explicit exit (never `router.back()`).

`TABS` (Home `/`, Browse `/search`, Inbox `/dashboard/messages`, Saved `/dashboard/watchlist`) carries `icon`/`activeIcon` (`react-icons/hi`), `isActive(pathname)`, `auth` and `gateReason`; `useTabItems` turns it into `TabItem[]` for both the pill and the lg row.

## Stores

### `stores/auth-modal-store.ts` (`useAuthModalStore`, not persisted, `createSelectors`)

`{ modal: 'login' | 'register' | null; inviteToken; returnFocusTo; continueWith; openLogin(opts?); openRegister(inviteToken?, opts?); switchToLogin(); switchToRegister(); close(); takeContinuation(); reset() }`. `Continuation = { kind: 'href'; href } | { kind: 'sell' }`. `openLogin`/`openRegister` replace `returnFocusTo`/`continueWith` (latest gate wins); `switchTo*` keep them; `close()` clears everything (a dismissed dialog never continues later); `takeContinuation()` returns and clears exactly once.

### `stores/shell-store.ts` (`useShellStore`, not persisted, `createSelectors`)

`{ searchOverlayOpen; accountMenuOpen; contextSheetOpen; sellerOnboardingOpen; gate: GateState | null; pendingSell; keyboardOpen; signingOut; open/close* actions; openGate(reason, opener?, continueWith?); closeGate(); setPendingSell(); setKeyboardOpen(); setSigningOut(); reset() }`. `openGate` short-circuits guest reasons to `useAuthModalStore.getState().openLogin({ returnFocusTo, continueWith })` when `window.matchMedia(LG_MEDIA_QUERY).matches` (inside the handler, never at render). `selectAnyShellOverlayOpen(state)` drives the pill's `inert`.

## Hooks

| Hook                  | Returns / behaviour                                                                                                                                                                                                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useShellConfig()`    | `getShellConfig(usePathname() ?? '/')`                                                                                                                                                                                                                                                 |
| `useTabItems()`       | `TabItem[]`; loading (`!mounted \|\| authLoading`) → plain links; guest → Inbox/Saved carry `gate` with `continueWith: { kind: 'href', href }`; shop ctx Inbox: `permissions.isPending` → `busy` link, `hasAccess(permissions,'messaging')` → link, else gate `inbox-no-permission`    |
| `useShellBadges()`    | `{ inboxDot, inboxCount, accountDot, accountCount }` from `useUnreadCount(enabled)` (member ctx, or shop ctx once permitted) and `useUnreadNotificationCount(isAuthenticated)`                                                                                                         |
| `useShellIdentity()`  | `{ displayName, avatarUrl, isShop, colorSeed, isReady, memberName, shopName }` from the `members` row / active shop — never `user_metadata`                                                                                                                                            |
| `useSellEntry()`      | `{ onSell(opener), busy }` — one decision tree: loading → no-op; guest → `openGate('sell-guest', opener, { kind: 'sell' })`; shop ctx → `hasAccess('listings')` ? wizard : `openGate('sell-no-permission')`; non-seller → `openSellerOnboarding()`; seller → `/dashboard/listings/new` |
| `useContextSwitch()`  | `{ activeContext, switchToShop(id, name), switchToMember() }` + "Now acting as {name}" toast; never navigates; invalidation is `SessionEffects`' job                                                                                                                                   |
| `useLogout(redirect)` | `setSigningOut(true)` → `useContextStore.getState().reset()` → `await logout()` → `window.location.href = redirect` (`'/'` default, `'/?account_deleted=true'` for deletion)                                                                                                           |
| `useKeyboardOpen()`   | `useSyncExternalStore` over `focusin`/`focusout` on text-like fields outside `[data-shell-bottom-bar]` (150ms close debounce) + `visualViewport` resize fallback (< 75% of `innerHeight`)                                                                                              |

Shared helpers used everywhere: `useIsMounted()` and `useMediaQuery()`/`LG_MEDIA_QUERY` (`src/features/shared/hooks/`), `MAIN_CONTENT_ID`/`SHELL_BOTTOM_PROBE_ID`/`MODAL_ROOT_ID` (`src/features/shared/constants/dom-ids.ts`).

## Components

| Component               | Contract                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app-shell`             | Composition only. Toggles `body.hasBottomBar` / `hasTopBar` / `hasTopBarDesktop` from the registry (DOM mutation in an effect), passes `hidden={keyboardOpen \|\| !config.bottomBar}` and `inert={anyOverlayOpen}` to the pill, mirrors `keyboardOpen` into the store                                                                                                                                                                |
| `session-effects`       | Mounts once: `useCartMerge`, `useRecentlyViewedMerge`, `useRealtimeUnreadCount`, `useRealtimeNotifications`, `useOnlineStatus`; subscribes to `useContextStore` and invalidates `['messages']` + `['orders']` on every context change; sign-out watcher (user → null on `/dashboard/*` while `!signingOut` → `reset()`, `router.replace('/')`, toast "You've been signed out"; always clears `pendingSell` and the auth-modal store) |
| `auth-query-listener`   | Consumes and strips `?login`, `?register`, `?invite`, `?verified`, `?auth_error`, `?account_deleted`, `?returnTo` (table below) after `!isLoading`; each param fires at most once per navigation                                                                                                                                                                                                                                     |
| `auth-modals`           | Login/Register `Modal`s (`ariaLabelledBy="login-title"` / `"register-title"`, `returnFocusTo` from the store). `handleLoginSuccess`: `close()` → `takeContinuation()` → `href` ⇒ `router.push`, `sell` ⇒ `setPendingSell(true)`. Invite-accept success toasts and pushes `/dashboard` (continuation discarded); plain register success toasts "Welcome to Nessi!" then continues                                                     |
| `search-pill`           | `<button aria-label="Search">` (below md): `flushSync(() => openSearch())` then focuses `#search-overlay-input` synchronously inside the tap so iOS shows the keyboard on the first tap                                                                                                                                                                                                                                              |
| `site-search`           | md+ `<form role="search" aria-label="Site search">` combobox (`id="site-search"`) whose behaviour was moved verbatim in step 7 from the retired top navigation component (200ms blur timer, `onMouseDown` children, Escape/arrows only with suggestions) and renders `DesktopSearchDropdown`                                                                                                                                         |
| `account-trigger`       | 40px placeholder until `isReady`; guest → `<button aria-label="Sign in">` → `openLogin`; member → `<Link href="/dashboard">` (below lg) + `<button id="shell-account-trigger" aria-haspopup="dialog" aria-expanded aria-controls="shell-account-menu">` (lg) wrapping a decorative `Avatar hasDot={accountDot}`; renders `AccountMenu`                                                                                               |
| `account-menu`          | lg-only non-modal `<div role="dialog" aria-label="Account" id="shell-account-menu">`: identity block, `ContextSwitcher` (when shops exist), links (hub, notifications, messages, orders, saved, following, listings + sales, payouts, shop settings + roles, create a shop, account settings), Log out. Closes on Escape (focus → trigger), focusout outside, click-outside, sign-out                                                |
| `context-switcher`      | `<ul role="listbox" aria-label="Act as">` of `<li role="option" aria-selected>` (member + every shop from `useShopsByMember`); arrows/Home/End move focus only, Enter/Space/click select via `useContextSwitch`                                                                                                                                                                                                                      |
| `context-sheet`         | `BottomSheet title="Act as"` + `ContextSwitcher` + "Done"; opened anywhere via `useShellStore.getState().openContextSheet()` (hub header row, listing-detail "Switch" buttons)                                                                                                                                                                                                                                                       |
| `nav-gate-sheet`        | `BottomSheet` titled by reason ("Sign in to see your messages" / "…your saved gear" / "Sign in to sell your gear" / "Your role can't view messages for {shop}" / "Your role can't create listings for {shop}"). Guest CTAs `closeGate()` then, next frame, `openLogin`/`openRegister` with the gate's `returnFocusTo` + `continueWith`; no-permission → "Switch to my profile" / "Stay in {shop}"                                    |
| `sell-entry-controller` | Renders `NavGateSheet` and the single `SellerOnboardingModal` (only when `user` exists; `onComplete('free')` → wizard, `'shop'` → `/dashboard/shop/create`); runs the pending-sell continuation once `member`/permissions resolve                                                                                                                                                                                                    |
| `sell-cta`              | Client "Get started" button for the Server Component `/sell`: guest → `openRegister(undefined, { continueWith: { kind: 'sell' } })`, otherwise `useSellEntry().onSell`                                                                                                                                                                                                                                                               |

## URL contract (`AuthQueryListener`)

| Param                        | Guest                                                                      | Authenticated                                                        |
| ---------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `login=true`                 | `openLogin({ continueWith })`                                              | strip; `router.replace(returnTo)` when a valid `returnTo` is present |
| `register=true[&invite=tok]` | `openRegister(invite ?? undefined, { continueWith })`                      | bare: strip; with invite: `router.replace('/invite/<tok>')`          |
| `verified=true`              | toast "Email verified" / "Sign in to get started." + `openLogin()`         | toast "Email verified" / "Your email address is confirmed."          |
| `auth_error=true`            | toast error "We couldn't confirm your email" + `openLogin()`               | same toast, no dialog                                                |
| `account_deleted=true`       | toast "Your account has been deleted" / "We're sorry to see you go."       | same                                                                 |
| `returnTo=<path>`            | `continueWith = { kind: 'href', href }` when `sanitizeReturnTo` accepts it | `router.replace(href)` when accepted                                 |

`sanitizeReturnTo` accepts only same-origin paths: no ASCII control character anywhere (`/[\x00-\x1f\x7f]/`), starts with `/`, not `//`, no `\`, no `://`. The control-character rule is load-bearing: the WHATWG URL parser strips tab/CR/LF before parsing, so `/\t/evil.com` would otherwise pass as a path and resolve to `https://evil.com/` — an open redirect during login (fixed in `d044ef8`). There is no scheme-prefix check; it is unreachable after the leading-slash gate. All handled params are removed in one `history.replaceState`. `proxy.ts` sends guests on `/dashboard/*` and `/shop/transfer/*` to `/?login=true&returnTo=<encodeURIComponent(pathname + search)>`.

## Insets, body classes and z tiers

- `AppShell` toggles `body.hasBottomBar`, `body.hasTopBar`, `body.hasTopBarDesktop` (absent in SSR HTML). `globals.scss` derives `--shell-bottom-inset` (pill clearance; 0 at lg and on opt-out routes), `--shell-bottom-safe` (`env(safe-area-inset-bottom)` or 0 under the pill) and the route-aware `--shell-top-inset` from them.
- `.content { padding-bottom: var(--shell-bottom-inset) }` is the only in-flow consumer. Fixed/sticky bottom elements use `bottom: var(--shell-bottom-inset); padding-bottom: calc(<own padding> + var(--shell-bottom-safe))`. Pre-merge check: `grep -rl -E 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -ln 'bottom: 0'` — every hit must pad. Measured shells read `#shell-bottom-probe.offsetHeight` (`useAvailableHeight`).
- Anything offset from the top uses `--shell-top-inset` (SideNav, sticky columns, onboarding min-height); the TopBar's own height is the private `--top-bar-height: calc(var(--height-nav-top) + env(safe-area-inset-top, 0px))`.
- Z tiers (`src/styles/variables/z-index.scss`): TopBar `--z-400`, filter strip `--z-500` (SP2), pill `--z-600`, sheets/popover/overlay `--z-700`/`--z-800`, modals + wizard saving overlays `--z-900`/`--z-1000`, toast `--z-1100`, tooltip `--z-1200`; lightboxes stay raw 9999 until SP3 (a toast behind an open lightbox is a known exception).
- Surfaces: page `--surface-page`; cards/tiles/sheets `--surface-raised`; modals/menus/inputs/slide panels `--surface-overlay`; green bar `--surface-nav`; glass pill `--surface-nav-pill`.

## Data ownership

- Inbox dot: `useUnreadCount(enabled)` → `['messages','unread-count']`, enabled only when member ctx or (shop ctx resolved **and** `hasAccess(permissions,'messaging')`) — a 403 would trigger context revocation.
- Account dot: `useUnreadNotificationCount(isAuthenticated)` → `['notifications','unread-count']`.
- Realtime: `SessionEffects` is the only subscriber to `realtime-unread-<uid>` and `realtime-notifications-<uid>`; never mount `useRealtimeUnreadCount`/`useRealtimeNotifications` elsewhere (a second mount shares and tears down the channel).
- Context change: `SessionEffects` invalidates `['messages']` and `['orders']` for every writer of `useContextStore` (switcher, shop creation/deletion, member removal, revocation).
- Gating on permissions uses `useShopPermissions().isPending` (true before the first response), never `isLoading`.

## Conventions for pages

1. Register the route (`SHELL_ROUTES`) and extend the table test.
2. Render a `<div>` root and exactly one `<h1>`; never `<main>`; never `'use client'` in a `layout.tsx`.
3. Gate in-app entries with `useAuthModalStore.getState().openLogin({ continueWith })` / `openRegister(undefined, { continueWith })` or `useShellStore.getState().openGate(reason, opener, continueWith)` — always pass where the user was going; never push guests to `/dashboard/*`, never toast as the gate, never link to `/auth/login` or `/register`. Server-rendered CTAs that branch on auth use a small client child (`SellCta` pattern).
4. Anything reading auth, the context store or storage renders behind `useIsMounted()` with a fixed-size placeholder; choose breakpoint markup with CSS, never `window.innerWidth`; `useMediaQuery` is for event handlers only.
5. Dots only in the shell; numeric badges inside pages (`QuickActionCard`, list tabs) with `--color-neutral-900` on accent; counts go into `aria-label`s.

## Testing

Every component has `__tests__/index.test.tsx` (happy-dom, `fireEvent`, manual `cleanup()` + `vi.clearAllMocks()`). Mock `@/features/auth/context` with a `vi.hoisted` state object and `next/navigation` (`usePathname`/`useRouter`/`useSearchParams`); import the real stores and `reset()` them in `beforeEach`; drive overlays with `useShellStore.setState(...)`; mock `@/libs/supabase/realtime.subscribeToTable`; stub `matchMedia` for anything that calls `openGate` or `useMediaQuery`; create `#modal-root` before rendering sheets/modals. Decision logic lives in `routes.ts`, the stores and the hooks, so it is tested without rendering the app. The showcase (`/dev/components` §02) renders the real `TopBar`, `BottomTabBar`, `SellFab`, gate triggers, account swatches and hub tiles — update it with every shell change.

## Documented DS deviations

Pill hidden on the two wizards and the message thread (each keeps an explicit exit); tab labels `--color-surface-900` and the Inbox dot `--color-accent-700` (the DS sand-800 / accent-500 swatches fail contrast on parchment); detail bar shows the page title rather than the word "Nessi"; md icon rail retired at 768–1023 (pill + detail bar instead); cart icon kept in the TopBar with its count.

## Related

- `src/features/context/CLAUDE.md` — context store, revocation
- `src/features/notifications/CLAUDE.md` — list key, unread count, `/dashboard/notifications`
- `src/features/dashboard/CLAUDE.md` — Account hub
- `src/features/auth/CLAUDE.md` — forms rendered inside `AuthModals`
- `docs/launch-checklist.md` — SP1 deferrals (summary endpoint, toast live-region, notification pagination)
````

- [ ] **Step 4: Run the check**

Run: `pnpm exec prettier --write src/features/shell/CLAUDE.md && grep -c "AuthQueryListener\|SHELL_ROUTES\|useShellStore\|--shell-bottom-inset" src/features/shell/CLAUDE.md && ! grep -n -i "navbar" src/features/shell/CLAUDE.md`
Expected: a count `≥ 12`; the negated grep prints nothing (the file must not reintroduce the word the step-8 gate removes everywhere else).

- [ ] **Step 5: Format check**

Run: `pnpm exec prettier --check src/features/shell/CLAUDE.md`
Expected: `All matched files use Prettier code style!`

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/CLAUDE.md
git commit -m "docs(shell): write the shell feature CLAUDE.md"
```

---

### Task 8.5: Root `CLAUDE.md` — Routing, Authentication, Key Directories, State Management

**Files:**

- Modify: `CLAUDE.md` — six edits, **each located by its content, not by line number**:
  1. the **Routing** paragraph under `## Architecture`
  2. the **Authentication** bullet list under it
  3. the image-rendering bullet beginning ``- **Use `width`/`height`** for fixed-size inline images``
  4. the `` - `src/features/notifications/` `` line in the **Key Directories** list
  5. insert the shell + dashboard directory lines after `` - `src/features/context/` ``
  6. the `- **Client state (UI/app state):**` bullet under **State Management**
     **Do not restore line numbers here.** This file's line numbers drifted twice on 2026-09-02 alone (commit `4914eef` added a per-route image-limits table; a later commit added the redesign-mission section), and a stale `:125` landed inside the account-deletion cascade block — whose storage-cleanup caveat must not be overwritten.

**Interfaces:**

- Consumes: names from `src/features/shell/CLAUDE.md` (Task 8.4).
- Produces: none.

- [ ] **Step 1: Failing check**

Run: `grep -n "/watchlist\` to \`/\`\|navbar avatar\|30s polling" CLAUDE.md`
Expected before: three hits (lines 26, 78, 125).

- [ ] **Step 2: Confirm**

Run the command above. Expected: FAIL (hits present).

- [ ] **Step 3: Edit**

Line 26 (the paragraph starting `Next.js App Router with a `(frontend)` route group`) — replace the whole paragraph with:

```markdown
Next.js App Router with a `(frontend)` route group for all UI pages. No Pages Router usage. Route protection handled by `proxy.ts` — unauthenticated users requesting `/dashboard/*` or `/shop/transfer/*` are redirected to `/?login=true&returnTo=<encoded pathname + search>`; the shell's `AuthQueryListener` opens the login dialog and, after sign-in, continues to `returnTo`. Persistent chrome (TopBar, BottomTabBar, dialogs, the single `main#main-content`) is rendered by `AppShell` in `src/features/shell/`; every page declares its chrome in `src/features/shell/config/routes.ts` (`SHELL_ROUTES`), renders a `<div>` root with exactly one `<h1>`, never renders `<main>`, and never links to `/auth/login` or `/register` (see `src/features/shell/CLAUDE.md`).
```

Lines 30–35 (the six Authentication bullets from `- **Cookie-based sessions**` to ``- `src/features/auth/context.tsx` provides``) — replace with:

```markdown
- **Cookie-based sessions** via `@supabase/ssr` — no localStorage
- **proxy.ts** refreshes Supabase sessions on every request and guards `/dashboard/*` and `/shop/transfer/*` — guests are sent to `/?login=true&returnTo=<encoded path>` (never a silent bounce)
- **Login/Register dialogs are shell-owned** — `AuthModals` (`src/features/shell/components/auth-modals/`) renders both `Modal`s from `useAuthModalStore`. Open them from anywhere with `useAuthModalStore.getState().openLogin({ continueWith })` / `openRegister(inviteToken, { continueWith })`, always passing where the user was going (`{ kind: 'href', href }` or `{ kind: 'sell' }`) so sign-in continues without a second tap. Guest gates on the tab bar and Sell FAB use `useShellStore.getState().openGate(reason, opener, continueWith)` (`NavGateSheet` below `lg`, the login dialog at `lg`)
- **URL params** `?login=true`, `?register=true[&invite=]`, `?verified=true`, `?auth_error=true`, `?account_deleted=true` and `?returnTo=` are consumed (toast/dialog + `history.replaceState` strip) by `AuthQueryListener`, the only `useSearchParams` consumer; `returnTo` must be a same-origin path (`sanitizeReturnTo`)
- **Session-wide effects** — guest cart / recently-viewed merges, the two Supabase Realtime channels, the online heartbeat, context-change query invalidation and the sign-out watcher live in `SessionEffects` (mounted once by `AppShell`). Never mount those hooks elsewhere
- **Logout** goes through `useLogout(redirectTo = '/')`: `setSigningOut(true)` → `useContextStore.getState().reset()` → `logout()` → hard redirect
- **Server-side:** API routes use server client from `src/libs/supabase/server.ts` (user JWT from cookies)
- **Client-side:** Components use browser client from `src/libs/supabase/client.ts`
- **Admin operations:** Registration uses admin client from `src/libs/supabase/admin.ts` (bypasses RLS)
- `src/features/auth/context.tsx` provides `useAuth()` hook wrapping Supabase session state
```

The image-rendering bullet — before: ``- **Use `width`/`height`** for fixed-size inline images (navbar avatar at 32x32)``
after: ``- **Use `width`/`height`** for fixed-size inline images (e.g. the 32×32 seller thumbnail in a cart group header)``

The notifications directory line — before: ``- `src/features/notifications/` — Notifications domain: bell icon, activity feed, unread badges, server-side dispatch, 30s polling (see its CLAUDE.md)``
after: ``- `src/features/notifications/` — Notifications domain: `/dashboard/notifications` page (Load more to the 100-row cap), unread dot on the TopBar avatar, Supabase Realtime invalidation, server-side dispatch (see its CLAUDE.md)``

After line 131 (the ``- `src/features/context/` — Context switching …`` line) insert:

```markdown
- `src/features/shell/` — App shell: route registry (`config/routes.ts`), `AppShell`, TopBar/BottomTabBar orchestration hooks, `useAuthModalStore` + `useShellStore`, `SessionEffects`, `AuthQueryListener`, `AuthModals`, sell entry + nav gates, context sheet (see its CLAUDE.md)
- `src/features/dashboard/` — Account hub at `/dashboard`: `AccountHub`, `useHubSummary` (the `enabled` matrix), `deriveHubStats`, KPI / quick-action / sparkline tiles (see its CLAUDE.md)
```

The `- **Client state (UI/app state):**` bullet — append after ``(`useStore.use.propertyName()`).``: ``Shell UI state (search overlay, gates, account menu, context sheet, pending sell) lives in `src/features/shell/stores/`; auth dialogs in `src/features/shell/stores/auth-modal-store.ts`.``

- [ ] **Step 4: Run the check**

Run: `pnpm exec prettier --write CLAUDE.md && ! grep -n "/watchlist\` to \`/\`\|navbar avatar\|30s polling" CLAUDE.md && ! grep -n -i "navbar" CLAUDE.md && grep -c "src/features/shell/" CLAUDE.md`Expected: both negated greps print nothing; count`≥ 3`.

- [ ] **Step 5: Format check**

Run: `pnpm exec prettier --check CLAUDE.md`
Expected: `All matched files use Prettier code style!`

- [ ] **Step 6: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: update root CLAUDE.md routing and authentication for the shell"
```

---

### Task 8.6: `features/context/CLAUDE.md` + `features/auth/CLAUDE.md` — listener location, dialog and logout owners

**Files:**

- Modify: `src/features/context/CLAUDE.md:11`, `:48`, `:67`, `:92`, `:96-101`
- Modify: `src/features/auth/CLAUDE.md:19`, `:24`, `:30`, `:44`, `:82`, insert after `:85`

**Interfaces:**

- Consumes: `ContextRevocationListener` mounted in `src/libs/providers.tsx:18`; `useShellIdentity`, `ContextSwitcher`, `ContextSheet`, `useContextSwitch`, `SessionEffects`, `useLogout`, `useIsMounted`, `AuthModals`, `AuthQueryListener`, `useAuthModalStore`, `sanitizeReturnTo`.
- Produces: none.

Each edit below is anchored on the quoted "before" text; the line numbers are from `7fe1aa1` and are a convenience only — match on the text.

- [ ] **Step 1: Failing check**

Run: `grep -n -i -E "navbar|mounted( once)? in (the )?dashboard layout|dashboard-mounted" src/features/context/CLAUDE.md src/features/auth/CLAUDE.md`
Expected before: 9 hits — context 11 (`mounted in the dashboard layout`), 48 (`Navbar`), 67 (`mounted in dashboard layout`), 92 (`Dashboard-mounted`), 96, 98, 100 (`navbar`), 101 (`mounted once in the dashboard layout`); auth 44 (`navbar`).

- [ ] **Step 2: Confirm**

Run the command above. Expected: FAIL (hits present).

- [ ] **Step 3: Edit**

`src/features/context/CLAUDE.md`:

Line 11 — before: `- **components/context-revocation-listener.tsx** — React component mounted in the dashboard layout that listens for the revocation `CustomEvent` and triggers a toast notification + navigation back to the member dashboard`
after: ``- **components/context-revocation-listener.tsx** — React component mounted once in `src/libs/providers.tsx` (`Providers`), so it is live on every route; listens for the revocation `CustomEvent` and triggers a toast notification + navigation back to the member dashboard``

Line 48 — before: ``- **Navbar** (`src/components/navigation/navbar/`) — displays active identity (member or shop avatar/name), shows context switch dropdown items for available shops``
after:

```markdown
- **Shell** (`src/features/shell/`) — `useShellIdentity` renders the active identity (member or shop avatar/name) in the TopBar `AccountTrigger` / `AccountMenu`; `ContextSwitcher` (inside the lg account popover and the global `ContextSheet`, opened via `useShellStore.getState().openContextSheet()`) is the only switch UI; `useContextSwitch` wraps `switchToShop` / `switchToMember` with the "Now acting as {name}" toast; `SessionEffects` subscribes to this store and invalidates `['messages']` and `['orders']` on every context change, whichever component wrote the store
```

Line 67 — before: `  → ContextRevocationListener (mounted in dashboard layout) receives the event`
after: `  → ContextRevocationListener (mounted once in Providers) receives the event`

Line 92 (table row for `context-revocation-listener.tsx`) — replace the Role cell `Dashboard-mounted listener; shows toast and navigates on revocation event` with ``Mounted once in `Providers`; shows toast and navigates on revocation event``

Lines 96–101 (the six "Key Patterns" bullets from `- **Navbar integration**` to `- **Revocation listener placement**`) — replace with:

```markdown
- **Shell integration** — `useShellIdentity` reads `activeContext` via selectors and resolves the shop through `useShop(shopId)` in shop context (member identity while it loads); `isReady` gates the avatar so there is no guest → member flash
- **Dashboard-wide consumption** — the active context is read by the dashboard layout, `useHubSummary` and feature components to determine which data source (member vs. shop) to query; hooks that can 403 in shop context are enabled from `useShopPermissions().isPending` + `hasAccess`
- **Logout cleanup** — `useLogout()` (`src/features/shell/hooks/use-logout.ts`) sets `signingOut`, calls `useContextStore.getState().reset()`, then `logout()`; do not hand-roll this order elsewhere
- **Cross-refresh persistence** — localStorage ensures the active context survives page refreshes without requiring a re-selection
- **Hydration safety** — context-dependent rendering sits behind `useIsMounted()` (`src/features/shared/hooks/use-is-mounted.ts`) to prevent SSR/client hydration mismatches
- **Revocation listener placement** — `ContextRevocationListener` is mounted once in `Providers` (`src/libs/providers.tsx`), so it is present on every route for the whole session
- **Staleness after a switch** — handled once by the `SessionEffects` store subscription; any new context-dependent query must still include `contextKey` in its key or it shows cached data until that invalidation runs
```

`src/features/auth/CLAUDE.md`:

Line 19 — before: ``2. `proxy.ts` redirects unauthenticated users away from `/dashboard/*` routes``
after: `` 2. `proxy.ts` redirects unauthenticated users away from `/dashboard/*` and `/shop/transfer/*` to `/?login=true&returnTo=<encoded pathname + search>`; the shell's `AuthQueryListener` opens the login dialog and, after sign-in, `AuthModals` pushes the sanitised `returnTo` ``

Line 24 — before: ``7. After successful login, `LoginForm` calls `onSuccess` (closes modal, user stays on current page). Onboarding is handled by a persistent banner — not a redirect gate.``
after: ``7. After successful login, `LoginForm` calls `onSuccess`; `AuthModals.handleLoginSuccess` closes the dialog and takes the store's continuation exactly once (`{ kind: 'href' }` → `router.push(href)`, `{ kind: 'sell' }` → `pendingSell` consumed by `SellEntryController`); with no continuation the user stays on the current page. Onboarding is handled by a persistent banner — not a redirect gate.``
(Line 25 is blank and stays blank.)

Line 30 — the bullet starting ``- **`/api/auth/callback`** (GET) -- Simplified for backwards compatibility.`` — append to the end of that bullet: ``Its `?verified=true` / `?auth_error=true` redirect params are consumed (toast, and the login dialog for guests) and stripped by `AuthQueryListener`.``
(Line 31 is the `/api/auth/delete-account` bullet — leave it untouched.)

Line 44 — before: `- **No dedicated login/register pages** -- Login and registration are modal-based, rendered in the navbar.`
after: ``- **No dedicated login/register pages** -- Login and registration are modal-based, rendered by `AuthModals` (`src/features/shell/components/auth-modals/`) and driven by `useAuthModalStore` (`openLogin({ returnFocusTo, continueWith })` / `openRegister(inviteToken, opts)` / `switchToLogin` / `switchToRegister` / `close`). The URL contract `?login=true[&returnTo=]` and `?register=true[&invite=]` is consumed by `AuthQueryListener`. Never link to `/auth/login` or `/register`.``

Line 82 — before: ``- Route protection: `proxy.ts` guards routes in both directions -- unauthenticated users redirected from `/dashboard/*` to `/`, authenticated users redirected from guarded auth pages to `/`; `/auth/reset-password` is excluded from this guard (needed during recovery)``
after: ``- Route protection: `proxy.ts` guards routes in both directions -- unauthenticated users are redirected from `/dashboard/*` and `/shop/transfer/*` to `/?login=true&returnTo=<path>`, authenticated users redirected from guarded auth pages to `/`; `/auth/reset-password` is excluded from this guard (needed during recovery)``

After line 85 (`- Validation split: Yup schemas for client-side forms, pure functions for server-side API routes (no shared dependency)`) add:

```markdown
- Logout: `useLogout(redirectTo)` from `src/features/shell/hooks/use-logout.ts` is the single implementation (sets `signingOut`, resets the context store, calls `logout()`, hard-redirects); account deletion uses `useLogout('/?account_deleted=true')` and `AuthQueryListener` shows the "Your account has been deleted" toast
```

- [ ] **Step 4: Run the check**

Run: `pnpm exec prettier --write src/features/context/CLAUDE.md src/features/auth/CLAUDE.md && ! grep -n -i -E "navbar|mounted( once)? in (the )?dashboard layout|dashboard-mounted" src/features/context/CLAUDE.md src/features/auth/CLAUDE.md && grep -c "AuthModals" src/features/auth/CLAUDE.md`
Expected: negated grep prints nothing (the remaining "read by the dashboard layout" in the Dashboard-wide consumption bullet is intentional and does not match); count `≥ 3`.

- [ ] **Step 5: Format check**

Run: `pnpm exec prettier --check src/features/context/CLAUDE.md src/features/auth/CLAUDE.md`
Expected: `All matched files use Prettier code style!`

- [ ] **Step 6: Commit**

```bash
git add src/features/context/CLAUDE.md src/features/auth/CLAUDE.md
git commit -m "docs(context,auth): point session and auth docs at the shell owners"
```

---

### Task 8.7: `features/notifications/CLAUDE.md` (link routes, list key, page cap) + `features/dashboard/CLAUDE.md` (hub)

**Files:**

- Modify (full rewrite): `src/features/notifications/CLAUDE.md`
- Modify (full rewrite): `src/features/dashboard/CLAUDE.md`

**Interfaces:**

- Consumes: `NOTIFICATIONS_PAGE_SIZE`, `NOTIFICATIONS_MAX`, `NOTIFICATIONS_LIST_KEY_PREFIX`, `notificationsListKey`, `NOTIFICATIONS_UNREAD_KEY` (`src/features/notifications/constants.ts`); `useNotifications(limit, enabled)`; `/dashboard/notifications` page; `useHubSummary`, `deriveHubStats`, `HubStats`, `SHOP_UPGRADE_*`/`HUB_*` constants, hub components (step 6). Only `new_message` notifications are dispatched today (`src/app/api/messaging/threads/[thread_id]/messages/route.ts:313` and `:338`, link `/dashboard/messages/{thread_id}`).
- Produces: none.

- [ ] **Step 1: Failing check**

Run: `grep -n "bell icon\|notification-bell\|notification-panel\|/messages/{thread_id}\|/listings/{slug}" src/features/notifications/CLAUDE.md; grep -c "useHubSummary" src/features/dashboard/CLAUDE.md`Expected before: hits at lines 5, 33–37, 42, 97, 98, 134, 135; dashboard count`0`. (Was "82, 90, 91, 126, 127" when this plan was written — step 1 edited this file above those lines. The `key: `['notifications']``alternation has been dropped from the grep: step 1 already migrated that doc line to`notificationsListKey(limit)`, so it can never match.)

- [ ] **Step 2: Confirm**

Run the command above. Expected: FAIL.

- [ ] **Step 3: Write both files**

`src/features/notifications/CLAUDE.md` (complete content):

````markdown
# Notifications Feature

## Overview

Per-user in-app notifications: an unread **dot** on the TopBar avatar (`['notifications', 'unread-count']`), the `/dashboard/notifications` page (list with "Load more" up to the API's 100-row cap), the latest five in the Account Hub Activity section, and mark-as-read. There is no bell and no count badge in the shell (DS: dots only); counts appear in `aria-label`s and inside the hub. Notifications are created server-side by other features as fire-and-forget side effects.

## Database Schema

### `notifications` table

| Column     | Type        | Default           | Notes                              |
| ---------- | ----------- | ----------------- | ---------------------------------- |
| id         | UUID        | gen_random_uuid() | PK                                 |
| user_id    | UUID        |                   | FK → auth.users, ON DELETE CASCADE |
| type       | TEXT        |                   | NOT NULL, one of NotificationType  |
| title      | TEXT        |                   | Nullable                           |
| body       | TEXT        |                   | Nullable                           |
| data       | JSONB       |                   | Nullable, arbitrary metadata       |
| link       | TEXT        |                   | Nullable, navigation target        |
| is_read    | BOOLEAN     | false             |                                    |
| created_at | TIMESTAMPTZ | NOW()             |                                    |

**RLS:** Users can only SELECT/UPDATE their own notifications. INSERT via admin client (cross-user notification creation).

**Index:** `(user_id, is_read, created_at)` for efficient unread count and paginated listing.

**Cap:** 100 notifications per user, enforced in `createNotificationServer` (prunes oldest on insert). The list API also clamps `limit` to 100 (`src/app/api/notifications/route.ts`).

## Notification Types

Link targets are app routes under the shell (`/dashboard/messages/{thread_id}`, `/listing/{id}`). Only `new_message` is dispatched today (from the messaging send/upload routes); the other rows are the intended targets for their features.

| Type              | Trigger                         | Link Target                       |
| ----------------- | ------------------------------- | --------------------------------- |
| `new_message`     | Message sent in thread          | `/dashboard/messages/{thread_id}` |
| `offer_received`  | Buyer submits offer             | `/dashboard/messages/{thread_id}` |
| `offer_accepted`  | Seller accepts offer            | `/dashboard/messages/{thread_id}` |
| `offer_declined`  | Seller declines offer           | `/dashboard/messages/{thread_id}` |
| `offer_expired`   | Offer TTL expires               | `/dashboard/messages/{thread_id}` |
| `item_sold`       | Listing purchased               | `/dashboard/orders/{id}`          |
| `order_shipped`   | Order marked shipped            | `/dashboard/orders/{id}`          |
| `order_delivered` | Order marked delivered          | `/dashboard/orders/{id}`          |
| `review_received` | Review left on profile          | `/dashboard/reviews`              |
| `price_drop`      | Watched listing price decreased | `/listing/{id}`                   |
| `listing_watched` | Someone watched your listing    | `/dashboard/listings`             |

## Architecture

### Constants (`constants.ts`)

- `NOTIFICATIONS_PAGE_SIZE = 20` — first page and "Load more" step
- `NOTIFICATIONS_MAX = 100` — the API cap; the page never asks for more
- `NOTIFICATIONS_LIST_KEY_PREFIX = ['notifications', 'list']` — prefix for `setQueriesData` / `getQueriesData`
- `notificationsListKey(limit)` → `['notifications', 'list', min(limit, NOTIFICATIONS_MAX)]`
- `NOTIFICATIONS_UNREAD_KEY = ['notifications', 'unread-count']`

### Types (`types/notification.ts`)

- `NotificationType` — string union of all 11 notification types
- `Notification` — row type
- `NotificationInsert` — insert type (omits id, is_read, created_at)
- `NotificationsResponse` — `{ notifications: Notification[], total: number }`

### Server Services (`services/notifications-server.ts`)

- `createNotificationServer(userId, type, payload)` — insert + 100-cap pruning (uses admin client)
- `getNotificationsServer(userId, limit, offset)` — paginated list, newest first
- `markAsReadServer(notificationId, userId)` — single mark-read with ownership check
- `markAllAsReadServer(userId)` — bulk mark-read
- `getUnreadCountServer(userId)` — count of unread notifications

### Client Services (`services/notifications.ts`)

Thin fetch wrappers using `@/libs/fetch` helpers:

- `getNotifications(limit?, offset?)` → `GET /api/notifications`
- `getUnreadCount()` → `GET /api/notifications/unread-count`
- `markAsRead(notificationId)` → `PATCH /api/notifications/{id}/read`
- `markAllAsRead()` → `PATCH /api/notifications/read-all`

### API Routes (`src/app/api/notifications/`)

| Route                             | Method | Purpose                         |
| --------------------------------- | ------ | ------------------------------- |
| `/api/notifications`              | GET    | List (`limit` ≤ 100, `offset`)  |
| `/api/notifications/unread-count` | GET    | Unread count for the avatar dot |
| `/api/notifications/[id]/read`    | PATCH  | Mark single as read             |
| `/api/notifications/read-all`     | PATCH  | Mark all as read                |

### Hooks (`hooks/`)

- `useNotifications(limit = NOTIFICATIONS_PAGE_SIZE, enabled = true)` — key `notificationsListKey(limit)` = `['notifications', 'list', limit]`; the hub uses `limit = 20`, the page grows `limit` by 20 per "Load more" up to 100 (each step re-requests from offset 0, so every cache entry keeps the `NotificationsResponse` shape)
  - Uses `placeholderData: keepPreviousData` so the notifications page's growing `limit` keeps the current list visible while the next page loads ("Load more" appends without a skeleton flash); the hub's fixed-limit call is unaffected
- `useUnreadNotificationCount(enabled?)` — key `['notifications', 'unread-count']`; no polling — driven by `useRealtimeNotifications`
- `useRealtimeNotifications(userId, enabled)` — Supabase Realtime subscription on the `notifications` table (channel `realtime-notifications-<uid>`); invalidates the `['notifications']` prefix and `['notifications', 'unread-count']` on INSERT (the subscription is `INSERT`-only; read-state changes reach the cache through the optimistic mark-read mutations). **Mounted once in `SessionEffects`** (`src/features/shell/components/session-effects/`) — never mount it elsewhere (a second mount shares the channel and tears it down on first unmount)
- `useMarkNotificationRead()` / `useMarkAllNotificationsRead()` — optimistic mutations: snapshot with `getQueriesData({ queryKey: NOTIFICATIONS_LIST_KEY_PREFIX })`, update every list entry with `setQueriesData` and the unread count, roll back each `[key, data]` pair on error, invalidate the `['notifications']` prefix on settle

### Components (`components/`)

- `notification-item/` — a thin adapter over the shared `NotificationRow` (`@/components/indicators/notification-row`) that supplies mark-read + link navigation; it owns no markup and no styles of its own. Click → `useMarkNotificationRead` + `router.push(link)`

### Page (`src/app/(frontend)/dashboard/notifications/`)

- `page.tsx` (server) — `metadata.title = 'Notifications'`
- `notifications-page.tsx` (client) — `limit` state from `NOTIFICATIONS_PAGE_SIZE`; "Mark all as read"; the shared `Pagination` (`@/components/controls/pagination`) supplies Load more **and auto-load on scroll**, shown while `total > notifications.length && limit < NOTIFICATIONS_MAX`; at the cap the line "Showing your latest 100 notifications" replaces the control. The results counter is deliberately NOT wired up here: the API serves at most `NOTIFICATIONS_MAX` (100) rows while `total` counts every notification, so at the cap it would read "Showing 100 of 150" and promise fifty that will never arrive. Empty state "All caught up" via the shared `EmptyState`; `ErrorState` with Retry. Loading is `SkeletonGroup` + `SkeletonCircle` + `SkeletonText`, not a local shimmer
- Registered in the shell route registry as a detail page ("Notifications" → back to `/dashboard`) and listed in both SideNav lists; reachable from the Account Hub (quick action + Activity "See all") and the lg account popover

### Utils (`utils/`)

- `notification-config.ts` — Maps NotificationType → icon + color. Also resolves the design system's five short aliases (`sale`/`offer`/`message`/`price-drop`/`review`) and returns a generic-bell fallback for an unrecognized type rather than throwing
- `dispatch-notification.ts` — Fire-and-forget wrapper for cross-feature use
- `browser-notifications.ts` — Wrapper for the Web Notifications API

## Key Patterns

- **Admin client for inserts:** Notifications are created for other users, bypassing RLS
- **Fire-and-forget dispatch:** `void dispatchNotification(...)` pattern — never blocks parent operation
- **Supabase Realtime (no polling):** `SessionEffects` owns the subscription; `useUnreadNotificationCount` has no `refetchInterval`
- **Optimistic UI on the list prefix:** mark-read mutations update every `['notifications', 'list', *]` entry and the unread count immediately, revert on error — the page and the hub Activity section repaint before the round-trip
- **Signals:** the shell shows a dot only (`useShellBadges().accountDot`); numeric counts appear in `aria-label`s and inside the hub's `QuickActionCard`
- **100-notification cap:** enforced at the application layer in `createNotificationServer` and stated on the page; true offset pagination is a launch-checklist item

## Directory Structure

```
src/features/notifications/
├── CLAUDE.md
├── constants.ts
├── index.ts
├── types/
│   └── notification.ts
├── services/
│   ├── notifications-server.ts
│   └── notifications.ts
├── hooks/
│   ├── use-notifications.ts
│   ├── use-unread-notification-count.ts
│   ├── use-realtime-notifications.ts
│   ├── use-mark-notification-read.ts
│   └── use-mark-all-notifications-read.ts
├── components/
│   └── notification-item/
└── utils/
    ├── notification-config.ts
    ├── dispatch-notification.ts
    └── browser-notifications.ts
```

## Related Features

- **Shell** (`src/features/shell/`) — avatar dot, `SessionEffects` realtime ownership, route registry entry for `/dashboard/notifications`
- **Dashboard** (`src/features/dashboard/`) — Activity section renders the latest five from the shared `['notifications', 'list', 20]` entry
- **Messaging** — `new_message` notifications dispatched from the message send and upload routes
- **Watchlist** — `price_drop` notifications (future integration)
````

`src/features/dashboard/CLAUDE.md` (complete content):

```markdown
# Dashboard Feature

## Overview

The Account Hub at `/dashboard` — a single-column (max-width `var(--width-column)`) page built from the finished DS dashboard components with **zero new endpoints**. `src/app/(frontend)/dashboard/page.tsx` is a thin `'use client'` wrapper rendering `<AccountHub />`, which renders a `<div>` root with the page `<h1>` (the shell owns `main`). Everything context-dependent sits behind `useIsMounted()` + `!authLoading`.

## Architecture

- **components/account-hub/** — page body; calls `useHubSummary()` once and composes the sections below
- **components/hub-header/** — `Avatar size="lg"`, `<h1>Welcome back, {name}</h1>` (member) or `<h1>{shop_name}</h1>` (shop, plus "Logged in as {member}"), "View profile" / "View shop page", and a `SettingsRow type="nav"` "Acting as {name} · Switch" → `useShellStore.getState().openContextSheet()` when `shops.length > 0`
- **components/hub-kpi-grid/** — `{ tiles: HubKpiTile[]; note?: string }`, 2×2 at base, 4-up at md; `HubKpiTile = { id, label, value, trend?, isLoading? }`
- **components/hub-quick-actions/** — `{ actions: HubQuickAction[] }` rendering `QuickActionCard`s; `HubQuickAction = { id, icon, label, href, badge?, badgeLabel?, subtitle?, badgeLoading? }` (`badgeLoading` renders the reserved `—` badge slot with `aria-busy` while a count query loads; there is no `highlighted` prop)
- **components/hub-sales-card/** — `{ weeklyOrders, ordersLast8Weeks, ordersThisWeek }`; `Sparkline` + sr-only "{n} orders in the last 8 weeks, {m} this week"
- **components/hub-activity/** — latest `HUB_ACTIVITY_LIMIT` (5) `NotificationItem` rows (a thin adapter over the shared `NotificationRow`), "See all" → `/dashboard/notifications`, empty "No activity yet", `ErrorState` + Retry. Its loading state is `SkeletonGroup` + `SkeletonCircle` + `SkeletonText` on the raised card, so the ground does not jump when data arrives
- **components/hub-skeleton/** — composes the shared `SkeletonGroup` from `@/components/indicators/skeleton`, which renders a single `<div role="status" aria-busy="true">` carrying a `<span class="sr-only">Loading your dashboard</span>` — the role and `aria-busy` are on the **same** element, not a `<section>` wrapping a separate `<p role="status">`. The bones are `Skeleton` / `SkeletonText` / `SkeletonCircle` on `--color-surface-600`, not `--surface-sunken` blocks
- **components/kpi-stat-tile/** — label + value + optional trend; `isLoading` renders `—` with `aria-busy`
- **components/quick-action-card/** — icon + label + badge + chevron link; the link is named by `aria-labelledby` (label only) and `subtitle` + `badgeLabel` are folded into the accessible description via `aria-describedby`
- **components/sparkline/** — SVG micro-chart, `aria-hidden`, colour via `style={{ stroke }}` (default `var(--color-primary-400)`)
- **components/shop-upgrade-prompt/** — conversion card for the shop upgrade
- **hooks/use-hub-summary.ts** — client-side composition of every hub query with the `enabled` matrix below; returns `HubSummary`
- **utils/derive-hub-stats.ts** — pure reducers: `deriveHubStats({ listings, sellerOrders, buyerOrders, now })` → `HubStats`; `isShopUpgradeSnoozed(now)` / `snoozeShopUpgrade(now)`
- **constants.ts** — `SHOP_UPGRADE_DISMISSED_KEY = 'nessi-shop-upgrade-dismissed-until'`, `SHOP_UPGRADE_SNOOZE_MS` (30 days), `SHOP_UPGRADE_MIN_ACTIVE_LISTINGS = 3`, `SHOP_UPGRADE_MIN_SALES = 1`, `HUB_ACTIVITY_LIMIT = 5`, `HUB_SPARKLINE_WEEKS = 8`

## `useHubSummary` — the `enabled` matrix

Let `isMemberCtx = mounted && activeContext.type === 'member'`, `isShopCtx = mounted && activeContext.type === 'shop'`, `permsReady = !permissions.isPending`, `can(f) = isShopCtx && permsReady && hasAccess(permissions, f)`, `isSeller = member?.is_seller === true`. **Every hook call in the hook appears in this table; a hook not in the table is not called from the hub.** The hub must never trigger a 403 in shop context (a 403 causes context revocation).

| Hook                                          | Key                                         | Can 403?                         | `enabled`                                                  |
| --------------------------------------------- | ------------------------------------------- | -------------------------------- | ---------------------------------------------------------- |
| `useMember(user.id, …)`                       | `['members', id]`                           | no                               | `!!user`                                                   |
| `useShopsByMember(user.id, …)`                | `['shops', 'member', id]`                   | no                               | `!!user`                                                   |
| `useShop(shopId, …)`                          | `['shops', id]`                             | no                               | `isShopCtx`                                                |
| `useShopPermissions(shopId)`                  | `['shops', id, 'my-permissions']`           | no                               | internal `!!shopId`                                        |
| `useSellerListings(undefined, …)`             | `['listings', 'seller', contextKey, undef]` | membership only                  | `isMemberCtx ? isSeller : can('listings')`                 |
| `useSellerOrders(undefined, …)`               | `['orders', 'seller', undefined]`           | no (member-scoped)               | `isMemberCtx && isSeller` — never in shop ctx              |
| `useOrders(…)`                                | `['orders']`                                | no                               | `isMemberCtx`                                              |
| `useWatchlist(…)`                             | `['watchlist']`                             | no                               | `isMemberCtx`                                              |
| `useFollowing(undefined, …)`                  | `['follows', 'following', undefined]`       | no                               | `isMemberCtx`                                              |
| `useUnreadCount(…)`                           | `['messages', 'unread-count']`              | **yes** (shop w/o `messaging`)   | `isMemberCtx \|\| can('messaging')`                        |
| `useUnreadNotificationCount(…)`               | `['notifications', 'unread-count']`         | no                               | `isAuthenticated`                                          |
| `useNotifications(NOTIFICATIONS_PAGE_SIZE,…)` | `['notifications', 'list', 20]`             | no                               | `isAuthenticated`                                          |
| `useSellerBalance(…)`                         | `['stripe', 'balance']`                     | **yes** (`!is_stripe_connected`) | `isMemberCtx && isSeller && !!member?.is_stripe_connected` |
| `useShopInvites(id \| undefined)`             | `['shops', id, 'invites']`                  | **yes** (`members:view`)         | pass `can('members') ? shopId : undefined`                 |
| `useOwnershipTransfer(id \| undefined)`       | `['shops', id, 'ownership-transfer']`       | **yes** (`members:view`)         | pass `can('members') ? shopId : undefined`                 |
| `useShopMembers(shopId, …)`                   | `['shops', id, 'members']`                  | no                               | `can('members')`                                           |

`HubSummary` also exposes `stats = deriveHubStats(...)` and `showShopUpgrade = isSeller && !hasShops && (stats.activeListings >= 3 || stats.salesCount >= 1) && !isShopUpgradeSnoozed()`, where `hasShops = shopsLoading || shops.length > 0` (loading counts as "has shops" to avoid a CTA flash).

## `deriveHubStats` (`HubStats`)

`activeListings`, `draftListings`, `totalViews` (Σ `view_count`), `totalWatchers` (Σ `watcher_count`), `toShip` (seller orders `status === 'paid'`), `pendingEscrowCents` (Σ `amount_cents − nessi_fee_cents` where `escrow_status === 'held'`), `salesThisMonth` / `salesLastMonth` / `salesTrend` (`{ direction, value: '+12%', period: 'vs last month' }`, `null` when both months are 0 — the only tile with an honest trend), `salesCount`, `weeklyOrders` (8 buckets, oldest → newest), `ordersLast8Weeks`, `ordersThisWeek`, `nonEmptyWeeks` (sales card shows when ≥ 2), `buyerActiveOrders` (paid/shipped/delivered/verification), `awaitingConfirmation` (delivered/verification without `buyer_accepted_at`).

## Sections

**Member context:** HubHeader · Attention (`InlineBanner variant="warning" announce="none"` "Finish setting up your profile" → `/onboarding` when `!onboarding_completed_at`; `MemberCompleteness`) · KPI grid (Active listings, To ship, Pending escrow, Sales this month) for sellers, `StartSellingCta` for non-sellers (opens the shell's shared `SellerOnboardingModal` via `useShellStore.getState().openSellerOnboarding()`) · Sales card (seller, ≥ 2 non-empty weeks) · Quick actions (Messages, Notifications, Orders, Saved, Following, Listings*, Sales*, Payouts\*\*, Account settings — \*seller, \*\*seller ∧ Stripe ∧ member ctx) · Grow (`ShopUpgradePrompt` when `showShopUpgrade`, `onDismiss` snoozes 30 days; else `CreateShopCta` when `!hasShops`) · Activity · `RecentlyViewedStrip` · Log out (`useLogout()`).

**Shop context:** header with the shop avatar and "Logged in as {member}"; KPI tiles from the context-scoped `useSellerListings()` only (Active, Drafts, Total views, Watchers — no trend) when `can('listings')`; quick actions gated with `can()`: Messages (`messaging`), Notifications (always — the only route to `/dashboard/notifications` below lg in shop context), Listings (`listings`), Roles (`members`; badge = pending invites), Shop settings (`shop_settings`), Team "N of 5 members" (`members`). **No Sales quick action and no sales/escrow/payout tiles** — `/api/orders/seller` and `/api/stripe/*` are member-scoped; the grid shows the note "Shop sales reporting is coming — your personal sales are under your member profile". Rendering waits for `permsReady`.

## States

- **Loading:** `HubSkeleton`; the header renders immediately from the cached `['members', id]`; quick actions reserve their badge slot (no layout shift)
- **Error:** per-section `ErrorState` with Retry calling that query's `refetch`; one failing endpoint never blanks the hub
- **Empty:** a seller with 0 listings sees "0" tiles and a "Create your first listing" primary `Button` (`useSellEntry`) in the `.emptySeller` panel under the KPI grid. Empty seller state renders a primary Button panel (spec §5 'highlighted action'), not a highlighted quick-action card; HubQuickAction has no highlighted prop.

## Rules

- Badges render `—` while loading so tests can distinguish states
- Never surface `members.total_transactions / average_rating / review_count` or the `shops.*` equivalents (never written by app code)
- Gate on `useShopPermissions().isPending`, never `isLoading`
- Context switching from the hub goes through `useShellStore.getState().openContextSheet()`; switching never navigates

## Future

`GET /api/dashboard/summary` (context-aware via `X-Nessi-Context`, validated with `requireShopPermission(request, 'listings', 'view')`, key `['dashboard', 'summary', contextKey]`) to collapse the ~8 requests and unlock shop sales, pending offers and price-drop counts — tracked in `docs/launch-checklist.md`. `services/analytics.ts` and `hooks/use-dashboard.ts` are reserved for it.
```

- [ ] **Step 4: Run the check**

Run: `pnpm exec prettier --write src/features/notifications/CLAUDE.md src/features/dashboard/CLAUDE.md && ! grep -n "bell icon\|notification-bell\|notification-panel\|/messages/{thread_id}\|/listings/{slug}" src/features/notifications/CLAUDE.md && ! grep -n -i "navbar" src/features/notifications/CLAUDE.md src/features/dashboard/CLAUDE.md && grep -c "useHubSummary" src/features/dashboard/CLAUDE.md`
Expected: both negated greps print nothing; count `≥ 3`.

- [ ] **Step 5: Format check**

Run: `pnpm exec prettier --check src/features/notifications/CLAUDE.md src/features/dashboard/CLAUDE.md`
Expected: `All matched files use Prettier code style!`

- [ ] **Step 6: Commit**

```bash
git add src/features/notifications/CLAUDE.md src/features/dashboard/CLAUDE.md
git commit -m "docs(notifications,dashboard): document the notifications page, list key and account hub"
```

---

### Task 8.8: `features/cart`, `features/recently-viewed`, `features/shops` CLAUDE.md — SessionEffects / AuthQueryListener / useAuthModalStore

**Files:**

- Modify: `src/features/cart/CLAUDE.md:65`, `:87-89`, `:167`, append one bullet after `:50`
- Modify: `src/features/recently-viewed/CLAUDE.md:17`, `:36`, `:48`
- Modify: `src/features/shops/CLAUDE.md:78`, `:308-326`

**Interfaces:**

- Consumes: `SessionEffects`, `AuthQueryListener`, `AuthModals`, `useAuthModalStore` (`inviteToken`, `openRegister`, `close`, `switchToLogin`), `CartIcon tone`, `useShopPermissions().isPending`, `--shell-bottom-inset`.
- Produces: none.

- [ ] **Step 1: Failing check**

Run: `grep -n -i "navbar" src/features/cart/CLAUDE.md src/features/recently-viewed/CLAUDE.md src/features/shops/CLAUDE.md`
Expected before: 11 hits (cart 65, 87; recently-viewed 17, 36, 48; shops 310, 315, 316, 318, 319, 324).

- [ ] **Step 2: Confirm**

Run the command above. Expected: FAIL.

- [ ] **Step 3: Edit**

`src/features/cart/CLAUDE.md`:

After line 50 (``- **Client services** — Thin `@/libs/fetch` wrappers calling future `/api/cart/*` routes. No direct Supabase usage on client.``) add:

```markdown
- **Bottom inset** — the mobile sticky checkout bar uses `bottom: var(--shell-bottom-inset); padding-bottom: calc(<own padding> + var(--shell-bottom-safe))`, so it floats above the shell's BottomTabBar on `/cart` (the pill stays visible there by design)
```

Line 65 (the `useCartMerge()` table row) — replace the last cell `— fire-and-forget, wired into Navbar` with ``— fire-and-forget, mounted once in `SessionEffects` (`src/features/shell/components/session-effects/`)``

Lines 87–89 (the CartIcon paragraph `` `components/cart-icon/index.tsx` — Client component … `` and the `**Props:** None — reads count internally via `useCartBadgeCount()`.` line, with the blank line between them) — replace with:

```markdown
`components/cart-icon/index.tsx` — Client component (`'use client'`) that renders a linked shopping bag icon with a badge count overlay. Rendered in the TopBar `actions` slot by `AppShell` (`src/features/shell/components/app-shell/`) with `tone="light"` on every width.

**Props:** `tone?: 'dark' | 'light'` (default `'dark'`; `'light'` renders the icon `--color-white` at 0.85 opacity with a `2px solid var(--surface-page)` focus ring for the green bar — the badge stays accent-500 with `--color-neutral-900` text), `className?`. Reads the count internally via `useCartBadgeCount()`.
```

Line 167 — before: `- Guest: minimal item list with "Sign in to checkout" CTA`
after: ``- Guest: minimal item list with a "Sign in to checkout" `Button` that calls `useAuthModalStore.getState().openLogin()` (no `/auth/login` link)``

`src/features/recently-viewed/CLAUDE.md`:

Line 17 — replace the trailing `Wired into the Navbar.` with ``Mounted once in `SessionEffects` (`src/features/shell/components/session-effects/`).``

Line 36 (the `useRecentlyViewedMerge()` table row) — replace `No toast — passive tracking. Wired into Navbar` with `` No toast — passive tracking. Mounted in `SessionEffects` ``

Line 48 — replace `` `useRecentlyViewedMerge()` in the Navbar watches `` with `` `useRecentlyViewedMerge()` in `SessionEffects` watches ``

`src/features/shops/CLAUDE.md`:

Line 78 (the `useShopPermissions(shopId)` table row) — replace the Purpose cell `Current user's permissions and role for a shop (hooks/use-shop-permissions.ts)` with ``Current user's permissions and role for a shop; returns `{ permissions, role, isLoading, isPending }` — `isPending = !!shopId && data === undefined && !isError` is true before the first response while `permissions` is still the all-`'none'` default; the shell and the Account Hub gate fallible hooks on `isPending`, never `isLoading` (hooks/use-shop-permissions.ts)``

Lines 308–326 (from `## Invite Auto-Accept (New User Registration)` through the ``- **`acceptShopInvite`** is reused …`` bullet; line 327 is blank and line 328 is `## Shop Roles`) — replace with:

```markdown
## Invite Auto-Accept (New User Registration)

When an unauthenticated user lands on `/invite/[token]`, the `InviteAccept` component shows both "Sign Up" and "Sign In" buttons. The "Sign Up" button navigates to `?register=true&invite={token}`, which the shell's `AuthQueryListener` (`src/features/shell/components/auth-query-listener/`) consumes.

### Flow

1. User clicks "Sign Up" on invite page → URL gets `?register=true&invite={token}`
2. `AuthQueryListener` reads the params once auth has resolved: a guest gets `useAuthModalStore.getState().openRegister(token)`; an already-authenticated user is sent to `router.replace('/invite/{token}')` so the invite page handles acceptance. The params are stripped with `history.replaceState`
3. `inviteToken` lives in `useAuthModalStore` and is threaded: `AuthModals` → `RegisterForm` → `OtpInput` (via props)
4. After `verifyOtp()` succeeds in `OtpInput`, if `inviteToken` is present, `acceptShopInvite(inviteToken)` is called
5. On accept success: `onInviteAccepted({ shopName })` fires → `AuthModals` shows the "You've joined {shopName}!" toast and `router.push('/dashboard')` (any post-login continuation is discarded)
6. On accept failure: error is silently caught — account creation is never blocked. `AuthModals` shows an error toast suggesting manual acceptance

### Key Design Decisions

- **URL query params** for token transport — no localStorage, no context providers
- **Invite token lives in `useAuthModalStore.inviteToken`** — cleared by `close()` and by `switchToLogin()`
- **Failure is never blocking** — all accept calls are wrapped in try/catch
- **`acceptShopInvite`** is reused from `services/shop-invites.ts` (same function used by the manual accept button)
- **Switching shops from the account page** — the "You own shops" links in the delete-account modal call `useContextSwitch().switchToShop(shop.id, shop.shop_name)` before navigating to `/dashboard/shop/settings`, so `ShopRouteGuard` no longer bounces them
```

- [ ] **Step 4: Run the check**

Run: `pnpm exec prettier --write src/features/cart/CLAUDE.md src/features/recently-viewed/CLAUDE.md src/features/shops/CLAUDE.md && ! grep -n -i "navbar" src/features/cart/CLAUDE.md src/features/recently-viewed/CLAUDE.md src/features/shops/CLAUDE.md`
Expected: negated grep prints nothing.

- [ ] **Step 5: Format check**

Run: `pnpm exec prettier --check src/features/cart/CLAUDE.md src/features/recently-viewed/CLAUDE.md src/features/shops/CLAUDE.md`
Expected: `All matched files use Prettier code style!`

- [ ] **Step 6: Commit**

```bash
git add src/features/cart/CLAUDE.md src/features/recently-viewed/CLAUDE.md src/features/shops/CLAUDE.md
git commit -m "docs(cart,recently-viewed,shops): replace Navbar references with the shell owners"
```

---

### Task 8.9: Agent docs — ui-tester route list and shell smoke flows (+ two one-line fixes)

**Files:**

- Modify (full rewrite of the body; keep the frontmatter): `.claude/agents/ui-tester/AGENT.md`
- Modify: `.claude/agents/a11y-auditor/AGENT.md:20`
- Modify: `.claude/agents/ui-designer/AGENT.md:128`, `:131`
- Modify: `.claude/agents/ticket-generator/AGENT.md:157` — the example ticket cites `src/app/(frontend)/item/[id]/ItemIdPage.tsx`, a path that has not existed since the March restructure; the real file is `src/app/(frontend)/listing/[id]/listing-detail.tsx`. Without this the Task 8.11 gate below can never go green.

**Interfaces:**

- Consumes: the Playwright smoke list from spec §10 and the viewports table (375×812, 1280×800, 320×568, 768×1024); `/listing/[id]` (not `/item/[id]`).
- Produces: none. (`.claude/` is Prettier-ignored, so no format step.)

- [ ] **Step 1: Failing check**

Run: `grep -rn "/item/\[id\]" .claude/agents; grep -n "navbar\|dropdown" .claude/agents/ui-designer/AGENT.md`
Expected before: hits at ui-tester 18, 42, 64; a11y-auditor 20; ticket-generator 157; ui-designer 128, 131.

- [ ] **Step 2: Confirm**

Run the command above. Expected: FAIL.

- [ ] **Step 3: Write**

`.claude/agents/ui-tester/AGENT.md` (complete content; frontmatter unchanged):

````markdown
---
name: ui-tester
description: Runs Playwright browser tests against the dev server — visual verification, interaction testing, and regression checks
model: sonnet
color: cyan
tools: Read, Grep, Glob, Bash
allowedTools: mcp__plugin_playwright_playwright__*
maxTurns: 30
---

# UI Tester

You run browser-based tests against Nessi's dev server using Playwright MCP. You verify that pages render correctly, interactions work, and there are no visual regressions.

## Nessi's Frontend

- **Dev server:** `pnpm dev` (Next.js on localhost:3000)
- **Pages:** Home (`/`), Browse landing (`/search`), Search results (`/search?q=` or `/search?category=`), Category (`/category/[slug]`), Listing detail (`/listing/[id]`), Cart (`/cart`), Sell (`/sell`), Member profile (`/member/[slug]`), Shop page (`/shop/[slug]`), Dashboard (`/dashboard` hub, `/dashboard/messages`, `/dashboard/messages/[id]`, `/dashboard/watchlist`, `/dashboard/following`, `/dashboard/notifications`, `/dashboard/orders`, `/dashboard/sales`, `/dashboard/listings`, `/dashboard/listings/new`, `/dashboard/listings/[id]/edit`, `/dashboard/payouts`, `/dashboard/account`, `/dashboard/shop/*`), Onboarding (`/onboarding`), Auth (`/auth/reset-password`), Invite (`/invite/[token]`), Dev showcase (`/dev/components`)
- **Shell chrome:** `TopBar` (`brand` green / `detail` parchment back + title on dashboard sub-pages below 1024px / `minimal` logo-only on linear flows), `BottomTabBar` glass pill + Sell FAB below 1024px, `Primary` text row + account popover at 1024px and up, `NavGateSheet` (guest / no-permission gates), `AuthModals` (login / register dialogs), `SearchOverlay`, `ContextSheet`. Route treatment comes from `src/features/shell/config/routes.ts`.
- **Auth:** Cookie-based sessions via Supabase. Guests requesting `/dashboard/*` or `/shop/transfer/*` are redirected to `/?login=true&returnTo=<path>`, which opens the login dialog; after sign-in the app continues to `returnTo`. There are no `/auth/login` or `/register` pages.

## Viewports

| Viewport | Use                                                                                     |
| -------- | --------------------------------------------------------------------------------------- |
| 375×812  | Primary mobile — pill, detail bar, inset, purchase-bar and onboarding-footer assertions |
| 1280×800 | Desktop — Primary nav row, account popover, SideNav, no wizard TopBar gap               |
| 320×568  | Narrowest — no horizontal scroll, 44px targets, tab labels fit                          |
| 768×1024 | Tablet — pill + detail bar (no sidebar); dashboard routes reachable                     |

## Process

### 1. Start Dev Server (if not running)

Check if localhost:3000 is responding. If not, start `pnpm dev` in background.

### 2. Navigate and Verify

For each page/flow being tested:

1. Navigate to the URL using `browser_navigate`
2. Take a snapshot with `browser_snapshot` to see the page structure
3. Verify key elements are present (using accessibility tree from snapshot)
4. Check for console errors with `browser_console_messages`
5. Test interactions (clicks, form fills) with `browser_click`, `browser_fill_form`
6. Take screenshots at key states with `browser_take_screenshot`

### 3. Test Flows

#### Shell Flow (every route above, 375 and 1280)

1. `document.querySelectorAll('main').length === 1` and exactly one `banner`
2. Exactly one exposed `navigation` named "Primary" per viewport (pill below 1024px, text row at 1280); `Dashboard` navigation present at 1280 on `/dashboard/*`
3. Active tab carries `aria-current="page"`; `/search` → Browse, `/dashboard/messages` → Inbox, `/dashboard/watchlist` → Saved
4. Guest tap on Inbox opens the gate sheet with the URL unchanged; **Sign in → lands on `/dashboard/messages` without a second tap**; "Keep browsing" closes and restores focus
5. Guest FAB opens the Sell sheet; signing in as a brand-new member opens `SellerOnboardingModal` without a second tap; member FAB → `/dashboard/listings/new`
6. `/?login=true` opens the login dialog and strips the param; `/?verified=true` toasts; signed-in `/?login=true` shows no dialog
7. Guest `/dashboard/orders` → `/?login=true&returnTo=…`; sign in → `/dashboard/orders`
8. `/listing/[id]` at 375×812: pill visible, purchase bar above it, its buttons ≥ 34px above the viewport bottom; `/cart` checkout bar lifted the same way
9. `/dashboard/messages` at 375: `document.documentElement.scrollHeight === window.innerHeight`; thread page shows the compose bar and no pill
10. `/dashboard/listings/new` and `/dashboard/listings/[id]/edit`: no pill, no TopBar, no 56px gap at 1280; Cancel on a fresh edit load → `/dashboard/listings`
11. `/onboarding` at 375×812: minimal TopBar with a logo link; step footer above the safe-area inset
12. Focusing a text input hides the pill; blurring brings it back; the skip link is visible on focus
13. At 1280: avatar opens the account popover; Escape / focusout / click-outside close it and restore focus; "Log out" returns to `/` with no "signed out" toast
14. 320×568: no horizontal scroll anywhere; every tab/FAB/back control ≥ 44×44

#### Browse Flow

1. `/` shows both bars (375) / the nav row (1280) and the listing grid
2. Browse tab → `/search` landing with 10 category tiles and recent searches; `/search?category=rods` shows results
3. Search pill → overlay with a labelled combobox input (keyboard appears on first tap on device); Enter on a recent search pushes `/search?q=`
4. Listing card → `/listing/[id]` with gallery, price, seller info

#### Dashboard Flow (authenticated)

1. `/dashboard` hub renders header, KPI tiles (or `StartSellingCta`), quick actions, activity — no console errors; in shop context no Sales action and no 403 toast
2. `/dashboard/notifications`: "Mark all as read" repaints optimistically; "Load more" appends and stops at 100 with "Showing your latest 100 notifications"
3. `/dashboard/orders` at 375 shows the detail bar with a back link → `/dashboard`; at 1280 the SideNav highlights Orders
4. Listing create/edit wizards keep their own header/footer and an explicit exit

### 4. Report

```
## UI Test Report

### Pages Verified
| Page | Status | Console Errors | Notes |
|------|--------|---------------|-------|
| / | ✅ Pass | 0 | Both bars, grid renders |
| /listing/[id] | ✅ Pass | 0 | Pill + purchase bar lifted |
| /dashboard | ⚠️ Warning | 1 | React hydration warning |

### Flows Tested
| Flow | Status | Steps | Notes |
|------|--------|-------|-------|
| Shell | ✅ Pass | 14/14 | - |
| Browse | ✅ Pass | 4/4 | - |

### Screenshots
{List of screenshot paths for review}

### Issues Found
{Any problems with severity and recommended fix}
```

## Rules

- Always check console messages — report errors and warnings
- Take screenshots at key states for visual review
- Test both happy paths and error states
- Run the Shell Flow at 375×812 and 1280×800; run the 320×568 and 768×1024 checks on `/`, `/search`, `/listing/[id]` and `/dashboard`
- Assert exactly one `main`, one `banner` and one exposed `Primary` navigation per viewport on every route
- Don't modify code — only observe and report
- If the dev server can't start, report the build error and stop
````

`.claude/agents/a11y-auditor/AGENT.md` line 20 — before: `- **Pages:** Home (/), Product detail (/item/[id]), Dashboard (/dashboard/*), Auth pages`
after: ``- **Pages:** Home (/), Browse landing (/search), Listing detail (/listing/[id]), Cart (/cart), Dashboard (/dashboard/* — hub, messages, notifications, orders, listings), Onboarding (/onboarding), Auth (/auth/reset-password). The shell owns `banner`, the single `main#main-content`, the `Primary` navigation (pill below 1024px, text row above) and the `Dashboard` navigation at 1024px+``

`.claude/agents/ui-designer/AGENT.md`:

Line 128 — before: `| **controls/** | app-link, button, checkbox, dropdown, image-cropper, inline-edit, input, pill-selector, radio-button, select, text-area |`
after: `| **controls/** | app-link, avatar, button, checkbox, image-cropper, inline-edit, input, pill-selector, quantity-stepper, radio-button, select, tabs, text-area, toggle, tooltip |`

Line 131 — before: `| **navigation/** | navbar, notification-bar, onboarding-banner, side-nav |`
after: `| **navigation/** | top-bar, primary-nav, bottom-tab-bar, tab-bar-item, sell-fab, onboarding-banner, side-nav |`

- [ ] **Step 4: Run the check**

Run: `! grep -rn "/item/\[id\]" .claude/agents/ui-tester/AGENT.md .claude/agents/a11y-auditor/AGENT.md && ! grep -n "navbar\|dropdown" .claude/agents/ui-designer/AGENT.md && grep -c "Shell Flow" .claude/agents/ui-tester/AGENT.md`
Expected: both negated greps print nothing; count `2`.

- [ ] **Step 5: Lint**

`.claude/` is excluded from Prettier (`.prettierignore`); run `pnpm format:check` to confirm nothing else regressed.
Expected: `All matched files use Prettier code style!`

- [ ] **Step 6: Commit**

```bash
git add .claude/agents/ui-tester/AGENT.md .claude/agents/a11y-auditor/AGENT.md .claude/agents/ui-designer/AGENT.md
git commit -m "docs(agents): update ui-tester routes and shell smoke flows"
```

---

### Task 8.10: `docs/launch-checklist.md` — SP1 deferrals

**Files:**

- Modify: `docs/launch-checklist.md:28` (mark `?redirect=` done via `returnTo`), append a new section after `:41` (the last line of the file)

**Interfaces:**

- Consumes: spec §13 decisions 3 and 5; §2 z-tier lightbox exception; §3 notifications cap; §5 Stripe rule.
- Produces: none.

- [ ] **Step 1: Failing check**

Run: `grep -c "api/dashboard/summary\|live-region\|lightbox\|past 100\|Stripe Connect" docs/launch-checklist.md`
Expected before: `0`.

- [ ] **Step 2: Confirm**

Run the command above. Expected: FAIL (`0`).

- [ ] **Step 3: Edit**

Line 28 — before: ``- [ ] **`?redirect=` post-login routing** — After login, redirect to the page the user was trying to access (e.g., `/dashboard/products`) instead of always going to `/dashboard`.``
after:

```markdown
- [x] **`?redirect=` post-login routing** — ~~After login, redirect to the page the user was trying to access.~~ Done 2026-09 (UI overhaul SP1, step 2): `proxy.ts` sends guests to `/?login=true&returnTo=<encoded path + search>`; `AuthQueryListener` opens the login dialog with a same-origin-checked continuation and `AuthModals` pushes it after sign-in. In-app gates (tab bar, Sell FAB, `/sell` CTA) carry `continueWith` the same way.
```

Append after line 41 (`- [ ] **Session management** — …`, the current last line):

```markdown
## UI Overhaul SP1 — deferred by design (2026-09-02)

Recorded when the navigation shell + account hub landed (`docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md`). None blocks launch; each is a conscious deferral.

- [ ] **Dashboard summary endpoint + shop-context Sales** — Add `GET /api/dashboard/summary` (context-aware via `X-Nessi-Context`, validated with `requireShopPermission(request, 'listings', 'view')`, key `['dashboard', 'summary', contextKey]`) to collapse the hub's ~8 requests and unlock shop sales / escrow / payout tiles and a shop-context Sales quick action. Until then the shop hub shows "Shop sales reporting is coming — your personal sales are under your member profile", and the SideNav's shop-context "Sales" item (`src/components/navigation/side-nav/index.tsx`) still opens the acting member's personal sales (`/api/orders/seller` filters `seller_id = user.id`).
- [ ] **Stripe Connect onboarding dead end** — The hub's Payouts action only appears when `member.is_stripe_connected`; there is no "Set up payouts" entry because no Connect onboarding route exists. Add the route, then a "Set up payouts" quick action for sellers without a connected account.
- [ ] **Cart icon placement** — Kept in the TopBar `actions` slot with its numeric count on every width (documented DS deviation: the "no count badge" rule is scoped to the tab bar). SP3 (listing detail + cart) decides its final home.
- [ ] **Persistent toast live-region** — Toasts mount and unmount their own `role="status"` container; add a permanently mounted live-region so announcements are never missed by screen readers on first render.
- [ ] **Lightbox above toast** — Lightboxes still use raw `z-index: 9999` (outside the `--z-*` tiers) until SP3; a toast fired while a lightbox is open renders behind it. Re-tier the lightboxes to `--z-1000` (modal) so `--z-1100` toasts sit above.
- [ ] **Notification pagination past 100** — `/dashboard/notifications` grows its `limit` to the API cap (100) by re-requesting from offset 0 and then states "Showing your latest 100 notifications"; older items are unreachable. Replace with true offset pagination when the summary-endpoint work touches notifications.
- [ ] **Tablet dashboard sidebar** — The 768–1023px icon rail was retired with the detail TopBar; tablets use the pill + detail bar. Reintroduce a labelled tablet sidebar in a later sub-project without touching the shell.
```

- [ ] **Step 4: Run the check**

Run: `pnpm exec prettier --write docs/launch-checklist.md && grep -c "api/dashboard/summary\|live-region\|lightbox\|past 100\|Stripe Connect" docs/launch-checklist.md`
Expected: `≥ 5`.

- [ ] **Step 5: Format check**

Run: `pnpm exec prettier --check docs/launch-checklist.md`
Expected: `All matched files use Prettier code style!`

- [ ] **Step 6: Commit**

```bash
git add docs/launch-checklist.md
git commit -m "docs(launch-checklist): record SP1 deferrals"
```

---

### Task 8.11: End-of-step verification and PR

**Files:**

- None modified (verification only).

**Interfaces:**

- Consumes: everything above.
- Produces: the step-8 PR to `main`.

- [ ] **Step 1: CI gates**

Run: `pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build`
Expected: all six exit 0; `test:run` includes the 13 showcase tests.

- [ ] **Step 2: Doc greps**

Run:

```bash
grep -rn -i 'navbar' --include=CLAUDE.md . | grep -v node_modules
grep -rn '/item/\[id\]' .claude/agents
grep -rn 'topNavDemo\|bottomNavDemo\|navDemo' src/app
```

Expected: all three print nothing. (Every pre-step-8 `navbar` mention — root `CLAUDE.md:78`, `context:48/96/98/100`, `auth:44`, `shops:310–324`, `cart:65/87`, `recently-viewed:17/36/48`, `notifications:5` — is rewritten by Tasks 8.5–8.8, and Tasks 8.4/8.7 self-check that their new text does not reintroduce it. If the first grep prints a line, the offending doc task was not applied as written.)

- [ ] **Step 3: Showcase in the browser**

Start `pnpm dev`, open `http://localhost:3000/dev/components#navigation` and confirm, at 375×812: three TopBar frames (green brand with search pill + cart + avatar; parchment detail with "Back to account" + "Orders"; green minimal), the phone frame's pill + FAB contained inside the frame, "Preview sheet: …" buttons open the shell's `NavGateSheet` (Escape closes, focus returns), the account swatch strip, the hub tiles (seller / loading with `—` / shop with the note), quick actions and the sales card; at 1280×800: the brand frame shows the Home · Browse · Inbox · Saved · Sell row, clicking the framed Inbox item opens the login dialog (lg short-circuit), and the showcase's sticky sub-nav sits under the shell TopBar with no overlap. No console errors.

- [ ] **Step 4: `/ui-test` and `/a11y-audit`**

Run `/ui-test all` (uses the updated ui-tester agent: Shell Flow at 375×812 and 1280×800, 320×568 and 768×1024 spot checks) and `/a11y-audit` on `/`, `/search`, `/listing/[id]`, `/cart`, `/dashboard`, `/dashboard/notifications`, `/onboarding`. Expected: every route has exactly one `main`, one `banner`, one exposed `Primary` navigation per viewport; no `landmark-no-duplicate-main` / `landmark-one-main` violations; the showcase page is dev-only and is not part of the audited set.

- [ ] **Step 5: Open the PR**

```bash
git push -u origin HEAD
gh pr create --title "SP1 step 8: docs + showcase" --body "$(cat <<'EOF'
## Summary
- Showcase §02 renders the real shell chrome (TopBar brand/detail/minimal, framed BottomTabBar + SellFab, NavGateSheet triggers, AccountTrigger swatches) and account-hub tiles with fixtures; static SVG mock deleted
- features/shell/CLAUDE.md written; root CLAUDE.md Routing/Authentication, context, notifications, dashboard, auth, cart, recently-viewed, shops CLAUDE.md updated for SessionEffects / AuthQueryListener / useAuthModalStore
- ui-tester agent route list + shell smoke flows; launch checklist SP1 deferrals

## Test plan
- [ ] pnpm lint, lint:styles, typecheck, format:check, test:run, build
- [ ] grep -rn -i 'navbar' --include=CLAUDE.md . returns nothing
- [ ] /ui-test all, /a11y-audit on the smoke routes
- [ ] /dev/components#navigation at 375 and 1280

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_013mtRFdqhorBfqTeK9WG2rN
EOF
)"
```

Expected: PR opened against `main`, CI green.

---

## Step 8 verification (run before opening the PR)

## Step 8 end-of-step verification (spec §9 row 8, expanded)

### CI gates (all must exit 0)

```bash
pnpm lint
pnpm lint:styles
pnpm typecheck
pnpm format:check          # docs/**/*.md and every CLAUDE.md are Prettier-checked; .claude/ is ignored
pnpm test:run              # includes the 13 new showcase tests
pnpm build
```

### Docs greps

```bash
grep -rn 'Navbar' --include=CLAUDE.md . | grep -v node_modules        # expected: no output
grep -rn -i 'navbar' --include=CLAUDE.md . | grep -v node_modules     # expected: no output
grep -rn '/item/\[id\]' .claude/agents                                 # expected: no output
grep -rn 'topNavDemo\|bottomNavDemo\|navDemo' src/app                  # expected: no output (static nav mock deleted)
grep -c 'api/dashboard/summary\|live-region\|lightbox\|past 100\|Stripe Connect' docs/launch-checklist.md   # expected: >= 5
grep -c 'AuthQueryListener\|SHELL_ROUTES\|useShellStore\|--shell-bottom-inset' src/features/shell/CLAUDE.md # expected: >= 12
```

### Showcase tests in isolation

```bash
pnpm vitest run "src/app/(frontend)/dev/components/__tests__/"       # expected: 13 passed
```

### Showcase in the browser (`pnpm dev`, then /dev/components#navigation)

- 375×812: three TopBar frames (brand: logo · search pill · cart · avatar; detail: "Back to account" link → /dashboard + readable "Orders"; minimal: logo only); phone frame contains the pill + FAB (they never overlap the page's own live pill); "Preview sheet: Sign in to see your saved gear" opens the shell's NavGateSheet, Escape closes it and focus returns to the button; account swatch strip (Guest / Member / Member · new notifications / Shop); hub tiles (seller grid with "+25% vs last month", loading grid with four "—" tiles, shop grid with the sales-reporting note), quick actions, sales card; no console errors.
- 1280×800: brand frame shows Home · Browse · Inbox · Saved · Sell row; clicking the framed Inbox item opens the login dialog (lg short-circuit of openGate); the showcase's own sticky sub-nav sits under the shell TopBar (top: var(--shell-top-inset)) with no overlap.

### /ui-test (updated ui-tester agent) — Shell Flow at 375×812 and 1280×800; spot checks at 320×568 and 768×1024

- Every smoke route: document.querySelectorAll('main').length === 1, exactly one banner, one exposed "Primary" navigation per viewport, "Dashboard" navigation at 1280 on /dashboard/\*
- Guest Inbox tap → gate sheet, URL unchanged; Sign in → /dashboard/messages without a second tap
- /?login=true opens the dialog and strips the param; guest /dashboard/orders → /?login=true&returnTo=… → /dashboard/orders after sign-in
- /listing/[id] at 375×812: pill visible, purchase bar lifted, buttons ≥ 34px above the viewport bottom
- /dashboard/listings/new at 1280: no TopBar and no 56px gap
- 320×568: no horizontal scroll; all tab/FAB/back controls ≥ 44×44

### /a11y-audit — /, /search, /listing/[id], /cart, /dashboard, /dashboard/notifications, /onboarding

- axe landmark-one-main / landmark-no-duplicate-main / landmark-no-duplicate-banner clean; every icon control named; aria-current="page" on the active tab; skip link visible on focus. (/dev/components is dev-only — its three framed TopBars intentionally add banner landmarks and it is not part of the audited set.)

### PR

- One PR to main titled "SP1 step 8: docs + showcase"; CI green on all six gates; single revert (no schema/endpoint changes).

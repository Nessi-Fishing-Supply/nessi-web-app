# Step 4: Bottom bar under the old navbar

Part of `../2026-09-02-redesign-sp1-navigation-shell.md` (read its Global Constraints and Execution rules first; the interface contract is `contract.md` in this folder). Spec: `docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md` §9 step 4.

Ships the floating BottomTabBar (TabBarItem ×4 + SellFab), the shell decision hooks (useShellConfig, useKeyboardOpen, useShellBadges, useTabItems, useSellEntry), the NavGateSheet + SellEntryController (hoisted SellerOnboardingModal, pendingSell continuation) and SellCta on /sell, then wraps the app in AppShell — which still renders the old Navbar in its header slot, owns the single main#main-content, toggles body.hasBottomBar/hasTopBar/hasTopBarDesktop from the step-2 registry and renders the SearchOverlay once. The seven page/layout <main>s are demoted to <div>s in the same PR, the navbar's dead "Sell Your Gear" button goes, and the step-1 --shell-bottom-inset consumers (listing purchase bar, cart bar, toast) start lifting because the body class now exists. Every task leaves lint/typecheck/tests green; nothing visible changes until Task 4.12 mounts AppShell.

**Produces:** src/features/shell/hooks/use-shell-config.ts: useShellConfig(): ShellConfig; src/features/shell/hooks/use-keyboard-open.ts: useKeyboardOpen(): boolean; isTextLikeTarget(target: EventTarget | null): boolean; src/components/navigation/tab-bar-item/index.tsx: default TabBarItem(props: TabBarItemProps); TabItem { id, label, href, icon, activeIcon, isActive, busy?, dot?, dotLabel?, gate? }; TabBarItemProps { item; variant?: 'bar' | 'row' } (link with aria-current/aria-busy, or <button aria-haspopup="dialog"> when gate is given; accessible name `${label}, ${dotLabel}` when dot); src/components/navigation/sell-fab/index.tsx: default SellFab(props: SellFabProps); SellFabProps { onClick(event); busy?; variant?: 'fab' | 'pill'; className? } — fab aria-label 'Sell your gear', pill visible label 'Sell'; src/components/navigation/bottom-tab-bar/index.tsx: default BottomTabBar(props: BottomTabBarProps); BottomTabBarProps { items: TabItem[]; sell: ReactNode; hidden?; inert?; className? } — <nav aria-label="Primary" data-shell-bottom-bar> with items[0..1], sell slot, items[2..]; bottom-tab-bar.module.scss: --z-600, --surface-nav-pill, [hidden] display:none, display:none at lg; src/features/shell/hooks/use-shell-badges.ts: useShellBadges(): ShellBadges { inboxDot; inboxCount; accountDot; accountCount } — useUnreadCount enabled only when mounted && authed && (member ctx || (!isPending && hasAccess(permissions,'messaging'))); useUnreadNotificationCount enabled when mounted && authed; src/features/shell/hooks/use-tab-items.ts: useTabItems(): TabItem[] — plain links while resolving; guest gates 'inbox-guest'/'saved-guest' with { kind: 'href', href }; shop ctx Inbox busy while permissions pend, 'inbox-no-permission' gate when denied; Inbox dotLabel `${n} unread`; src/features/shell/hooks/use-sell-entry.ts: useSellEntry(): SellEntry { onSell(opener?); busy } — busy | guest gate 'sell-guest' {kind:'sell'} | shop ctx wizard or 'sell-no-permission' gate | is_seller === false → openSellerOnboarding() | seller → router.push('/dashboard/listings/new'); src/features/shell/components/nav-gate-sheet/index.tsx: default NavGateSheet() — titles per reason; guest CTAs closeGate then rAF openLogin/openRegister with { returnFocusTo, continueWith }; 'Keep browsing' clears; 'How selling works' → /sell on sell-guest; no-permission 'Switch to my profile' runs a local switchToMember implementing contract §3.13 exactly (already-member no-op; toast { type:'success', message:`Now acting as ${formatMemberName(first_name,last_name)}`, description:'Your context has been switched.' }; no navigation), then closeGate + router.push('/dashboard/messages') (inbox) or setPendingSell(true) (sell); 'Stay in {shop}' closes; initialFocusRef on the first action through the shared Button's ref prop (step 1 Task 1.15); actions are <Button fullWidth> + <Button outline fullWidth>, text-style controls styled by nav-gate-sheet.module.scss (.actions, .textLink — no .primary/.secondary rules); docs/launch-checklist.md: new 'Nice to Have' item 'NavGateSheet context switch' recording the pending consolidation of the sheet's local switchToMember onto useContextSwitch().switchToMember() (step 6 hook); src/features/shell/components/sell-entry-controller/index.tsx: default SellEntryController() — renders <NavGateSheet/> + (user ? <SellerOnboardingModal isOpen={sellerOnboardingOpen} onClose={closeSellerOnboarding} userId={user.id} onComplete/> : null); pendingSell effect: setPendingSell(false) + onSell(null) once !busy; src/features/shell/components/sell-cta/index.tsx: default SellCta() — <Button style="primary" loading={busy} onClick={handleClick}>Get started</Button> (aria-busy="true" + disabled while busy); guest → openRegister(undefined, { returnFocusTo: event.currentTarget, continueWith: { kind: 'sell' } }); member → useSellEntry().onSell(event.currentTarget); src/app/(frontend)/sell/page.tsx: renders <SellCta /> inside .cta (no Link, no /?register=true, no className); sell-page.module.scss: the now-unused .ctaButton rule deleted; src/features/shell/components/app-shell/index.tsx: default AppShell({ children }) — skip link (href #main-content, 'Skip to content') · <Navbar/> (until step 7) · <OnboardingBanner/> · <SessionEffects/> · <Suspense fallback={null}><AuthQueryListener/></Suspense> · the single <main id="main-content" tabIndex={-1} className={styles.content}> · <BottomTabBar items={useTabItems()} sell={<SellFab/>} hidden={keyboardOpen || !config.bottomBar} inert={anyOverlayOpen}/> · <div id="shell-bottom-probe" aria-hidden/> · <AuthModals/> · <SellEntryController/> · <SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch}/>; toggles body classes hasBottomBar/hasTopBar/hasTopBarDesktop from the registry; mirrors keyboardOpen into useShellStore; src/features/shell/components/app-shell/app-shell.module.scss: .skipLink (sr-only until :focus-visible, --z-1200), .content { padding-bottom: var(--shell-bottom-inset) }, .probe (fixed 1px, height var(--shell-bottom-inset), visibility hidden); src/app/(frontend)/layout.tsx: Server Component; keeps `export { metadata } from './metadata'` + `export const viewport`; body renders <Providers><AppShell>{children}</AppShell><div id={MODAL_ROOT_ID} /></Providers><Analytics/><SpeedInsights/>; src/components/navigation/navbar/index.tsx: no SearchOverlay import/render, no 'Sell Your Gear' button (mobile search button still calls openSearch); navbar.module.scss: .button rule removed; Seven <main> → <div> (class names preserved): src/app/(frontend)/page.tsx, src/app/(frontend)/search/search-results.tsx, src/app/(frontend)/dashboard/layout.tsx, src/app/(frontend)/dashboard/account/page.tsx, src/app/(frontend)/onboarding/page.tsx, src/features/listings/components/create-wizard/index.tsx, src/features/listings/components/edit-wizard/index.tsx — `grep -rn '<main' src --include='*.tsx'` hits only app-shell/index.tsx; Tests: src/features/shell/hooks/**tests**/{use-shell-config,use-keyboard-open,use-shell-badges,use-tab-items,use-sell-entry}.test.tsx; src/components/navigation/{tab-bar-item,sell-fab,bottom-tab-bar}/**tests**/index.test.tsx; src/features/shell/components/{nav-gate-sheet,sell-entry-controller,sell-cta,app-shell}/**tests**/index.test.tsx

**Consumes:** getShellConfig, ShellConfig, TABS, TabDef — @/features/shell/config/routes (step 2); useShellStore (default), selectAnyShellOverlayOpen; state gate/pendingSell/sellerOnboardingOpen/searchOverlayOpen/keyboardOpen; actions openGate/closeGate/setPendingSell/openSellerOnboarding/closeSellerOnboarding/openSearch/closeSearch/setKeyboardOpen/reset — @/features/shell/stores/shell-store (step 2); useAuthModalStore (default): openLogin(opts), openRegister(inviteToken, opts), modal, returnFocusTo, continueWith, reset — @/features/shell/stores/auth-modal-store (step 2); NavGateReason, Continuation, GateState — @/features/shell/types (step 2); BODY*CLASS_BOTTOM_BAR, BODY_CLASS_TOP_BAR, BODY_CLASS_TOP_BAR_DESKTOP, KEYBOARD_CLOSE_DEBOUNCE_MS, KEYBOARD_VIEWPORT_RATIO — @/features/shell/constants (step 2); SessionEffects, AuthQueryListener, AuthModals — @/features/shell/components/* (step 2); MAIN*CONTENT_ID, SHELL_BOTTOM_PROBE_ID, MODAL_ROOT_ID — @/features/shared/constants/dom-ids (step 1); useIsMounted — @/features/shared/hooks/use-is-mounted (step 1); useShopPermissions(shopId) → { permissions, isPending } — @/features/shops/hooks/use-shop-permissions (step 1); BottomSheet props initialFocusRef + inert-when-closed + Close button — @/components/layout/bottom-sheet (step 1); Button props ref?: React.Ref<HTMLButtonElement> + onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void (step 1 Task 1.15) plus the existing style/outline/fullWidth/loading — @/components/controls/button; --shell-bottom-inset / --shell-bottom-safe / --shell-top-inset + body.has* rules in globals.scss, --surface-nav-pill in colors.scss (step 1); useUnreadCount(enabled) — @/features/messaging/hooks/use-unread-count; useUnreadNotificationCount(enabled) — @/features/notifications/hooks/use-unread-notification-count; useMember(userId, enabled) — @/features/members/hooks/use-member; useShop(id, enabled) — @/features/shops/hooks/use-shops; hasAccess — @/features/shops/utils/check-permission; useContextStore (default): activeContext, switchToMember, reset — @/features/context/stores/context-store; useAuth — @/features/auth/context; useToast — @/components/indicators/toast/context; formatMemberName — @/features/members/utils/format-name; SellerOnboardingModal { isOpen, onClose, userId, onComplete } — @/features/members/components/seller-onboarding-modal; SearchOverlay { isOpen, onClose } — @/features/listings/components/search-overlay; Navbar (until step 7) — @/components/navigation/navbar; OnboardingBanner — @/components/navigation/onboarding-banner; Providers — @/libs/providers; HiOutlineHome/HiHome/HiOutlineSearch/HiSearch/HiOutlineChatAlt2/HiChatAlt2/HiOutlineHeart/HiHeart/HiPlus — react-icons/hi; IconType — react-icons

---

# Step 4 — Bottom bar under the old navbar

> Line numbers below are against `main` (d8ef4e7), i.e. **before** steps 1–3 land. Re-run the quoted `grep -n` before each edit; the anchors (text) are stable, the numbers may shift.
>
> Everything from steps 1–3 is consumed by contract name: `useIsMounted`, `MAIN_CONTENT_ID`/`SHELL_BOTTOM_PROBE_ID`/`MODAL_ROOT_ID`, `useShopPermissions().isPending`, `BottomSheet initialFocusRef` + `inert`, `TABS`/`getShellConfig`/`ShellConfig`, `useShellStore`, `useAuthModalStore`, `SessionEffects`, `AuthQueryListener`, `AuthModals`, `BODY_CLASS_*`, `KEYBOARD_*`, `useUnreadCount(enabled)`, `useUnreadNotificationCount(enabled)`.
>
> Test idioms are copied from `src/components/layout/bottom-sheet/__tests__/index.test.tsx` (skeleton + `#modal-root`) and `src/features/watchlist/hooks/__tests__/use-watch-status.test.tsx` (hoisted auth state, service mocks, `QueryClient({ retry: false })`). `vitest.setup.mts` already mocks `next/link` → `<a>`. `vi.stubGlobal('matchMedia', …)` reaches `window.matchMedia` because vitest aliases `global.window = global` (verified in `node_modules/vitest/dist/chunks/index.EY6TCHpo.js:274`); it is required in every test that reaches `openGate`, because happy-dom's own `matchMedia('(min-width: 1024px)')` matches at its default 1024px width and would short-circuit the gate into `openLogin`.
>
> **Cross-step note (Task 4.8).** Contract §3.15 has `NavGateSheet`'s no-permission "Switch to my profile" call `useContextSwitch().switchToMember()`, but that hook is a step-6 deliverable and no step-6 task edits the sheet. Step 4 therefore implements the §3.13 `switchToMember` semantics **locally and identically** (already-member no-op · toast `Now acting as ${formatMemberName(member.first_name, member.last_name)}` / `'Your context has been switched.'` · no navigation inside the switch), and records the pending consolidation in `docs/launch-checklist.md` (the project's "good enough for now" ledger). Whoever picks it up (step 6, if it adds a task, or a follow-up) replaces the one local function with the hook; the sheet's tests assert behaviour, not implementation, and are designed to keep passing.

---

### Task 4.1: `useShellConfig` + `useKeyboardOpen`

**Files:**

- Create: `src/features/shell/hooks/use-shell-config.ts`
- Create: `src/features/shell/hooks/use-keyboard-open.ts`
- Test: `src/features/shell/hooks/__tests__/use-shell-config.test.tsx`
- Test: `src/features/shell/hooks/__tests__/use-keyboard-open.test.tsx`

**Interfaces:**

- Consumes: `getShellConfig(pathname): ShellConfig`, `type ShellConfig` from `@/features/shell/config/routes` (step 2); `KEYBOARD_CLOSE_DEBOUNCE_MS = 150`, `KEYBOARD_VIEWPORT_RATIO = 0.75` from `@/features/shell/constants` (step 2); `usePathname` from `next/navigation`.
- Produces: `export function useShellConfig(): ShellConfig`; `export function useKeyboardOpen(): boolean`; `export function isTextLikeTarget(target: EventTarget | null): boolean` (all in `src/features/shell/hooks/`).

- [ ] **Step 1: Write the failing tests**

`src/features/shell/hooks/__tests__/use-shell-config.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, cleanup } from '@testing-library/react';
import { useShellConfig } from '../use-shell-config';
import { getShellConfig } from '@/features/shell/config/routes';

const nav = vi.hoisted(() => ({ pathname: '/' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  nav.pathname = '/';
});

describe('useShellConfig', () => {
  it('resolves the registry row for the current pathname', () => {
    nav.pathname = '/dashboard/messages/abc';
    const { result } = renderHook(() => useShellConfig());
    expect(result.current).toEqual(getShellConfig('/dashboard/messages/abc'));
    expect(result.current.bottomBar).toBe(false);
    expect(result.current.topBar).toBe('none');
    expect(result.current.topBarDesktop).toBe('brand');
  });

  it('falls back to "/" when the pathname is null', () => {
    nav.pathname = null;
    const { result } = renderHook(() => useShellConfig());
    expect(result.current.activeTab).toBe('home');
  });

  it('re-resolves when the pathname changes', () => {
    const { result, rerender } = renderHook(() => useShellConfig());
    expect(result.current.activeTab).toBe('home');
    nav.pathname = '/search';
    rerender();
    expect(result.current.activeTab).toBe('browse');
  });
});
```

`src/features/shell/hooks/__tests__/use-keyboard-open.test.tsx`:

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, fireEvent, cleanup } from '@testing-library/react';
import { useKeyboardOpen, isTextLikeTarget } from '../use-keyboard-open';
import { KEYBOARD_CLOSE_DEBOUNCE_MS } from '@/features/shell/constants';

function input(type: string): HTMLInputElement {
  const el = document.createElement('input');
  el.type = type;
  document.body.appendChild(el);
  return el;
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useFakeTimers();
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('isTextLikeTarget', () => {
  it('accepts text inputs, textareas and contenteditable elements', () => {
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    expect(isTextLikeTarget(input('text'))).toBe(true);
    expect(isTextLikeTarget(input('search'))).toBe(true);
    expect(isTextLikeTarget(document.createElement('textarea'))).toBe(true);
    expect(isTextLikeTarget(editable)).toBe(true);
  });

  it('ignores non-text inputs, plain elements, null and fields inside the bottom bar', () => {
    const bar = document.createElement('nav');
    bar.setAttribute('data-shell-bottom-bar', '');
    const barInput = document.createElement('input');
    barInput.type = 'text';
    bar.appendChild(barInput);
    expect(isTextLikeTarget(input('checkbox'))).toBe(false);
    expect(isTextLikeTarget(input('submit'))).toBe(false);
    expect(isTextLikeTarget(document.createElement('button'))).toBe(false);
    expect(isTextLikeTarget(barInput)).toBe(false);
    expect(isTextLikeTarget(null)).toBe(false);
  });
});

describe('useKeyboardOpen', () => {
  it('is false until a text-like field receives focus', () => {
    const { result } = renderHook(() => useKeyboardOpen());
    expect(result.current).toBe(false);
  });

  it('turns true on focusin of a text input and false 150ms after focusout', () => {
    const field = input('text');
    const { result } = renderHook(() => useKeyboardOpen());
    act(() => {
      fireEvent.focusIn(field);
    });
    expect(result.current).toBe(true);
    act(() => {
      fireEvent.focusOut(field);
    });
    expect(result.current).toBe(true);
    act(() => {
      vi.advanceTimersByTime(KEYBOARD_CLOSE_DEBOUNCE_MS - 1);
    });
    expect(result.current).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe(false);
  });

  it('cancels the pending close when focus moves straight to another text field', () => {
    const a = input('text');
    const b = document.createElement('textarea');
    document.body.appendChild(b);
    const { result } = renderHook(() => useKeyboardOpen());
    act(() => {
      fireEvent.focusIn(a);
      fireEvent.focusOut(a);
      fireEvent.focusIn(b);
    });
    act(() => {
      vi.advanceTimersByTime(KEYBOARD_CLOSE_DEBOUNCE_MS);
    });
    expect(result.current).toBe(true);
  });

  it('ignores checkbox focus', () => {
    const checkbox = input('checkbox');
    const { result } = renderHook(() => useKeyboardOpen());
    act(() => {
      fireEvent.focusIn(checkbox);
    });
    expect(result.current).toBe(false);
  });

  it('falls back to the visualViewport height ratio', () => {
    const viewport = Object.assign(new EventTarget(), { height: 800 });
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    const { result } = renderHook(() => useKeyboardOpen());
    act(() => {
      viewport.height = 300;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(result.current).toBe(true);
    act(() => {
      viewport.height = 800;
      viewport.dispatchEvent(new Event('resize'));
    });
    expect(result.current).toBe(false);
    Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-shell-config.test.tsx src/features/shell/hooks/__tests__/use-keyboard-open.test.tsx`
Expected: FAIL with `Failed to resolve import "../use-shell-config"` / `Failed to resolve import "../use-keyboard-open"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/hooks/use-shell-config.ts`:

```ts
import { usePathname } from 'next/navigation';
import { getShellConfig, type ShellConfig } from '@/features/shell/config/routes';

/** Route-registry lookup for the current pathname. Pure per render — SSR-safe, no effects. */
export function useShellConfig(): ShellConfig {
  const pathname = usePathname();
  return getShellConfig(pathname ?? '/');
}
```

`src/features/shell/hooks/use-keyboard-open.ts`:

```ts
import { useSyncExternalStore } from 'react';
import { KEYBOARD_CLOSE_DEBOUNCE_MS, KEYBOARD_VIEWPORT_RATIO } from '@/features/shell/constants';

const IGNORED_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'range',
  'button',
  'submit',
  'reset',
  'file',
  'color',
]);
const BOTTOM_BAR_SELECTOR = '[data-shell-bottom-bar]';

let focusOpen = false;
let viewportOpen = false;
let snapshot = false;
let closeTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

/**
 * True for controls that summon the on-screen keyboard (text-like inputs, textareas,
 * contenteditable) unless they live inside the bottom bar itself.
 */
export function isTextLikeTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest(BOTTOM_BAR_SELECTOR)) return false;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) return !IGNORED_INPUT_TYPES.has(target.type);
  const editable = target.getAttribute('contenteditable');
  return editable !== null && editable !== 'false';
}

function publish() {
  const next = focusOpen || viewportOpen;
  if (next === snapshot) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function clearCloseTimer() {
  if (closeTimer !== null) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
}

function handleFocusIn(event: FocusEvent) {
  if (!isTextLikeTarget(event.target)) return;
  clearCloseTimer();
  focusOpen = true;
  publish();
}

function handleFocusOut(event: FocusEvent) {
  if (!isTextLikeTarget(event.target)) return;
  clearCloseTimer();
  // Debounce so a focus hop between two fields never flashes the bar back in.
  closeTimer = setTimeout(() => {
    closeTimer = null;
    focusOpen = false;
    publish();
  }, KEYBOARD_CLOSE_DEBOUNCE_MS);
}

function handleViewportResize() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  viewportOpen = viewport.height < window.innerHeight * KEYBOARD_VIEWPORT_RATIO;
  publish();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', handleViewportResize);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    document.removeEventListener('focusin', handleFocusIn);
    document.removeEventListener('focusout', handleFocusOut);
    window.visualViewport?.removeEventListener('resize', handleViewportResize);
    clearCloseTimer();
    focusOpen = false;
    viewportOpen = false;
    snapshot = false;
  };
}

const getSnapshot = () => snapshot;
const getServerSnapshot = () => false;

/**
 * Whether the on-screen keyboard is (probably) open: focus on a text-like field outside the
 * bottom bar, or the visual viewport shrinking below KEYBOARD_VIEWPORT_RATIO of innerHeight
 * (the fallback for programmatic focus). Source of truth — shell-store only mirrors it.
 */
export function useKeyboardOpen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-shell-config.test.tsx src/features/shell/hooks/__tests__/use-keyboard-open.test.tsx`
Expected: PASS (3 + 7 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/features/shell/hooks && pnpm exec eslint src/features/shell/hooks && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/hooks/use-shell-config.ts src/features/shell/hooks/use-keyboard-open.ts src/features/shell/hooks/__tests__/use-shell-config.test.tsx src/features/shell/hooks/__tests__/use-keyboard-open.test.tsx
git commit -m "feat(shell): add useShellConfig and useKeyboardOpen hooks"
```

---

### Task 4.2: `TabBarItem`

**Files:**

- Create: `src/components/navigation/tab-bar-item/index.tsx`
- Create: `src/components/navigation/tab-bar-item/tab-bar-item.module.scss`
- Test: `src/components/navigation/tab-bar-item/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `next/link`, `type IconType` from `react-icons`. No `@/features/*` imports (presentational).
- Produces: `export interface TabItem { id: string; label: string; href: string; icon: IconType; activeIcon: IconType; isActive: boolean; busy?: boolean; dot?: boolean; dotLabel?: string; gate?: (event: React.MouseEvent<HTMLButtonElement>) => void }`, `export interface TabBarItemProps { item: TabItem; variant?: 'bar' | 'row' }`, `export default function TabBarItem(props: TabBarItemProps)` — `src/components/navigation/tab-bar-item/index.tsx`.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { IconType } from 'react-icons';
import TabBarItem, { type TabItem } from '../index';

const OutlineIcon: IconType = (props) => <svg data-testid="outline-icon" {...props} />;
const SolidIcon: IconType = (props) => <svg data-testid="solid-icon" {...props} />;

const baseItem: TabItem = {
  id: 'inbox',
  label: 'Inbox',
  href: '/dashboard/messages',
  icon: OutlineIcon,
  activeIcon: SolidIcon,
  isActive: false,
};

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('TabBarItem', () => {
  it('renders a link named by the label when no gate is given', () => {
    render(<TabBarItem item={baseItem} />);
    const link = screen.getByRole('link', { name: 'Inbox' });
    expect(link).toHaveAttribute('href', '/dashboard/messages');
    expect(link).not.toHaveAttribute('aria-current');
    expect(link).not.toHaveAttribute('aria-busy');
    expect(screen.getByTestId('outline-icon')).toBeInTheDocument();
  });

  it('marks the active item with aria-current="page" and the solid icon', () => {
    render(<TabBarItem item={{ ...baseItem, isActive: true }} />);
    expect(screen.getByRole('link', { name: 'Inbox' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('solid-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('outline-icon')).not.toBeInTheDocument();
  });

  it('sets aria-busy on a busy link', () => {
    render(<TabBarItem item={{ ...baseItem, busy: true }} />);
    expect(screen.getByRole('link', { name: 'Inbox' })).toHaveAttribute('aria-busy', 'true');
  });

  it('folds the dot label into the accessible name and hides the visible dot', () => {
    const { container } = render(
      <TabBarItem item={{ ...baseItem, dot: true, dotLabel: '3 unread' }} />,
    );
    expect(screen.getByRole('link', { name: 'Inbox, 3 unread' })).toBeInTheDocument();
    expect(container.querySelector('[class*="dot"]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders a dialog-opening button instead of a link when a gate is given', () => {
    const gate = vi.fn();
    render(<TabBarItem item={{ ...baseItem, gate }} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Inbox' });
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    expect(button).toHaveAttribute('type', 'button');
    fireEvent.click(button);
    expect(gate).toHaveBeenCalledTimes(1);
  });

  it('hides the visible label from AT so the name is not read twice', () => {
    render(<TabBarItem item={baseItem} />);
    expect(screen.getByText('Inbox')).toHaveAttribute('aria-hidden', 'true');
  });

  it('applies the row class for the lg text-row variant', () => {
    render(<TabBarItem item={baseItem} variant="row" />);
    expect(screen.getByRole('link', { name: 'Inbox' }).className).toContain('row');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/navigation/tab-bar-item`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/components/navigation/tab-bar-item/index.tsx`:

```tsx
'use client';

import React from 'react';
import Link from 'next/link';
import type { IconType } from 'react-icons';
import styles from './tab-bar-item.module.scss';

/**
 * One primary-navigation destination. Not the `TabItem` exported by `@/components/controls`
 * (that one belongs to the Tabs control).
 */
export interface TabItem {
  id: string;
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
  /** `bar` = floating pill below lg (icon over 9px label); `row` = lg text row in the TopBar. */
  variant?: 'bar' | 'row';
}

export default function TabBarItem({ item, variant = 'bar' }: TabBarItemProps) {
  const {
    label,
    href,
    icon: Icon,
    activeIcon: ActiveIcon,
    isActive,
    busy,
    dot,
    dotLabel,
    gate,
  } = item;
  const Glyph = isActive ? ActiveIcon : Icon;
  const accessibleName = dot && dotLabel ? `${label}, ${dotLabel}` : label;
  const className = [
    styles.item,
    variant === 'row' ? styles.row : styles.bar,
    isActive ? styles.active : '',
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <Glyph className={styles.icon} aria-hidden="true" />
      <span className={styles.label} aria-hidden="true">
        {label}
      </span>
      {dot && <span className={styles.dot} aria-hidden="true" />}
    </>
  );

  if (gate) {
    return (
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        aria-label={accessibleName}
        onClick={gate}
      >
        {content}
      </button>
    );
  }

  return (
    <Link
      href={href}
      className={className}
      aria-label={accessibleName}
      aria-current={isActive ? 'page' : undefined}
      aria-busy={busy ? true : undefined}
    >
      {content}
    </Link>
  );
}
```

`src/components/navigation/tab-bar-item/tab-bar-item.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

.item {
  // Tab bar-specific aliases, built from tokens.
  --tab-icon-size: var(--size-icon-md);
  --tab-gap: var(--spacing-100); // 4px (DS spec: 3px) — 1px difference is visually immaterial
  --tab-dot-top: calc(var(--spacing-200) - var(--spacing-50));

  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--min-touch-target);
  min-height: var(--min-touch-target);
  padding: 0;
  background: none;
  border: none;
  border-radius: var(--radius-300);
  color: var(--color-surface-900); // 7.85:1 on parchment (DS sand-800 fails AA at 9px)
  font-family: var(--font-family-sans);
  text-decoration: none;
  cursor: pointer;
  transition: color var(--duration-100) var(--easing-out);

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }
}

.active {
  color: var(--color-primary-500);
}

.icon {
  flex-shrink: 0;
  width: var(--tab-icon-size);
  height: var(--tab-icon-size);
}

.label {
  font-size: var(--font-size-100);
  font-weight: var(--font-weight-500);
  line-height: var(--line-height-100);
  letter-spacing: var(--letter-spacing-400);
  text-transform: uppercase;
  white-space: nowrap;
}

.dot {
  position: absolute;
  top: var(--tab-dot-top);
  right: var(--spacing-300);
  width: var(--size-dot);
  height: var(--size-dot);
  border-radius: var(--radius-circle);
  background: var(--color-accent-700); // 3.61:1 on parchment (DS accent-500 fails 1.4.11)
}

.bar {
  flex-direction: column;
  gap: var(--tab-gap);
  padding: 0 var(--spacing-100);
}

// lg text row inside the green TopBar (rendered from step 7).
.row {
  flex-direction: row;
  gap: var(--spacing-200);
  height: var(--min-touch-target);
  padding: 0 var(--spacing-300);
  color: var(--color-white);
  opacity: 0.85;

  &.active {
    opacity: 1;
    box-shadow: inset 0 calc(-1 * var(--spacing-50)) 0 var(--color-accent-500);
  }

  .icon {
    width: var(--spacing-500);
    height: var(--spacing-500);
  }

  .label {
    font-size: var(--font-size-600);
    letter-spacing: var(--letter-spacing-200);
    text-transform: none;
  }

  .dot {
    top: var(--spacing-200);
    right: var(--spacing-200);
  }
}

@media (prefers-reduced-motion: reduce) {
  .item {
    transition: none;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/navigation/tab-bar-item`
Expected: PASS (7 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/components/navigation/tab-bar-item && pnpm exec eslint src/components/navigation/tab-bar-item && pnpm exec stylelint 'src/components/navigation/tab-bar-item/**/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/components/navigation/tab-bar-item
git commit -m "feat(navigation): add TabBarItem primitive"
```

---

### Task 4.3: `SellFab`

**Files:**

- Create: `src/components/navigation/sell-fab/index.tsx`
- Create: `src/components/navigation/sell-fab/sell-fab.module.scss`
- Test: `src/components/navigation/sell-fab/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `HiPlus` from `react-icons/hi`.
- Produces: `export interface SellFabProps { onClick: (event: React.MouseEvent<HTMLButtonElement>) => void; busy?: boolean; variant?: 'fab' | 'pill'; className?: string }`, `export default function SellFab(props: SellFabProps)` — `src/components/navigation/sell-fab/index.tsx`. Accessible names: fab `"Sell your gear"`, pill `"Sell"`.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import SellFab from '../index';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SellFab', () => {
  it('renders the FAB as a named icon-only button', () => {
    render(<SellFab onClick={vi.fn()} />);
    const button = screen.getByRole('button', { name: /sell your gear/i });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).not.toHaveAttribute('aria-busy');
    expect(button.className).toContain('fab');
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('calls onClick with the click event', () => {
    const onClick = vi.fn();
    render(<SellFab onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: /sell your gear/i }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0][0]).toHaveProperty('type', 'click');
  });

  it('exposes aria-busy while the sell decision is loading', () => {
    render(<SellFab onClick={vi.fn()} busy />);
    expect(screen.getByRole('button', { name: /sell your gear/i })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('renders the pill variant with a visible "Sell" label', () => {
    render(<SellFab onClick={vi.fn()} variant="pill" />);
    const button = screen.getByRole('button', { name: 'Sell' });
    expect(button.className).toContain('pill');
    expect(button.className).not.toContain('fab');
  });

  it('appends a custom className', () => {
    render(<SellFab onClick={vi.fn()} className="extra" />);
    expect(screen.getByRole('button', { name: /sell your gear/i })).toHaveClass('extra');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/navigation/sell-fab`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/components/navigation/sell-fab/index.tsx`:

```tsx
'use client';

import React from 'react';
import { HiPlus } from 'react-icons/hi';
import styles from './sell-fab.module.scss';

export interface SellFabProps {
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** `aria-busy` while auth / member / permissions are resolving — the click is a no-op then. */
  busy?: boolean;
  /** `fab` = 48px circle in the bottom pill; `pill` = 44px labelled button in the lg nav row. */
  variant?: 'fab' | 'pill';
  className?: string;
}

export default function SellFab({
  onClick,
  busy = false,
  variant = 'fab',
  className,
}: SellFabProps) {
  const classes = [variant === 'pill' ? styles.pill : styles.fab, className]
    .filter(Boolean)
    .join(' ');

  if (variant === 'pill') {
    return (
      <button
        type="button"
        className={classes}
        onClick={onClick}
        aria-busy={busy ? true : undefined}
      >
        <HiPlus className={styles.pillIcon} aria-hidden="true" />
        <span>Sell</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      aria-label="Sell your gear"
      aria-busy={busy ? true : undefined}
    >
      <HiPlus className={styles.icon} aria-hidden="true" />
    </button>
  );
}
```

`src/components/navigation/sell-fab/sell-fab.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

.fab {
  // (60 − 48) / 2 + 8 → the FAB's top edge floats 8px above the pill's top edge.
  --sell-fab-lift: calc(
    ((var(--height-nav-bottom) - var(--size-fab)) / 2 + var(--spacing-200)) * -1
  );

  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--size-fab);
  height: var(--size-fab);
  padding: 0;
  border: none;
  border-radius: var(--radius-circle);
  background: var(--color-accent-500);
  color: var(--color-white);
  box-shadow: var(--shadow-sell);
  cursor: pointer;
  transform: translateY(var(--sell-fab-lift));
  transition:
    transform var(--duration-100) var(--easing-spring),
    background-color var(--duration-100) var(--easing-out);

  // Always the composed transform so the float never snaps back.
  &:active {
    transform: translateY(var(--sell-fab-lift)) scale(0.95);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
  }

  // Spec §3 (sell-fab): hover only where hover exists, so a tap never leaves it enlarged.
  @media (hover: hover) {
    &:hover {
      background: var(--color-accent-600);
      transform: translateY(var(--sell-fab-lift)) scale(1.08);
    }
  }
}

.icon {
  width: var(--spacing-600);
  height: var(--spacing-600);
}

.pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-100);
  height: var(--min-touch-target);
  padding: 0 var(--spacing-400);
  border: none;
  border-radius: var(--radius-800);
  background: var(--color-accent-500);
  color: var(--color-neutral-900); // 5.6:1 (white on accent measures 3.03:1)
  font-family: var(--font-family-sans);
  font-size: var(--font-size-600);
  font-weight: var(--font-weight-600);
  cursor: pointer;
  transition: background-color var(--duration-100) var(--easing-out);

  &:hover {
    background: var(--color-accent-600);
  }

  &:focus-visible {
    outline: 2px solid var(--surface-page);
    outline-offset: var(--focus-ring-offset);
  }
}

.pillIcon {
  width: var(--spacing-500);
  height: var(--spacing-500);
}

@media (prefers-reduced-motion: reduce) {
  .fab,
  .pill {
    transition: none;
  }

  .fab:hover,
  .fab:active {
    transform: translateY(var(--sell-fab-lift));
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/navigation/sell-fab`
Expected: PASS (5 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/components/navigation/sell-fab && pnpm exec eslint src/components/navigation/sell-fab && pnpm exec stylelint 'src/components/navigation/sell-fab/**/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/components/navigation/sell-fab
git commit -m "feat(navigation): add SellFab (fab + pill variants)"
```

---

### Task 4.4: `BottomTabBar`

**Files:**

- Create: `src/components/navigation/bottom-tab-bar/index.tsx`
- Create: `src/components/navigation/bottom-tab-bar/bottom-tab-bar.module.scss`
- Test: `src/components/navigation/bottom-tab-bar/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `TabBarItem`, `type TabItem` from `@/components/navigation/tab-bar-item` (Task 4.2).
- Produces: `export interface BottomTabBarProps { items: TabItem[]; sell: React.ReactNode; hidden?: boolean; inert?: boolean; className?: string }`, `export default function BottomTabBar(props)` — `src/components/navigation/bottom-tab-bar/index.tsx`. Renders `<nav aria-label="Primary" data-shell-bottom-bar>` with `items[0..1]`, the sell slot, `items[2..]`.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, cleanup } from '@testing-library/react';
import { HiOutlineHome, HiHome, HiOutlineSearch, HiSearch } from 'react-icons/hi';
import type { TabItem } from '@/components/navigation/tab-bar-item';
import BottomTabBar from '../index';

const item = (id: string, label: string, href: string, extra: Partial<TabItem> = {}): TabItem => ({
  id,
  label,
  href,
  icon: HiOutlineHome,
  activeIcon: HiHome,
  isActive: false,
  ...extra,
});

const items: TabItem[] = [
  item('home', 'Home', '/', { isActive: true }),
  item('browse', 'Browse', '/search', { icon: HiOutlineSearch, activeIcon: HiSearch }),
  item('inbox', 'Inbox', '/dashboard/messages', { busy: true }),
  item('saved', 'Saved', '/dashboard/watchlist', { gate: vi.fn() }),
];

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('BottomTabBar', () => {
  it('renders a Primary navigation with the sell slot between Browse and Inbox', () => {
    render(<BottomTabBar items={items} sell={<button type="button">Sell stub</button>} />);
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(nav).toHaveAttribute('data-shell-bottom-bar');
    const slots = within(nav).getAllByRole('listitem');
    expect(slots).toHaveLength(5);
    expect(within(slots[0]).getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(within(slots[1]).getByRole('link', { name: 'Browse' })).toBeInTheDocument();
    expect(within(slots[2]).getByRole('button', { name: 'Sell stub' })).toBeInTheDocument();
    expect(within(slots[3]).getByRole('link', { name: 'Inbox' })).toBeInTheDocument();
    expect(within(slots[4]).getByRole('button', { name: 'Saved' })).toBeInTheDocument();
  });

  it('passes active, busy and gate through to the items', () => {
    render(<BottomTabBar items={items} sell={null} />);
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Browse' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Inbox' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Saved' })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    );
  });

  it('omits hidden and inert by default', () => {
    render(<BottomTabBar items={items} sell={null} />);
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(nav).not.toHaveAttribute('hidden');
    expect(nav).not.toHaveAttribute('inert');
  });

  it('is removed from view with the hidden attribute', () => {
    render(<BottomTabBar items={items} sell={null} hidden />);
    const nav = screen.getByRole('navigation', { name: 'Primary', hidden: true });
    expect(nav).toHaveAttribute('hidden');
    expect(nav).not.toBeVisible();
  });

  it('carries the inert attribute while an overlay is open', () => {
    render(<BottomTabBar items={items} sell={null} inert />);
    expect(screen.getByRole('navigation', { name: 'Primary', hidden: true })).toHaveAttribute(
      'inert',
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/components/navigation/bottom-tab-bar`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/components/navigation/bottom-tab-bar/index.tsx`:

```tsx
'use client';

import React from 'react';
import TabBarItem, { type TabItem } from '@/components/navigation/tab-bar-item';
import styles from './bottom-tab-bar.module.scss';

export interface BottomTabBarProps {
  items: TabItem[];
  /** The Sell FAB, rendered in the centre slot. */
  sell: React.ReactNode;
  /** HTML `hidden` — keyboard open or route opted out (`config.bottomBar === false`). */
  hidden?: boolean;
  /** HTML `inert` — a shell overlay (sheet, modal, search) is open above the bar. */
  inert?: boolean;
  className?: string;
}

export default function BottomTabBar({
  items,
  sell,
  hidden = false,
  inert = false,
  className,
}: BottomTabBarProps) {
  const leading = items.slice(0, 2);
  const trailing = items.slice(2);

  return (
    <nav
      aria-label="Primary"
      data-shell-bottom-bar=""
      hidden={hidden}
      inert={inert}
      className={[styles.bar, className].filter(Boolean).join(' ')}
    >
      <ul className={styles.list}>
        {leading.map((item) => (
          <li key={item.id} className={styles.slot}>
            <TabBarItem item={item} />
          </li>
        ))}
        <li className={styles.sellSlot}>{sell}</li>
        {trailing.map((item) => (
          <li key={item.id} className={styles.slot}>
            <TabBarItem item={item} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
```

`src/components/navigation/bottom-tab-bar/bottom-tab-bar.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

.bar {
  position: fixed;
  bottom: calc(var(--spacing-400) + env(safe-area-inset-bottom, 0px));
  left: 50%;
  z-index: var(--z-600);
  width: calc(100% - var(--spacing-700));
  max-width: var(--width-pill-max);
  height: var(--height-nav-bottom);
  padding: 0 var(--spacing-200);
  background: var(--surface-nav-pill);
  backdrop-filter: blur(var(--blur-glass)) saturate(1.4); // autoprefixer emits -webkit-backdrop-filter
  border: 1px solid color-mix(in srgb, var(--color-surface-500) 60%, transparent);
  border-radius: var(--radius-800);
  box-shadow: var(--shadow-300);
  transform: translateX(-50%);

  // The module's own display would otherwise beat normalize's [hidden] rule.
  &[hidden] {
    display: none;
  }

  @supports not (backdrop-filter: blur(1px)) {
    background: var(--surface-raised);
  }

  // Desktop uses the TopBar nav row (step 7); removing the pill keeps one Primary nav exposed.
  @include breakpoint(lg) {
    display: none;
  }
}

.list {
  display: flex;
  align-items: center;
  height: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}

.slot {
  display: flex;
  flex: 1 1 0;
  justify-content: center;
}

.sellSlot {
  display: flex;
  flex: 0 0 var(--spacing-1000);
  align-items: center;
  justify-content: center;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/components/navigation/bottom-tab-bar`
Expected: PASS (5 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/components/navigation/bottom-tab-bar && pnpm exec eslint src/components/navigation/bottom-tab-bar && pnpm exec stylelint 'src/components/navigation/bottom-tab-bar/**/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/components/navigation/bottom-tab-bar
git commit -m "feat(navigation): add BottomTabBar pill"
```

---

### Task 4.5: `useShellBadges`

**Files:**

- Create: `src/features/shell/hooks/use-shell-badges.ts`
- Test: `src/features/shell/hooks/__tests__/use-shell-badges.test.tsx`

**Interfaces:**

- Consumes: `useIsMounted` (`@/features/shared/hooks/use-is-mounted`, step 1); `useAuth` (`@/features/auth/context`); `useContextStore` default (`@/features/context/stores/context-store`); `useShopPermissions(shopId) → { permissions, isPending }` (step 1); `hasAccess` (`@/features/shops/utils/check-permission`); `useUnreadCount(enabled)` (`@/features/messaging/hooks/use-unread-count`, key `['messages','unread-count']`); `useUnreadNotificationCount(enabled)` (`@/features/notifications/hooks/use-unread-notification-count`, key `['notifications','unread-count']`).
- Produces: `export interface ShellBadges { inboxDot: boolean; inboxCount: number; accountDot: boolean; accountCount: number }`, `export function useShellBadges(): ShellBadges` — `src/features/shell/hooks/use-shell-badges.ts`.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import { useShellBadges } from '../use-shell-badges';

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const getMessagesUnread = vi.hoisted(() => vi.fn());
const getNotificationsUnread = vi.hoisted(() => vi.fn());
const getMyShopRole = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/services/messaging', () => ({ getUnreadCount: getMessagesUnread }));
vi.mock('@/features/notifications/services/notifications', () => ({
  getUnreadCount: getNotificationsUnread,
}));
vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole }));

const shopRole = (messaging: 'full' | 'view' | 'none') => ({
  shop_roles: {
    slug: 'staff',
    permissions: {
      listings: 'none',
      pricing: 'none',
      orders: 'none',
      messaging,
      shop_settings: 'none',
      members: 'none',
    },
  },
});

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

const asShop = () =>
  useContextStore.setState({
    activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
  });

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  getMessagesUnread.mockResolvedValue({ count: 0 });
  getNotificationsUnread.mockResolvedValue({ count: 0 });
});

describe('useShellBadges', () => {
  it('never calls the unread services for a guest', async () => {
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await Promise.resolve();
    expect(getMessagesUnread).not.toHaveBeenCalled();
    expect(getNotificationsUnread).not.toHaveBeenCalled();
    expect(result.current).toEqual({
      inboxDot: false,
      inboxCount: 0,
      accountDot: false,
      accountCount: 0,
    });
  });

  it('shows both dots for a member with unread messages and notifications', async () => {
    authState.user = { id: 'u1' };
    getMessagesUnread.mockResolvedValue({ count: 3 });
    getNotificationsUnread.mockResolvedValue({ count: 1 });
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.inboxDot).toBe(true));
    await waitFor(() => expect(result.current.accountDot).toBe(true));
    expect(result.current.inboxCount).toBe(3);
    expect(result.current.accountCount).toBe(1);
    expect(getMyShopRole).not.toHaveBeenCalled();
  });

  it('keeps the dots off at zero counts', async () => {
    authState.user = { id: 'u1' };
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(getMessagesUnread).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(getNotificationsUnread).toHaveBeenCalledTimes(1));
    expect(result.current.inboxDot).toBe(false);
    expect(result.current.accountDot).toBe(false);
  });

  it('does not call the messages unread service while shop permissions are pending', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockReturnValue(new Promise(() => {}));
    asShop();
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(getMyShopRole).toHaveBeenCalledWith('shop-1'));
    await waitFor(() => expect(getNotificationsUnread).toHaveBeenCalledTimes(1));
    expect(getMessagesUnread).not.toHaveBeenCalled();
    expect(result.current.inboxDot).toBe(false);
  });

  it('does not call the messages unread service in a shop without messaging access', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockResolvedValue(shopRole('none'));
    asShop();
    renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(getMyShopRole).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(getNotificationsUnread).toHaveBeenCalledTimes(1));
    expect(getMessagesUnread).not.toHaveBeenCalled();
  });

  it('calls the messages unread service in a shop with messaging access', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockResolvedValue(shopRole('view'));
    getMessagesUnread.mockResolvedValue({ count: 2 });
    asShop();
    const { result } = renderHook(() => useShellBadges(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.inboxDot).toBe(true));
    expect(result.current.inboxCount).toBe(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-shell-badges.test.tsx`
Expected: FAIL with `Failed to resolve import "../use-shell-badges"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/hooks/use-shell-badges.ts`:

```ts
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { hasAccess } from '@/features/shops/utils/check-permission';
import { useUnreadCount } from '@/features/messaging/hooks/use-unread-count';
import { useUnreadNotificationCount } from '@/features/notifications/hooks/use-unread-notification-count';

export interface ShellBadges {
  /** Unread messages > 0 (Inbox tab dot, --color-accent-700). */
  inboxDot: boolean;
  inboxCount: number;
  /** Unread notifications > 0 (avatar dot, --color-accent-500 on green). */
  accountDot: boolean;
  accountCount: number;
}

export function useShellBadges(): ShellBadges {
  const mounted = useIsMounted();
  const { isAuthenticated } = useAuth();
  const activeContext = useContextStore.use.activeContext();
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { permissions, isPending } = useShopPermissions(shopId);
  const isMemberCtx = mounted && activeContext.type === 'member';

  // ['messages','unread-count'] 403s in shop context without messaging access (→ revocation),
  // so it is enabled only once permissions have resolved AND grant access.
  const inboxEnabled =
    mounted &&
    isAuthenticated &&
    (isMemberCtx || (!isPending && hasAccess(permissions, 'messaging')));
  // ['notifications','unread-count'] is per-user and cannot 403.
  const accountEnabled = mounted && isAuthenticated;

  const unreadMessages = useUnreadCount(inboxEnabled);
  const unreadNotifications = useUnreadNotificationCount(accountEnabled);

  // Both keys are context-/auth-blind: never surface a cached count the current state may not see.
  const inboxCount = inboxEnabled ? (unreadMessages.data?.count ?? 0) : 0;
  const accountCount = accountEnabled ? (unreadNotifications.data?.count ?? 0) : 0;

  return {
    inboxDot: inboxCount > 0,
    inboxCount,
    accountDot: accountCount > 0,
    accountCount,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-shell-badges.test.tsx`
Expected: PASS (6 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/features/shell/hooks && pnpm exec eslint src/features/shell/hooks && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/hooks/use-shell-badges.ts src/features/shell/hooks/__tests__/use-shell-badges.test.tsx
git commit -m "feat(shell): add useShellBadges (inbox + account dots)"
```

---

### Task 4.6: `useTabItems`

**Files:**

- Create: `src/features/shell/hooks/use-tab-items.ts`
- Test: `src/features/shell/hooks/__tests__/use-tab-items.test.tsx`

**Interfaces:**

- Consumes: `TABS: readonly TabDef[]` (`@/features/shell/config/routes`, step 2 — `TabDef { id, label, href, icon, activeIcon, isActive(pathname), auth: 'public' | 'member', gateReason?: 'inbox-guest' | 'saved-guest' }`); `useShellStore.getState().openGate(reason, opener, continueWith)` (step 2); `useShellBadges` (Task 4.5); `type TabItem` (Task 4.2); `useIsMounted`, `useAuth`, `useContextStore`, `useShopPermissions().isPending`, `hasAccess`, `usePathname`.
- Produces: `export function useTabItems(): TabItem[]` — `src/features/shell/hooks/use-tab-items.ts`.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { MouseEvent, ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import { useTabItems } from '../use-tab-items';

const nav = vi.hoisted(() => ({ pathname: '/' }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const getMessagesUnread = vi.hoisted(() => vi.fn());
const getNotificationsUnread = vi.hoisted(() => vi.fn());
const getMyShopRole = vi.hoisted(() => vi.fn());
vi.mock('@/features/messaging/services/messaging', () => ({ getUnreadCount: getMessagesUnread }));
vi.mock('@/features/notifications/services/notifications', () => ({
  getUnreadCount: getNotificationsUnread,
}));
vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole }));

const shopRole = (messaging: 'full' | 'view' | 'none') => ({
  shop_roles: {
    slug: 'staff',
    permissions: {
      listings: 'none',
      pricing: 'none',
      orders: 'none',
      messaging,
      shop_settings: 'none',
      members: 'none',
    },
  },
});

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

const gateEvent = (button: HTMLButtonElement) =>
  ({ currentTarget: button }) as unknown as MouseEvent<HTMLButtonElement>;

const asShop = () =>
  useContextStore.setState({
    activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
  });

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  nav.pathname = '/';
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  getMessagesUnread.mockResolvedValue({ count: 0 });
  getNotificationsUnread.mockResolvedValue({ count: 0 });
  // happy-dom's real matchMedia matches (min-width: 1024px) and would short-circuit openGate.
  vi.stubGlobal(
    'matchMedia',
    vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useTabItems', () => {
  it('returns the four tabs in order with no gates while auth is resolving', () => {
    authState.isLoading = true;
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    expect(result.current.map((t) => t.id)).toEqual(['home', 'browse', 'inbox', 'saved']);
    expect(result.current.every((t) => t.gate === undefined && !t.busy)).toBe(true);
    expect(result.current[0].isActive).toBe(true);
  });

  it('gates Inbox and Saved for a resolved guest, carrying the tab href as the continuation', () => {
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    const [home, browse, inbox, saved] = result.current;
    expect(home.gate).toBeUndefined();
    expect(browse.gate).toBeUndefined();
    const opener = document.createElement('button');
    inbox.gate!(gateEvent(opener));
    expect(useShellStore.getState().gate).toEqual({
      reason: 'inbox-guest',
      returnFocusTo: opener,
      continueWith: { kind: 'href', href: '/dashboard/messages' },
    });
    saved.gate!(gateEvent(opener));
    expect(useShellStore.getState().gate).toEqual({
      reason: 'saved-guest',
      returnFocusTo: opener,
      continueWith: { kind: 'href', href: '/dashboard/watchlist' },
    });
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('renders plain links for a member and folds the unread count into the Inbox dot', async () => {
    authState.user = { id: 'u1' };
    getMessagesUnread.mockResolvedValue({ count: 3 });
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current[2].dot).toBe(true));
    expect(result.current[2].dotLabel).toBe('3 unread');
    expect(result.current.every((t) => t.gate === undefined && !t.busy)).toBe(true);
  });

  it('marks the tab whose isActive matches the pathname', () => {
    nav.pathname = '/dashboard/following';
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    expect(result.current.map((t) => t.isActive)).toEqual([false, false, false, true]);
  });

  it('renders Inbox as a busy link while shop permissions are pending', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockReturnValue(new Promise(() => {}));
    asShop();
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    await waitFor(() => expect(getMyShopRole).toHaveBeenCalledWith('shop-1'));
    expect(result.current[2].busy).toBe(true);
    expect(result.current[2].gate).toBeUndefined();
    expect(result.current[3].gate).toBeUndefined();
    expect(result.current[3].busy).toBeUndefined();
  });

  it('gates Inbox with inbox-no-permission once a shop role without messaging resolves', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockResolvedValue(shopRole('none'));
    asShop();
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current[2].gate).toBeDefined());
    expect(result.current[2].busy).toBeUndefined();
    const opener = document.createElement('button');
    result.current[2].gate!(gateEvent(opener));
    expect(useShellStore.getState().gate).toEqual({
      reason: 'inbox-no-permission',
      returnFocusTo: opener,
      continueWith: null,
    });
  });

  it('renders Inbox as a plain link in a shop with messaging access', async () => {
    authState.user = { id: 'u1' };
    getMyShopRole.mockResolvedValue(shopRole('view'));
    asShop();
    const { result } = renderHook(() => useTabItems(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current[2].busy).toBeUndefined());
    expect(result.current[2].gate).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-tab-items.test.tsx`
Expected: FAIL with `Failed to resolve import "../use-tab-items"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/hooks/use-tab-items.ts`:

```ts
import { usePathname } from 'next/navigation';
import type { TabItem } from '@/components/navigation/tab-bar-item';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import { TABS } from '@/features/shell/config/routes';
import { useShellBadges } from '@/features/shell/hooks/use-shell-badges';
import useShellStore from '@/features/shell/stores/shell-store';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { hasAccess } from '@/features/shops/utils/check-permission';

/**
 * TABS + auth + context + permissions + badges → TabItem[]. Consumed by BottomTabBar and (step 7)
 * the lg PrimaryNav row, so gating/active logic lives and is tested exactly once.
 */
export function useTabItems(): TabItem[] {
  const pathname = usePathname() ?? '/';
  const mounted = useIsMounted();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const activeContext = useContextStore.use.activeContext();
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { permissions, isPending } = useShopPermissions(shopId);
  const badges = useShellBadges();
  const isShopCtx = mounted && activeContext.type === 'shop';
  const resolving = !mounted || authLoading;

  return TABS.map((tab) => {
    const item: TabItem = {
      id: tab.id,
      label: tab.label,
      href: tab.href,
      icon: tab.icon,
      activeIcon: tab.activeIcon,
      isActive: tab.isActive(pathname),
    };

    if (tab.id === 'inbox' && badges.inboxDot) {
      item.dot = true;
      item.dotLabel = `${badges.inboxCount} unread`;
    }

    // While auth resolves every tab is a plain link: a real guest who taps before hydration
    // hits the proxy's /?login=true redirect, a member gets a working link immediately.
    if (resolving || tab.auth === 'public') return item;

    if (!isAuthenticated) {
      const reason = tab.gateReason;
      if (reason) {
        item.gate = (event) =>
          useShellStore
            .getState()
            .openGate(reason, event.currentTarget, { kind: 'href', href: tab.href });
      }
      return item;
    }

    if (tab.id === 'inbox' && isShopCtx) {
      if (isPending) {
        item.busy = true;
        return item;
      }
      if (!hasAccess(permissions, 'messaging')) {
        item.gate = (event) =>
          useShellStore.getState().openGate('inbox-no-permission', event.currentTarget, null);
      }
    }

    return item;
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-tab-items.test.tsx`
Expected: PASS (7 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/features/shell/hooks && pnpm exec eslint src/features/shell/hooks && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/hooks/use-tab-items.ts src/features/shell/hooks/__tests__/use-tab-items.test.tsx
git commit -m "feat(shell): add useTabItems (auth/context/permission gating)"
```

---

### Task 4.7: `useSellEntry`

**Files:**

- Create: `src/features/shell/hooks/use-sell-entry.ts`
- Test: `src/features/shell/hooks/__tests__/use-sell-entry.test.tsx`

**Interfaces:**

- Consumes: `useShellStore.getState().openGate / openSellerOnboarding` (step 2); `useMember(userId, enabled)` (`@/features/members/hooks/use-member`, `data.is_seller`); `useShopPermissions().isPending`; `hasAccess`; `useIsMounted`; `useAuth`; `useContextStore`; `useRouter`.
- Produces: `export interface SellEntry { onSell: (opener?: HTMLElement | null) => void; busy: boolean }`, `export function useSellEntry(): SellEntry` — `src/features/shell/hooks/use-sell-entry.ts`.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { useSellEntry } from '../use-sell-entry';

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const getMember = vi.hoisted(() => vi.fn());
const getMyShopRole = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));
vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole }));

const memberRow = (isSeller: boolean) =>
  ({ id: 'u1', first_name: 'Ada', last_name: 'Lovelace', is_seller: isSeller }) as any;
const shopRole = (listings: 'full' | 'none') => ({
  shop_roles: {
    slug: 'staff',
    permissions: {
      listings,
      pricing: 'none',
      orders: 'none',
      messaging: 'none',
      shop_settings: 'none',
      members: 'none',
    },
  },
});

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

const asShop = () =>
  useContextStore.setState({
    activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
  });

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  authState.isLoading = false;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  vi.stubGlobal(
    'matchMedia',
    vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useSellEntry', () => {
  it('guest → opens the sell-guest gate with a sell continuation', () => {
    const opener = document.createElement('button');
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    expect(result.current.busy).toBe(false);
    result.current.onSell(opener);
    expect(useShellStore.getState().gate).toEqual({
      reason: 'sell-guest',
      returnFocusTo: opener,
      continueWith: { kind: 'sell' },
    });
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('auth loading → busy, tap is a no-op', () => {
    authState.isLoading = true;
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    expect(result.current.busy).toBe(true);
    result.current.onSell(null);
    expect(useShellStore.getState().gate).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('member row loading → busy, tap is a no-op', () => {
    authState.user = { id: 'u1' };
    getMember.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    expect(result.current.busy).toBe(true);
    result.current.onSell(null);
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('non-seller → opens the shared SellerOnboardingModal', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(false));
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.busy).toBe(false));
    result.current.onSell(null);
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(true);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('seller → pushes the create-listing wizard', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(true));
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.busy).toBe(false));
    result.current.onSell(null);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new');
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
  });

  it('shop context with listings access → pushes the wizard (busy while permissions pend)', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(false));
    getMyShopRole.mockResolvedValue(shopRole('full'));
    asShop();
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    expect(result.current.busy).toBe(true);
    await waitFor(() => expect(result.current.busy).toBe(false));
    result.current.onSell(null);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new');
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
  });

  it('shop context without listings access → opens the sell-no-permission gate', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(true));
    getMyShopRole.mockResolvedValue(shopRole('none'));
    asShop();
    const opener = document.createElement('button');
    const { result } = renderHook(() => useSellEntry(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.busy).toBe(false));
    result.current.onSell(opener);
    expect(useShellStore.getState().gate).toEqual({
      reason: 'sell-no-permission',
      returnFocusTo: opener,
      continueWith: null,
    });
    expect(nav.push).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-sell-entry.test.tsx`
Expected: FAIL with `Failed to resolve import "../use-sell-entry"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/hooks/use-sell-entry.ts`:

```ts
import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';
import useShellStore from '@/features/shell/stores/shell-store';
import { useShopPermissions } from '@/features/shops/hooks/use-shop-permissions';
import { hasAccess } from '@/features/shops/utils/check-permission';

export interface SellEntry {
  /** Runs the Sell decision tree. `opener` becomes the gate sheet's / auth modal's focus-return target. */
  onSell: (opener?: HTMLElement | null) => void;
  /** Auth, member row or shop permissions still resolving — render `aria-busy`, taps are no-ops. */
  busy: boolean;
}

/**
 * One decision tree for the FAB, the lg Sell pill, the hub actions and /sell's SellCta:
 * 1. resolving → no-op · 2. guest → gate('sell-guest', {kind:'sell'}) · 3. shop ctx → wizard or
 * gate('sell-no-permission') · 4. member with is_seller === false → SellerOnboardingModal ·
 * 5. seller → /dashboard/listings/new.
 */
export function useSellEntry(): SellEntry {
  const router = useRouter();
  const mounted = useIsMounted();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const memberQuery = useMember(user?.id ?? '', !!user);
  const activeContext = useContextStore.use.activeContext();
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { permissions, isPending: permissionsPending } = useShopPermissions(shopId);

  const isShopCtx = mounted && activeContext.type === 'shop';
  // TanStack v5: status === 'pending' until the members row (or null) arrives.
  const memberLoading = memberQuery.isPending;
  const busy =
    !mounted ||
    authLoading ||
    (isAuthenticated && memberLoading) ||
    (isShopCtx && permissionsPending);
  const canCreateListings = hasAccess(permissions, 'listings');
  const isSeller = memberQuery.data?.is_seller;

  const onSell = useCallback(
    (opener?: HTMLElement | null) => {
      if (busy) return;
      const shell = useShellStore.getState();
      if (!isAuthenticated) {
        shell.openGate('sell-guest', opener ?? null, { kind: 'sell' });
        return;
      }
      if (isShopCtx) {
        if (canCreateListings) router.push('/dashboard/listings/new');
        else shell.openGate('sell-no-permission', opener ?? null, null);
        return;
      }
      if (isSeller === false) {
        shell.openSellerOnboarding();
        return;
      }
      // POST /api/listings has no is_seller check, so routing straight to the wizard is safe.
      router.push('/dashboard/listings/new');
    },
    [busy, isAuthenticated, isShopCtx, canCreateListings, isSeller, router],
  );

  return { onSell, busy };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/hooks/__tests__/use-sell-entry.test.tsx`
Expected: PASS (7 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/features/shell/hooks && pnpm exec eslint src/features/shell/hooks && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/hooks/use-sell-entry.ts src/features/shell/hooks/__tests__/use-sell-entry.test.tsx
git commit -m "feat(shell): add useSellEntry decision tree"
```

---

### Task 4.8: `NavGateSheet`

**Files:**

- Create: `src/features/shell/components/nav-gate-sheet/index.tsx`
- Create: `src/features/shell/components/nav-gate-sheet/nav-gate-sheet.module.scss`
- Test: `src/features/shell/components/nav-gate-sheet/__tests__/index.test.tsx`
- Modify: `docs/launch-checklist.md:41` (append one item to the end of "Nice to Have (post-launch is fine)"; the file is 41 lines on `main`)

**Interfaces:**

- Consumes: `BottomSheet` with `initialFocusRef?: RefObject<HTMLElement | null>` + `inert` when closed + its own Close button (step 1); `useShellStore.use.gate() / .closeGate() / getState().setPendingSell()` (step 2, `gate: { reason, returnFocusTo, continueWith } | null`); `useAuthModalStore.getState().openLogin(opts) / openRegister(undefined, opts)` (step 2); `type NavGateReason` (`@/features/shell/types`); `useContextStore` default (`activeContext`, `getState().switchToMember()` — `src/features/context/stores/context-store.ts`); `useShop(id, enabled)` (`@/features/shops/hooks/use-shops`, key `['shops', id]`, `data.shop_name: string`); `useMember(userId, enabled)` (`@/features/members/hooks/use-member`, key `['members', userId]`, `data.first_name: string`, `data.last_name: string`); `formatMemberName(firstName: string, lastName: string)` (`@/features/members/utils/format-name`); `useToast().showToast({ type, message, description })` (`@/components/indicators/toast/context` — `description` is required); `useRouter`; `Button` (`@/components/controls/button`, re-exported from `@/components/controls`) with its step-1 Task 1.15 additions — `ref?: React.Ref<HTMLButtonElement>` forwarded to the native `<button>` and `onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void` — plus its existing `style` (default `'primary'`), `outline` and `fullWidth` props.
- Produces: `export default function NavGateSheet()` — `src/features/shell/components/nav-gate-sheet/index.tsx`. Titles: `inbox-guest` "Sign in to see your messages" · `saved-guest` "Sign in to see your saved gear" · `sell-guest` "Sign in to sell your gear" · `inbox-no-permission` "Your role can't view messages for {shop}" · `sell-no-permission` "Your role can't create listings for {shop}". The two actions are the shared `Button` — `<Button fullWidth>` (default `style="primary"`) for the first action and `<Button outline fullWidth>` for the second; the first receives `ref={firstButtonRef}` (the Task 1.15 `ref` prop reaches the native `<button>`) so `initialFocusRef` lands on it. The module styles only the layout (`.actions`) and the text-style controls (`.textLink`) — it has no button-colour rules of its own.
- **Recorded deviation from contract §3.15.** The contract has the no-permission "Switch to my profile" call `useContextSwitch().switchToMember()`; that hook is created in step 6 and no step-6 task edits this sheet, so this task ships a local `switchToMember` that implements the contract §3.13 semantics **exactly**: no-op when the context is already `member`; otherwise `useContextStore.getState().switchToMember()` then `showToast({ type: 'success', message: \`Now acting as ${formatMemberName(member.first_name, member.last_name)}\`, description: 'Your context has been switched.' })`(the toast is skipped only if the member row is not cached yet — it never shows a placeholder name); no navigation inside the switch. The sheet then closes the gate and either pushes`/dashboard/messages`(inbox) or sets`pendingSell`(sell). Behaviour is identical to the hook; only the code location differs. The consolidation is recorded in`docs/launch-checklist.md`(this task, Step 3) so it is not lost; when it lands, the replacement is the one`switchToMember`function plus dropping the`useToast`/`useMember`/`formatMemberName` imports — the tests below assert behaviour (store state, toast payload, navigation), not implementation, and are designed to pass unchanged.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import type { Continuation, NavGateReason } from '@/features/shell/types';
import NavGateSheet from '../index';

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const showToast = vi.hoisted(() => vi.fn());
vi.mock('@/components/indicators/toast/context', () => ({ useToast: () => ({ showToast }) }));

const getMember = vi.hoisted(() => vi.fn());
const getShop = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));
vi.mock('@/features/shops/services/shop', () => ({ getShop }));

const memberRow = { id: 'u1', first_name: 'Ada', last_name: 'Lovelace' };

function renderSheet({ seedMember = true }: { seedMember?: boolean } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // In the app the signed-in member's row is already cached by the header, so seed the same
  // ['members', userId] key here instead of racing getMember before the click.
  if (seedMember) queryClient.setQueryData(['members', 'u1'], memberRow);
  return render(
    <QueryClientProvider client={queryClient}>
      <NavGateSheet />
    </QueryClientProvider>,
  );
}

const openGate = (
  reason: NavGateReason,
  returnFocusTo: HTMLElement | null = null,
  continueWith: Continuation | null = null,
) => act(() => useShellStore.setState({ gate: { reason, returnFocusTo, continueWith } }));

const asShop = () =>
  act(() =>
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    }),
  );

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = null;
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
  getMember.mockResolvedValue(memberRow);
  getShop.mockResolvedValue(null);
  if (!document.getElementById('modal-root')) {
    const el = document.createElement('div');
    el.id = 'modal-root';
    document.body.appendChild(el);
  }
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NavGateSheet', () => {
  it('titles the sheet per reason', () => {
    renderSheet();
    openGate('inbox-guest');
    expect(
      screen.getByRole('dialog', { name: 'Sign in to see your messages' }),
    ).toBeInTheDocument();
    openGate('saved-guest');
    expect(
      screen.getByRole('dialog', { name: 'Sign in to see your saved gear' }),
    ).toBeInTheDocument();
    openGate('sell-guest');
    expect(screen.getByRole('dialog', { name: 'Sign in to sell your gear' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'How selling works' })).toHaveAttribute(
      'href',
      '/sell',
    );
    asShop();
    openGate('inbox-no-permission');
    expect(
      screen.getByRole('dialog', { name: "Your role can't view messages for Reel Deals" }),
    ).toBeInTheDocument();
    openGate('sell-no-permission');
    expect(
      screen.getByRole('dialog', { name: "Your role can't create listings for Reel Deals" }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stay in Reel Deals' })).toBeInTheDocument();
  });

  it('"Sign in" closes the gate and opens the login modal with the opener and continuation', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    const continueWith: Continuation = { kind: 'href', href: '/dashboard/messages' };
    renderSheet();
    openGate('inbox-guest', opener, continueWith);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(useShellStore.getState().gate).toBeNull();
    expect(useAuthModalStore.getState().modal).toBe('login');
    expect(useAuthModalStore.getState().returnFocusTo).toBe(opener);
    expect(useAuthModalStore.getState().continueWith).toEqual(continueWith);
  });

  it('"Create an account" closes the gate and opens the register modal with the continuation', () => {
    const opener = document.createElement('button');
    renderSheet();
    openGate('sell-guest', opener, { kind: 'sell' });
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(useShellStore.getState().gate).toBeNull();
    expect(useAuthModalStore.getState().modal).toBe('register');
    expect(useAuthModalStore.getState().returnFocusTo).toBe(opener);
    expect(useAuthModalStore.getState().continueWith).toEqual({ kind: 'sell' });
  });

  it('"Keep browsing" clears the gate without any continuation', () => {
    renderSheet();
    openGate('saved-guest', null, { kind: 'href', href: '/dashboard/watchlist' });
    fireEvent.click(screen.getByRole('button', { name: 'Keep browsing' }));
    expect(useShellStore.getState().gate).toBeNull();
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(useAuthModalStore.getState().continueWith).toBeNull();
  });

  it('"Switch to my profile" switches context, toasts the member name and pushes the Inbox for inbox-no-permission', () => {
    authState.user = { id: 'u1' };
    asShop();
    renderSheet();
    openGate('inbox-no-permission');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith({
      type: 'success',
      message: 'Now acting as Ada Lovelace',
      description: 'Your context has been switched.',
    });
    expect(nav.push).toHaveBeenCalledWith('/dashboard/messages');
    expect(useShellStore.getState().gate).toBeNull();
    expect(useShellStore.getState().pendingSell).toBe(false);
  });

  it('"Switch to my profile" sets pendingSell for sell-no-permission instead of navigating', () => {
    authState.user = { id: 'u1' };
    asShop();
    renderSheet();
    openGate('sell-no-permission');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success', message: 'Now acting as Ada Lovelace' }),
    );
    expect(useShellStore.getState().pendingSell).toBe(true);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('"Switch to my profile" is a no-op switch (no toast) when the context is already member', () => {
    authState.user = { id: 'u1' };
    asShop();
    renderSheet();
    openGate('inbox-no-permission');
    // e.g. a context revocation landed while the sheet was open
    act(() => useContextStore.getState().switchToMember());
    fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).not.toHaveBeenCalled();
    expect(nav.push).toHaveBeenCalledWith('/dashboard/messages');
    expect(useShellStore.getState().gate).toBeNull();
  });

  it('still switches (silently) when the member row is not cached yet', () => {
    authState.user = { id: 'u1' };
    getMember.mockReturnValue(new Promise(() => {}));
    asShop();
    renderSheet({ seedMember: false });
    openGate('sell-no-permission');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to my profile' }));
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    expect(showToast).not.toHaveBeenCalled();
    expect(useShellStore.getState().pendingSell).toBe(true);
    expect(useShellStore.getState().gate).toBeNull();
  });

  it('"Stay in {shop}" just closes the gate', () => {
    asShop();
    renderSheet();
    openGate('inbox-no-permission');
    fireEvent.click(screen.getByRole('button', { name: 'Stay in Reel Deals' }));
    expect(useShellStore.getState().gate).toBeNull();
    expect(useContextStore.getState().activeContext.type).toBe('shop');
  });

  it('moves initial focus to the first action button', async () => {
    renderSheet();
    openGate('inbox-guest');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign in' })).toHaveFocus());
  });

  it('keeps its buttons inert while closed', () => {
    renderSheet();
    const signIn = screen.getByRole('button', { name: 'Sign in', hidden: true });
    expect(signIn.closest('[inert]')).not.toBeNull();
    openGate('inbox-guest');
    expect(screen.getByRole('button', { name: 'Sign in' }).closest('[inert]')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/nav-gate-sheet`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/components/nav-gate-sheet/index.tsx`:

```tsx
'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Button from '@/components/controls/button';
import BottomSheet from '@/components/layout/bottom-sheet';
import { useToast } from '@/components/indicators/toast/context';
import { useAuth } from '@/features/auth/context';
import useContextStore from '@/features/context/stores/context-store';
import { useMember } from '@/features/members/hooks/use-member';
import { formatMemberName } from '@/features/members/utils/format-name';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import useShellStore from '@/features/shell/stores/shell-store';
import type { NavGateReason } from '@/features/shell/types';
import { useShop } from '@/features/shops/hooks/use-shops';
import styles from './nav-gate-sheet.module.scss';

const GUEST_TITLES = {
  'inbox-guest': 'Sign in to see your messages',
  'saved-guest': 'Sign in to see your saved gear',
  'sell-guest': 'Sign in to sell your gear',
} as const;

type GuestReason = keyof typeof GUEST_TITLES;

function isGuestReason(reason: NavGateReason): reason is GuestReason {
  return reason in GUEST_TITLES;
}

export default function NavGateSheet() {
  const router = useRouter();
  const { showToast } = useToast();
  const { user } = useAuth();
  const gate = useShellStore.use.gate();
  const closeGate = useShellStore.use.closeGate();
  const activeContext = useContextStore.use.activeContext();
  const shopId = activeContext.type === 'shop' ? activeContext.shopId : '';
  const { data: shop } = useShop(shopId, activeContext.type === 'shop');
  const { data: member } = useMember(user?.id ?? '', !!user);
  // Reaches the native <button> through Button's `ref` prop (step 1 Task 1.15); BottomSheet
  // focuses it on open via `initialFocusRef`.
  const firstButtonRef = useRef<HTMLButtonElement | null>(null);

  // Children stay mounted while the sheet slides out, so keep the last reason for the title.
  const [lastReason, setLastReason] = useState<NavGateReason>('inbox-guest');
  if (gate && gate.reason !== lastReason) setLastReason(gate.reason);
  const reason = gate?.reason ?? lastReason;

  const shopName =
    (activeContext.type === 'shop' ? activeContext.shopName : undefined) ??
    shop?.shop_name ??
    'this shop';

  const title = isGuestReason(reason)
    ? GUEST_TITLES[reason]
    : reason === 'inbox-no-permission'
      ? `Your role can't view messages for ${shopName}`
      : `Your role can't create listings for ${shopName}`;

  const handOffToAuth = (kind: 'login' | 'register') => {
    if (!gate) return;
    const { returnFocusTo, continueWith } = gate;
    closeGate(); // the sheet restores focus to the opener…
    requestAnimationFrame(() => {
      // …then the modal opens with that same opener as its return target.
      const auth = useAuthModalStore.getState();
      if (kind === 'login') auth.openLogin({ returnFocusTo, continueWith });
      else auth.openRegister(undefined, { returnFocusTo, continueWith });
    });
  };

  /**
   * Local implementation of the `useContextSwitch().switchToMember()` contract (spec §3.13):
   * no-op when already a member, otherwise switch and toast "Now acting as {member}". The hook
   * itself ships in SP1 step 6 — see docs/launch-checklist.md, "NavGateSheet context switch".
   * Never navigates; SessionEffects' context subscription handles query invalidation.
   */
  const switchToMember = () => {
    const context = useContextStore.getState();
    if (context.activeContext.type === 'member') return;
    context.switchToMember();
    if (!member) return; // row not cached yet: switch silently rather than toast a placeholder name
    showToast({
      type: 'success',
      message: `Now acting as ${formatMemberName(member.first_name, member.last_name)}`,
      description: 'Your context has been switched.',
    });
  };

  const handleSwitchToMember = () => {
    switchToMember();
    closeGate();
    if (reason === 'inbox-no-permission') router.push('/dashboard/messages');
    else useShellStore.getState().setPendingSell(true);
  };

  return (
    <BottomSheet
      title={title}
      isOpen={gate !== null}
      onClose={closeGate}
      initialFocusRef={firstButtonRef}
    >
      <div className={styles.actions}>
        {isGuestReason(reason) ? (
          <>
            <Button ref={firstButtonRef} fullWidth onClick={() => handOffToAuth('login')}>
              Sign in
            </Button>
            <Button outline fullWidth onClick={() => handOffToAuth('register')}>
              Create an account
            </Button>
            {reason === 'sell-guest' && (
              <Link href="/sell" className={styles.textLink} onClick={closeGate}>
                How selling works
              </Link>
            )}
            <button type="button" className={styles.textLink} onClick={closeGate}>
              Keep browsing
            </button>
          </>
        ) : (
          <>
            <Button ref={firstButtonRef} fullWidth onClick={handleSwitchToMember}>
              Switch to my profile
            </Button>
            <Button outline fullWidth onClick={closeGate}>
              Stay in {shopName}
            </Button>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
```

`src/features/shell/components/nav-gate-sheet/nav-gate-sheet.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

.actions {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-300);
  padding-bottom: var(--spacing-600);
}

// The two action buttons are the shared Button (primary / primary outline) — no button colour,
// hover or focus rules live here.

.textLink {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: var(--min-touch-target);
  padding: 0 var(--spacing-400);
  background: none;
  border: none;
  color: var(--color-neutral-700);
  font-family: var(--font-family-sans);
  font-size: var(--font-size-600);
  font-weight: var(--font-weight-500);
  text-decoration: underline;
  text-underline-offset: var(--spacing-50);
  cursor: pointer;

  &:hover {
    color: var(--color-neutral-900);
  }

  &:focus-visible {
    outline: 2px solid var(--color-primary-500);
    outline-offset: var(--focus-ring-offset);
    border-radius: var(--radius-100);
  }
}
```

`docs/launch-checklist.md` — append this single line after the last "Nice to Have" item (`- [ ] **Session management** …`, L41 on `main`); keep it on one line (Prettier's markdown `proseWrap` is `preserve`, so long lines are not re-wrapped):

```md
- [ ] **NavGateSheet context switch** — `src/features/shell/components/nav-gate-sheet/index.tsx` implements "Switch to my profile" with a local `switchToMember` (already-member no-op + "Now acting as …" toast — the `useContextSwitch().switchToMember()` contract) because that hook shipped after the sheet (SP1 step 6). Replace the local function with `useContextSwitch().switchToMember()` and drop the `useToast` / `useMember` / `formatMemberName` imports; the sheet's tests assert behaviour and should pass unchanged.
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/nav-gate-sheet`
Expected: PASS (11 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/features/shell/components/nav-gate-sheet docs/launch-checklist.md && pnpm exec prettier --check docs/launch-checklist.md && pnpm exec eslint src/features/shell/components/nav-gate-sheet && pnpm exec stylelint 'src/features/shell/components/nav-gate-sheet/**/*.scss' && pnpm typecheck && grep -c "NavGateSheet context switch" docs/launch-checklist.md && grep -c "<Button" src/features/shell/components/nav-gate-sheet/index.tsx && grep -n "Step 6 replaces\|styles.primary\|styles.secondary" src/features/shell/components/nav-gate-sheet/index.tsx`
Expected: clean; the first grep prints `1`; the second prints `4`; the third prints nothing

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/nav-gate-sheet docs/launch-checklist.md
git commit -m "feat(shell): add NavGateSheet with auth hand-off and continuation"
```

---

### Task 4.9: `SellEntryController`

**Files:**

- Create: `src/features/shell/components/sell-entry-controller/index.tsx` (no scss)
- Test: `src/features/shell/components/sell-entry-controller/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `NavGateSheet` (Task 4.8); `useSellEntry` (Task 4.7); `SellerOnboardingModal` (`@/features/members/components/seller-onboarding-modal`, props `{ isOpen; onClose; userId: string; onComplete: (path: 'free' | 'shop') => void }`); `useShellStore.use.sellerOnboardingOpen() / .closeSellerOnboarding() / .pendingSell()` + `getState().setPendingSell(false)` (step 2); `useAuth`; `useRouter`.
- Produces: `export default function SellEntryController()` — `src/features/shell/components/sell-entry-controller/index.tsx`.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import SellEntryController from '../index';

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const getMember = vi.hoisted(() => vi.fn());
const getMyShopRole = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));
vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole }));

vi.mock('@/features/shell/components/nav-gate-sheet', () => ({
  default: () => <div data-testid="nav-gate-sheet" />,
}));

vi.mock('@/features/members/components/seller-onboarding-modal', () => ({
  default: ({
    isOpen,
    userId,
    onComplete,
    onClose,
  }: {
    isOpen: boolean;
    userId: string;
    onComplete: (path: 'free' | 'shop') => void;
    onClose: () => void;
  }) => (
    <div data-testid="seller-onboarding-modal" data-open={String(isOpen)} data-user-id={userId}>
      <button type="button" onClick={() => onComplete('free')}>
        complete free
      </button>
      <button type="button" onClick={() => onComplete('shop')}>
        complete shop
      </button>
      <button type="button" onClick={onClose}>
        close modal
      </button>
    </div>
  ),
}));

const memberRow = (isSeller: boolean) =>
  ({ id: 'u1', first_name: 'Ada', last_name: 'Lovelace', is_seller: isSeller }) as any;

function renderController() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SellEntryController />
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
});

describe('SellEntryController', () => {
  it('renders the gate sheet and no onboarding modal for a guest', () => {
    renderController();
    expect(screen.getByTestId('nav-gate-sheet')).toBeInTheDocument();
    expect(screen.queryByTestId('seller-onboarding-modal')).not.toBeInTheDocument();
  });

  it('passes userId to SellerOnboardingModal and routes onComplete', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(false));
    renderController();
    const modal = screen.getByTestId('seller-onboarding-modal');
    expect(modal).toHaveAttribute('data-user-id', 'u1');
    expect(modal).toHaveAttribute('data-open', 'false');

    act(() => useShellStore.getState().openSellerOnboarding());
    expect(screen.getByTestId('seller-onboarding-modal')).toHaveAttribute('data-open', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'complete free' }));
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new');

    act(() => useShellStore.getState().openSellerOnboarding());
    fireEvent.click(screen.getByRole('button', { name: 'complete shop' }));
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    expect(nav.push).toHaveBeenLastCalledWith('/dashboard/shop/create');

    act(() => useShellStore.getState().openSellerOnboarding());
    fireEvent.click(screen.getByRole('button', { name: 'close modal' }));
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
  });

  it('runs the sell decision tree once when pendingSell is set and the seller resolves', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(true));
    useShellStore.getState().setPendingSell(true);
    renderController();
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new'));
    expect(nav.push).toHaveBeenCalledTimes(1);
    expect(useShellStore.getState().pendingSell).toBe(false);
  });

  it('opens the onboarding modal for a pending sell by a non-seller', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue(memberRow(false));
    useShellStore.getState().setPendingSell(true);
    renderController();
    await waitFor(() => expect(useShellStore.getState().sellerOnboardingOpen).toBe(true));
    expect(useShellStore.getState().pendingSell).toBe(false);
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('does nothing while the member row is still loading', async () => {
    authState.user = { id: 'u1' };
    getMember.mockReturnValue(new Promise(() => {}));
    useShellStore.getState().setPendingSell(true);
    renderController();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(nav.push).not.toHaveBeenCalled();
    expect(useShellStore.getState().sellerOnboardingOpen).toBe(false);
    expect(useShellStore.getState().pendingSell).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/sell-entry-controller`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/components/sell-entry-controller/index.tsx`:

```tsx
'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/context';
import SellerOnboardingModal from '@/features/members/components/seller-onboarding-modal';
import NavGateSheet from '@/features/shell/components/nav-gate-sheet';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import useShellStore from '@/features/shell/stores/shell-store';

/**
 * Shell-level owner of the NavGateSheet and the one SellerOnboardingModal shared by the FAB,
 * the lg Sell pill, the hub and SellCta. Also consumes `pendingSell` (set by AuthModals after a
 * `{kind:'sell'}` continuation) once member/permissions have resolved.
 */
export default function SellEntryController() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const sellerOnboardingOpen = useShellStore.use.sellerOnboardingOpen();
  const closeSellerOnboarding = useShellStore.use.closeSellerOnboarding();
  const pendingSell = useShellStore.use.pendingSell();
  const { onSell, busy } = useSellEntry();

  useEffect(() => {
    // `busy` already encodes !mounted, authLoading, memberLoading and shop permissions pending.
    if (!pendingSell || !isAuthenticated || busy) return;
    useShellStore.getState().setPendingSell(false); // Zustand action, not React setState
    onSell(null);
  }, [pendingSell, isAuthenticated, busy, onSell]);

  return (
    <>
      <NavGateSheet />
      {user ? (
        <SellerOnboardingModal
          isOpen={sellerOnboardingOpen}
          onClose={closeSellerOnboarding}
          userId={user.id}
          onComplete={(path) => {
            closeSellerOnboarding();
            router.push(path === 'shop' ? '/dashboard/shop/create' : '/dashboard/listings/new');
          }}
        />
      ) : null}
    </>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/sell-entry-controller`
Expected: PASS (5 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/features/shell/components/sell-entry-controller && pnpm exec eslint src/features/shell/components/sell-entry-controller && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/sell-entry-controller
git commit -m "feat(shell): add SellEntryController (gate sheet + hoisted seller onboarding)"
```

---

### Task 4.10: `SellCta` replaces the `/sell` page link

**Files:**

- Create: `src/features/shell/components/sell-cta/index.tsx` (no scss — the shared `Button` carries the styling)
- Test: `src/features/shell/components/sell-cta/__tests__/index.test.tsx`
- Modify: `src/app/(frontend)/sell/page.tsx:2,29-31` (after step 3 the link reads `href="/?register=true"`)
- Modify: `src/app/(frontend)/sell/sell-page.module.scss:89-111` (delete the now-unused `.ctaButton` rule)

**Interfaces:**

- Consumes: `useSellEntry` (Task 4.7); `useAuthModalStore.getState().openRegister(undefined, { returnFocusTo, continueWith })` (step 2); `useAuth`; `Button` (`@/components/controls/button`, re-exported from `@/components/controls`) — `style="primary"`, `loading` (renders `aria-busy` + `disabled`) and the step-1 Task 1.15 event-passing `onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void`.
- Produces: `export default function SellCta()` (no props — contract §3.15) — `src/features/shell/components/sell-cta/index.tsx`. Renders `<Button style="primary" loading={busy} onClick={handleClick}>Get started</Button>`; `Button` sets `aria-busy="true"` + `disabled` while `busy` and `aria-busy="false"` otherwise (React stringifies the boolean), and its event-passing `onClick` hands `event.currentTarget` (the native `<button>`) to `returnFocusTo` / `onSell`.

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import SellCta from '../index';

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/sell',
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

const getMember = vi.hoisted(() => vi.fn());
const getMyShopRole = vi.hoisted(() => vi.fn());
vi.mock('@/features/members/services/member', () => ({ getMember }));
vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole }));

function renderCta() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SellCta />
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
  vi.stubGlobal(
    'matchMedia',
    vi
      .fn()
      .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SellCta', () => {
  it('guest click → opens the register modal with a sell continuation and the button as return target', () => {
    renderCta();
    const button = screen.getByRole('button', { name: 'Get started' });
    expect(button).toHaveAttribute('aria-busy', 'false');
    expect(button).toBeEnabled();
    fireEvent.click(button);
    const auth = useAuthModalStore.getState();
    expect(auth.modal).toBe('register');
    expect(auth.continueWith).toEqual({ kind: 'sell' });
    expect(auth.returnFocusTo).toBe(button);
    expect(useShellStore.getState().gate).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('seller click → pushes the create-listing wizard', async () => {
    authState.user = { id: 'u1' };
    getMember.mockResolvedValue({ id: 'u1', is_seller: true });
    renderCta();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Get started' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Get started' }));
    expect(nav.push).toHaveBeenCalledWith('/dashboard/listings/new');
    expect(useAuthModalStore.getState().modal).toBeNull();
  });

  it('is aria-busy and disabled while auth is loading', () => {
    authState.isLoading = true;
    renderCta();
    const button = screen.getByRole('button', { name: 'Get started' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(useAuthModalStore.getState().modal).toBeNull();
    expect(nav.push).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/sell-cta`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/components/sell-cta/index.tsx`:

```tsx
'use client';

import React from 'react';
import Button from '@/components/controls/button';
import { useAuth } from '@/features/auth/context';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';

/** Client CTA for the Server Component /sell page: same decision tree as the FAB. */
export default function SellCta() {
  const { isAuthenticated } = useAuth();
  const { onSell, busy } = useSellEntry();

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (busy) return; // Button is already disabled while loading; this guards a programmatic click
    if (!isAuthenticated) {
      // The marketing page has already made the pitch: straight to registration, then continue
      // into the sell flow without a second tap. `event.currentTarget` is the native <button>
      // (Button forwards the click event), so focus returns to it when the modal closes.
      useAuthModalStore.getState().openRegister(undefined, {
        returnFocusTo: event.currentTarget,
        continueWith: { kind: 'sell' },
      });
      return;
    }
    onSell(event.currentTarget);
  };

  return (
    <Button style="primary" loading={busy} onClick={handleClick}>
      Get started
    </Button>
  );
}
```

`src/app/(frontend)/sell/page.tsx` — before (main L2 and L29–31; after step 3 the href is `/?register=true`):

```tsx
import Link from 'next/link';
…
        <Link href="/?register=true" className={styles.ctaButton}>
          Get started
        </Link>
```

after:

```tsx
import SellCta from '@/features/shell/components/sell-cta';
…
        <SellCta />
```

(`Link` import removed; the file stays a Server Component with its `metadata`. `.cta` is already a centred flex column — `display: flex; flex-direction: column; align-items: center` — so the `Button` sits exactly where the link did.)

`src/app/(frontend)/sell/sell-page.module.scss` — delete the whole `.ctaButton { … }` rule (L89–111 on `main`: from `.ctaButton {` through the closing brace after its nested `&:hover` and `&:focus-visible` blocks). Nothing references it once the page renders `<SellCta />`, and the shared `Button` brings its own colours, hover and focus styles. The `// CTA` comment, `.cta`, `.ctaHeading` and `.ctaText` stay untouched.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/sell-cta`
Expected: PASS (3 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/features/shell/components/sell-cta "src/app/(frontend)/sell" && pnpm exec eslint src/features/shell/components/sell-cta "src/app/(frontend)/sell" && pnpm exec stylelint 'src/app/(frontend)/sell/*.scss' && pnpm typecheck && grep -n "register\|ctaButton" "src/app/(frontend)/sell/page.tsx" "src/app/(frontend)/sell/sell-page.module.scss"`
Expected: clean; the grep prints nothing

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/sell-cta "src/app/(frontend)/sell/page.tsx" "src/app/(frontend)/sell/sell-page.module.scss"
git commit -m "feat(sell): replace the /sell register link with SellCta"
```

---

### Task 4.11: `AppShell`

**Files:**

- Create: `src/features/shell/components/app-shell/index.tsx`
- Create: `src/features/shell/components/app-shell/app-shell.module.scss`
- Test: `src/features/shell/components/app-shell/__tests__/index.test.tsx`

**Interfaces:**

- Consumes: `Navbar` (`@/components/navigation/navbar`, until step 7), `OnboardingBanner` (`@/components/navigation/onboarding-banner`), `BottomTabBar` (4.4), `SellFab` (4.3), `SearchOverlay { isOpen; onClose }` (`@/features/listings/components/search-overlay`), `SessionEffects`, `AuthQueryListener`, `AuthModals` (step 2), `SellEntryController` (4.9), `useShellStore` default + `selectAnyShellOverlayOpen` + `.use.searchOverlayOpen()/.use.closeSearch()/getState().setKeyboardOpen()` (step 2), `useShellConfig` + `useKeyboardOpen` (4.1), `useTabItems` (4.6), `useSellEntry` (4.7), `BODY_CLASS_BOTTOM_BAR/TOP_BAR/TOP_BAR_DESKTOP` (`@/features/shell/constants`, step 2), `MAIN_CONTENT_ID`, `SHELL_BOTTOM_PROBE_ID` (`@/features/shared/constants/dom-ids`, step 1), the step-1 `--shell-bottom-inset` token.
- Produces: `export interface AppShellProps { children: React.ReactNode }`, `export default function AppShell(props)` — `src/features/shell/components/app-shell/index.tsx`; the single `<main id="main-content" tabIndex={-1}>`; body classes `hasBottomBar` / `hasTopBar` / `hasTopBarDesktop`; the `#shell-bottom-probe`; module class `.skipLink` (owned here — there is no global `.skipLink`).

- [ ] **Step 1: Write the failing test**

```tsx
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import useAuthModalStore from '@/features/shell/stores/auth-modal-store';
import {
  BODY_CLASS_BOTTOM_BAR,
  BODY_CLASS_TOP_BAR,
  BODY_CLASS_TOP_BAR_DESKTOP,
  KEYBOARD_CLOSE_DEBOUNCE_MS,
} from '@/features/shell/constants';
import { MAIN_CONTENT_ID, SHELL_BOTTOM_PROBE_ID } from '@/features/shared/constants/dom-ids';
import AppShell from '../index';

const nav = vi.hoisted(() => ({ pathname: '/', push: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const authState = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));
vi.mock('@/features/auth/context', () => ({
  useAuth: () => ({
    user: authState.user,
    isAuthenticated: !!authState.user,
    isLoading: authState.isLoading,
  }),
}));

// Composition-only suite: every child has its own tests.
vi.mock('@/components/navigation/navbar', () => ({
  default: () => <div data-testid="navbar" />,
}));
vi.mock('@/components/navigation/onboarding-banner', () => ({ default: () => null }));
vi.mock('@/features/shell/components/session-effects', () => ({ default: () => null }));
vi.mock('@/features/shell/components/auth-query-listener', () => ({ default: () => null }));
vi.mock('@/features/shell/components/auth-modals', () => ({ default: () => null }));
vi.mock('@/features/shell/components/sell-entry-controller', () => ({ default: () => null }));
vi.mock('@/features/listings/components/search-overlay', () => ({
  default: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <div data-testid="search-overlay" /> : null,
}));

vi.mock('@/features/messaging/services/messaging', () => ({ getUnreadCount: vi.fn() }));
vi.mock('@/features/notifications/services/notifications', () => ({ getUnreadCount: vi.fn() }));
vi.mock('@/features/shops/services/shop', () => ({ getMyShopRole: vi.fn(), getShop: vi.fn() }));
vi.mock('@/features/members/services/member', () => ({ getMember: vi.fn() }));

function renderShell(children: ReactNode = <p>Page body</p>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AppShell>{children}</AppShell>
    </QueryClientProvider>,
  );
}

const bar = () => screen.getByRole('navigation', { name: 'Primary', hidden: true });
const bodyHas = (cls: string) => document.body.classList.contains(cls);

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  nav.pathname = '/';
  authState.user = null;
  authState.isLoading = false;
  document.body.className = '';
  useContextStore.getState().reset();
  useShellStore.getState().reset();
  useAuthModalStore.getState().reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AppShell', () => {
  it('renders exactly one main#main-content with tabIndex -1 wrapping the page', () => {
    renderShell(<p>Page body</p>);
    const mains = document.querySelectorAll('main');
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute('id', MAIN_CONTENT_ID);
    expect(mains[0]).toHaveAttribute('tabindex', '-1');
    expect(mains[0]).toHaveTextContent('Page body');
  });

  it('orders skip link → header → main → bottom bar and renders the probe', () => {
    renderShell();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveAttribute('href', `#${MAIN_CONTENT_ID}`);
    const header = screen.getByTestId('navbar');
    const main = document.getElementById(MAIN_CONTENT_ID)!;
    const follows = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(skip, header)).toBe(true);
    expect(follows(header, main)).toBe(true);
    expect(follows(main, bar())).toBe(true);
    const probe = document.getElementById(SHELL_BOTTOM_PROBE_ID);
    expect(probe).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button', { name: 'Sell your gear' })).toBeInTheDocument();
  });

  it('toggles all three body classes and shows the bar on "/"', () => {
    renderShell();
    expect(bodyHas(BODY_CLASS_BOTTOM_BAR)).toBe(true);
    expect(bodyHas(BODY_CLASS_TOP_BAR)).toBe(true);
    expect(bodyHas(BODY_CLASS_TOP_BAR_DESKTOP)).toBe(true);
    expect(bar()).not.toHaveAttribute('hidden');
  });

  it('hides the bar and drops hasBottomBar/hasTopBar on a message thread', () => {
    nav.pathname = '/dashboard/messages/abc';
    renderShell();
    expect(bodyHas(BODY_CLASS_BOTTOM_BAR)).toBe(false);
    expect(bodyHas(BODY_CLASS_TOP_BAR)).toBe(false);
    expect(bodyHas(BODY_CLASS_TOP_BAR_DESKTOP)).toBe(true);
    expect(bar()).toHaveAttribute('hidden');
  });

  it('drops every body class on the create-listing wizard', () => {
    nav.pathname = '/dashboard/listings/new';
    renderShell();
    expect(bodyHas(BODY_CLASS_BOTTOM_BAR)).toBe(false);
    expect(bodyHas(BODY_CLASS_TOP_BAR)).toBe(false);
    expect(bodyHas(BODY_CLASS_TOP_BAR_DESKTOP)).toBe(false);
    expect(bar()).toHaveAttribute('hidden');
  });

  it('hides the bar while the keyboard is open but keeps hasBottomBar', () => {
    vi.useFakeTimers();
    renderShell(<input type="text" aria-label="Note" />);
    const field = screen.getByLabelText('Note');
    act(() => {
      fireEvent.focusIn(field);
    });
    expect(bar()).toHaveAttribute('hidden');
    expect(bodyHas(BODY_CLASS_BOTTOM_BAR)).toBe(true);
    expect(useShellStore.getState().keyboardOpen).toBe(true);
    act(() => {
      fireEvent.focusOut(field);
      vi.advanceTimersByTime(KEYBOARD_CLOSE_DEBOUNCE_MS);
    });
    expect(bar()).not.toHaveAttribute('hidden');
    expect(useShellStore.getState().keyboardOpen).toBe(false);
  });

  it('makes the bar inert while a shell overlay is open and renders the overlay once', async () => {
    renderShell();
    expect(bar()).not.toHaveAttribute('inert');
    act(() => useShellStore.getState().openSearch());
    await waitFor(() => expect(bar()).toHaveAttribute('inert'));
    expect(screen.getAllByTestId('search-overlay')).toHaveLength(1);
    act(() => useShellStore.getState().closeSearch());
    await waitFor(() => expect(bar()).not.toHaveAttribute('inert'));
    act(() => useShellStore.getState().openGate('inbox-guest'));
    await waitFor(() => expect(bar()).toHaveAttribute('inert'));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm vitest run src/features/shell/components/app-shell`
Expected: FAIL with `Failed to resolve import "../index"`

- [ ] **Step 3: Write minimal implementation**

`src/features/shell/components/app-shell/index.tsx`:

```tsx
'use client';

import React, { Suspense, useEffect } from 'react';
import Navbar from '@/components/navigation/navbar';
import OnboardingBanner from '@/components/navigation/onboarding-banner';
import BottomTabBar from '@/components/navigation/bottom-tab-bar';
import SellFab from '@/components/navigation/sell-fab';
import SearchOverlay from '@/features/listings/components/search-overlay';
import { MAIN_CONTENT_ID, SHELL_BOTTOM_PROBE_ID } from '@/features/shared/constants/dom-ids';
import AuthModals from '@/features/shell/components/auth-modals';
import AuthQueryListener from '@/features/shell/components/auth-query-listener';
import SellEntryController from '@/features/shell/components/sell-entry-controller';
import SessionEffects from '@/features/shell/components/session-effects';
import {
  BODY_CLASS_BOTTOM_BAR,
  BODY_CLASS_TOP_BAR,
  BODY_CLASS_TOP_BAR_DESKTOP,
} from '@/features/shell/constants';
import { useKeyboardOpen } from '@/features/shell/hooks/use-keyboard-open';
import { useSellEntry } from '@/features/shell/hooks/use-sell-entry';
import { useShellConfig } from '@/features/shell/hooks/use-shell-config';
import { useTabItems } from '@/features/shell/hooks/use-tab-items';
import useShellStore, { selectAnyShellOverlayOpen } from '@/features/shell/stores/shell-store';
import styles from './app-shell.module.scss';

export interface AppShellProps {
  children: React.ReactNode;
}

/**
 * Composition only. Owns the skip link, the header slot (the legacy Navbar until step 7 swaps
 * in TopBar), the ONE `main#main-content`, the BottomTabBar, the inset probe and every
 * shell-level dialog. Body classes are toggled from the route registry so the step-1
 * `--shell-bottom-inset` / `--shell-top-inset` tokens resolve per route.
 */
export default function AppShell({ children }: AppShellProps) {
  const config = useShellConfig();
  const items = useTabItems();
  const { onSell, busy } = useSellEntry();
  const keyboardOpen = useKeyboardOpen();
  const anyOverlayOpen = useShellStore(selectAnyShellOverlayOpen);
  const searchOverlayOpen = useShellStore.use.searchOverlayOpen();
  const closeSearch = useShellStore.use.closeSearch();

  useEffect(() => {
    // DOM mutation, not setState (react-hooks v7). Absent in server HTML by design.
    const { classList } = document.body;
    classList.toggle(BODY_CLASS_BOTTOM_BAR, config.bottomBar);
    classList.toggle(BODY_CLASS_TOP_BAR, config.topBar !== 'none');
    classList.toggle(BODY_CLASS_TOP_BAR_DESKTOP, config.topBarDesktop !== 'none');
  }, [config.bottomBar, config.topBar, config.topBarDesktop]);

  useEffect(() => {
    useShellStore.getState().setKeyboardOpen(keyboardOpen); // mirror for non-React readers
  }, [keyboardOpen]);

  return (
    <>
      <a href={`#${MAIN_CONTENT_ID}`} className={styles.skipLink}>
        Skip to content
      </a>
      <Navbar />
      <OnboardingBanner />
      <SessionEffects />
      <Suspense fallback={null}>
        <AuthQueryListener />
      </Suspense>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className={styles.content}>
        {children}
      </main>
      <BottomTabBar
        items={items}
        sell={<SellFab onClick={(event) => onSell(event.currentTarget)} busy={busy} />}
        hidden={keyboardOpen || !config.bottomBar}
        inert={anyOverlayOpen}
      />
      <div id={SHELL_BOTTOM_PROBE_ID} aria-hidden="true" className={styles.probe} />
      <AuthModals />
      <SellEntryController />
      <SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch} />
    </>
  );
}
```

`src/features/shell/components/app-shell/app-shell.module.scss`:

```scss
@use '@/styles/mixins/breakpoints' as *;

// sr-only until keyboard focus, then a fixed pill in the top-left (spec §8 "Skip link").
.skipLink {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border-width: 0;

  &:focus-visible {
    position: fixed;
    top: var(--spacing-200);
    left: var(--spacing-200);
    z-index: var(--z-1200);
    width: auto;
    height: auto;
    margin: 0;
    padding: var(--spacing-200) var(--spacing-400);
    clip-path: none;
    background: var(--surface-overlay);
    color: var(--color-neutral-900);
    border-radius: var(--radius-300);
    font-family: var(--font-family-sans);
    font-size: var(--font-size-600);
    font-weight: var(--font-weight-600);
    text-decoration: none;
  }
}

// The only in-flow consumer of the bottom inset (0 at lg and on opt-out routes).
.content {
  display: block;
  padding-bottom: var(--shell-bottom-inset);

  // Programmatic skip-link target, not an interactive control.
  &:focus-visible {
    outline: none;
  }
}

// Out-of-flow probe: JS reads offsetHeight to get the resolved inset without parsing calc().
// Intentionally `bottom: 0` with no --shell-bottom-safe padding — it measures the inset,
// it does not sit above the home indicator (documented exemption to spec §11.3).
.probe {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 1px;
  height: var(--shell-bottom-inset);
  visibility: hidden;
  pointer-events: none;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm vitest run src/features/shell/components/app-shell`
Expected: PASS (7 tests)

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write src/features/shell/components/app-shell && pnpm exec eslint src/features/shell/components/app-shell && pnpm exec stylelint 'src/features/shell/components/app-shell/**/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add src/features/shell/components/app-shell
git commit -m "feat(shell): add AppShell composition (single main, bottom bar, body classes)"
```

---

### Task 4.12: Mount `AppShell` in the root layout; strip the Navbar's dead Sell button and its overlay

**Files:**

- Modify: `src/app/(frontend)/layout.tsx:1-45` (entire file; step 1 added `metadata`/`viewport`, step 2 mounted `SessionEffects`/`AuthQueryListener`/`AuthModals` — all of that moves into `AppShell`)
- Modify: `src/components/navigation/navbar/index.tsx:35,351-353,564` (main numbers; after step 2 L564 reads `<SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch} />`)
- Modify: `src/components/navigation/navbar/navbar.module.scss:17-27` (`.button`)
- Verification only (no test file): `grep` + `pnpm build`

**Interfaces:**

- Consumes: `AppShell` (4.11); `MODAL_ROOT_ID` (`@/features/shared/constants/dom-ids`, step 1); `Providers` (`@/libs/providers`); the step-1 `export { metadata } from './metadata'` + `export const viewport` (kept verbatim).
- Produces: the app-wide layout tree `Providers → AppShell → children`; `Navbar` no longer renders "Sell Your Gear" or a `SearchOverlay` (AppShell renders the overlay once, still driven by `useShellStore.searchOverlayOpen`; the navbar's mobile search button keeps calling `openSearch`).

- [ ] **Step 1: Write the verification command (this task has no unit test — layouts are Server Components)**

```bash
grep -n "AppShell\|Navbar\|OnboardingBanner\|SessionEffects\|AuthQueryListener\|AuthModals\|Suspense\|Loading" "src/app/(frontend)/layout.tsx"
grep -n "SearchOverlay\|Sell Your Gear\|styles.button\b" src/components/navigation/navbar/index.tsx
```

- [ ] **Step 2: Run it to see the current (failing) state**

Run: the two greps above
Expected: layout prints `Navbar`, `OnboardingBanner`, `SessionEffects`, `AuthQueryListener`, `AuthModals`, `Suspense` lines and no `AppShell`; navbar prints the `SearchOverlay` import + JSX, the `Sell Your Gear` button and `styles.button`

- [ ] **Step 3: Make the edits**

`src/app/(frontend)/layout.tsx` — complete new file (keep the `metadata`/`viewport` exports exactly as step 1 wrote them; shown here for completeness):

```tsx
import React from 'react';
import type { Viewport } from 'next';
import { DM_Sans, DM_Serif_Display } from 'next/font/google';
import '@/styles/globals.scss';
import Providers from '@/libs/providers';
import AppShell from '@/features/shell/components/app-shell';
import { MODAL_ROOT_ID } from '@/features/shared/constants/dom-ids';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

export { metadata } from './metadata';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#1e4a40',
};

const dmSans = DM_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-dm-sans',
  weight: ['300', '400', '500', '600', '700'],
});

const dmSerif = DM_Serif_Display({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-dm-serif',
  weight: '400',
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${dmSans.variable} ${dmSans.className} ${dmSerif.variable}`}>
        <Providers>
          <AppShell>{children}</AppShell>
          <div id={MODAL_ROOT_ID} />
        </Providers>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
```

`src/components/navigation/navbar/index.tsx`:

1. Delete the import (main L35):
   ```tsx
   import SearchOverlay from '@/features/listings/components/search-overlay';
   ```
2. Delete the dead button (main L351–353):
   ```tsx
   <button className={styles.button} type="button" aria-disabled="true">
     Sell Your Gear
   </button>
   ```
3. Delete the overlay render (main L564; after step 2 it reads `<SearchOverlay isOpen={searchOverlayOpen} onClose={closeSearch} />`). If `searchOverlayOpen` / `closeSearch` are now unused in the file (only `openSearch` is still used by the mobile search button), delete those two selector lines too so `no-unused-vars` stays clean.

`src/components/navigation/navbar/navbar.module.scss` — delete the now-unused rule (main L17–27):

```scss
.button {
  background-color: var(--color-accent-500);
  color: var(--color-neutral-900);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--spacing-300) var(--spacing-600);
  border-radius: var(--spacing-200);
  border: none;
  font-weight: 600;
}
```

- [ ] **Step 4: Re-run the verification**

Run:

```bash
grep -n "AppShell" "src/app/(frontend)/layout.tsx"
grep -n "Navbar\|OnboardingBanner\|SessionEffects\|AuthQueryListener\|AuthModals\|Suspense\|Loading" "src/app/(frontend)/layout.tsx"
grep -n "SearchOverlay\|Sell Your Gear\|styles.button\b\|searchOverlayOpen\|closeSearch" src/components/navigation/navbar/index.tsx
grep -rn "SearchOverlay" src --include='*.tsx' -l
pnpm test:run && pnpm build
```

Expected: first grep prints the import + `<AppShell>{children}</AppShell>`; second and third print nothing; the `-l` grep lists only `src/features/shell/components/app-shell/index.tsx`, the overlay's own folder and its step-3 test; tests and build pass

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write "src/app/(frontend)/layout.tsx" src/components/navigation/navbar && pnpm exec eslint "src/app/(frontend)/layout.tsx" src/components/navigation/navbar && pnpm exec stylelint 'src/components/navigation/navbar/*.scss' && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/layout.tsx" src/components/navigation/navbar/index.tsx src/components/navigation/navbar/navbar.module.scss
git commit -m "feat(shell): mount AppShell in the root layout; drop the navbar's dead Sell button"
```

---

### Task 4.13: Demote the seven page/layout `<main>` elements

**Files:**

- Modify: `src/app/(frontend)/page.tsx:19,31`
- Modify: `src/app/(frontend)/search/search-results.tsx:65,155`
- Modify: `src/app/(frontend)/dashboard/layout.tsx:14,16`
- Modify: `src/app/(frontend)/dashboard/account/page.tsx:160,178`
- Modify: `src/app/(frontend)/onboarding/page.tsx:11,13`
- Modify: `src/features/listings/components/create-wizard/index.tsx:488,495`
- Modify: `src/features/listings/components/edit-wizard/index.tsx:195,202`
- Verification only: `grep` (the shell's `main` is covered by the AppShell test; existing tests query controls by role/name, never `main` — confirmed by grep)

**Interfaces:**

- Consumes: the shell-owned `<main id="main-content">` (4.11).
- Produces: exactly one `main` landmark per document (axe `landmark-one-main` / `landmark-no-duplicate-main`); every class name preserved.

- [ ] **Step 1: Write the verification command**

```bash
grep -rn '<main\|</main>' src --include='*.tsx'
grep -rn "getByRole('main')\|getByRole(\"main\")\|querySelector('main')" src
grep -rnE '^\s*main\s*(\{|,)' src --include='*.scss'
```

- [ ] **Step 2: Run it to see the current (failing) state**

Run: the greps above
Expected: the first prints 16 lines — 7 pairs in the files listed plus the 2 in `app-shell/index.tsx`; the second and third print nothing (nothing selects the landmark by tag)

- [ ] **Step 3: Make the edits (tag only — every className stays)**

`src/app/(frontend)/page.tsx` (L19 / L31): `<main>` → `<div>`, `</main>` → `</div>`

`src/app/(frontend)/search/search-results.tsx` (L65 / L155): `<main className={styles.container}>` → `<div className={styles.container}>`, closing `</main>` → `</div>`

`src/app/(frontend)/dashboard/layout.tsx` (L14–16):

```tsx
<div className={styles.mainContent}>
  <ShopRouteGuard>{children}</ShopRouteGuard>
</div>
```

`src/app/(frontend)/dashboard/account/page.tsx` (L160 / L178): `<main className={styles.main}>` → `<div className={styles.main}>`, closing `</main>` → `</div>`

`src/app/(frontend)/onboarding/page.tsx` (L11–13):

```tsx
<div className={styles.page}>
  <OnboardingWizard />
</div>
```

`src/features/listings/components/create-wizard/index.tsx` (L488 / L495): `<main className={styles.stepContainer}>` → `<div className={styles.stepContainer}>`, closing `</main>` → `</div>`

`src/features/listings/components/edit-wizard/index.tsx` (L195 / L202): same substitution as the create wizard

- [ ] **Step 4: Re-run the verification**

Run:

```bash
grep -rn '<main\|</main>' src --include='*.tsx'
pnpm test:run
```

Expected: exactly two lines, both in `src/features/shell/components/app-shell/index.tsx`; all tests pass

- [ ] **Step 5: Format, lint + typecheck the touched files**

Run: `pnpm exec prettier --write "src/app/(frontend)/page.tsx" "src/app/(frontend)/search/search-results.tsx" "src/app/(frontend)/dashboard/layout.tsx" "src/app/(frontend)/dashboard/account/page.tsx" "src/app/(frontend)/onboarding/page.tsx" src/features/listings/components/create-wizard/index.tsx src/features/listings/components/edit-wizard/index.tsx && pnpm exec eslint "src/app/(frontend)" src/features/listings/components/create-wizard src/features/listings/components/edit-wizard && pnpm typecheck`
Expected: clean

- [ ] **Step 6: Commit**

```bash
git add "src/app/(frontend)/page.tsx" "src/app/(frontend)/search/search-results.tsx" "src/app/(frontend)/dashboard/layout.tsx" "src/app/(frontend)/dashboard/account/page.tsx" "src/app/(frontend)/onboarding/page.tsx" src/features/listings/components/create-wizard/index.tsx src/features/listings/components/edit-wizard/index.tsx
git commit -m "refactor(a11y): demote page-level <main> elements — the shell owns the landmark"
```

---

## Step 4 verification (run before opening the PR)

## End-of-step verification (spec §9 row 4 + §10)

### CI gates (all must be green before the PR)

```bash
pnpm lint && pnpm lint:styles && pnpm typecheck && pnpm format:check && pnpm test:run && pnpm build
```

### Static invariants

```bash
# Exactly one <main> in src — the shell's
grep -rn '<main' src --include='*.tsx'
# expected: 1 hit → src/features/shell/components/app-shell/index.tsx

# Dead Sell button and the navbar-owned overlay are gone; the overlay is rendered once by AppShell
grep -rn 'Sell Your Gear' src; grep -n 'SearchOverlay' src/components/navigation/navbar/index.tsx
# expected: no output
grep -rln '<SearchOverlay' src --include='*.tsx'
# expected: only src/features/shell/components/app-shell/index.tsx

# Nothing selects the demoted landmark by tag (spec risk 18)
grep -rn "getByRole('main')\|querySelector('main')" src; grep -rnE '^\s*main\s*(\{|,)' src --include='*.scss'
# expected: no output

# §11.3 bottom-anchored grep (tightened: the anchored '^\s*bottom: 0' no longer matches
# 'margin-bottom: 0', so account.module.scss is not a false positive any more). Every hit must pad
# with --shell-bottom-safe / env(); the ONLY permitted un-padded hit is app-shell.module.scss
# (.probe measures the inset — documented in the file)
grep -rlE 'position: (sticky|fixed)' src --include='*.scss' | xargs grep -lnE '^\s*bottom: 0'

# /sell no longer links to /register or /?register=true
grep -n 'register' "src/app/(frontend)/sell/page.tsx"
# expected: no output

# New suites exist and pass on their own
pnpm vitest run src/features/shell src/components/navigation
```

### Playwright smoke — `/ui-test` (dev server running; viewports as stated)

375×812 unless noted:

1. `/` as a guest: `nav[aria-label="Primary"]` visible; 4 tab controls (Home/Browse links + Inbox/Saved `button[aria-haspopup="dialog"]`) + `button[aria-label="Sell your gear"]`; Home link has `aria-current="page"`; `document.querySelectorAll('main').length === 1`; `document.body.classList.contains('hasBottomBar') && contains('hasTopBar') && contains('hasTopBarDesktop')`; axe rules `landmark-one-main`, `landmark-no-duplicate-main`, `landmark-unique`, `aria-hidden-focus` pass; no console errors.
2. Guest taps Inbox → dialog "Sign in to see your messages", URL unchanged → "Sign in" → login dialog (focus returns to the Inbox tab on Escape) → sign in → lands on `/dashboard/messages` with no second tap.
3. Guest taps the FAB → "Sign in to sell your gear" (with "How selling works" → `/sell`) → "Sign in" as a brand-new member (is_seller=false) → `SellerOnboardingModal` heading "Start selling on Nessi" opens without a second tap.
4. Sell decision tree: signed-in seller FAB → `/dashboard/listings/new`; non-seller FAB → seller onboarding modal ('free' → wizard, 'shop' → `/dashboard/shop/create`); shop member without `listings` permission → "Your role can't create listings for {shop}" → "Switch to my profile" → toast "Now acting as …" then the wizard opens (pendingSell).
5. `/sell` "Get started": guest → register dialog (then continues into the sell flow); signed-in seller → `/dashboard/listings/new`; the button shows `aria-busy="true"` (and is disabled) only before auth resolves, then `aria-busy="false"`.
6. `/listing/[id]`: pill visible; the page's `.stickyBar` sits above the pill (its bottom edge ≥ pill top + 12px) and its buttons are ≥ 34px above the viewport bottom. `/cart`: same for the checkout bar.
7. `/dashboard/listings/new`, `/dashboard/listings/[id]/edit`, `/dashboard/messages/[id]`: `nav[aria-label="Primary"]` has the `hidden` attribute, `body.hasBottomBar` is absent; thread compose bar visible at the viewport bottom.
8. Keyboard: focus the search overlay input (or any text input) → the pill gets `hidden` while `body.hasBottomBar` stays; blur → pill returns after ~150ms.
9. `/dashboard/messages`: `document.documentElement.scrollHeight === window.innerHeight` (thread-list shell ends above the pill).
10. Overlay inertness: open the search overlay → `nav[aria-label="Primary"]` has `inert`; close → attribute removed.
11. 1280×800: `getComputedStyle(document.querySelector('nav[aria-label="Primary"]')).display === 'none'` (no pill on desktop; the old navbar still provides navigation until step 7).
12. 320×568: `document.documentElement.scrollWidth <= 320`; every tab control and the FAB measure ≥ 44×44 (FAB 48×48).
13. Skip link: Tab once from page load → "Skip to content" becomes visible top-left; Enter moves focus to `main#main-content`.
14. Contrast (manual, spec risk 1): screenshot the pill over the darkest listing photo on `/listing/[id]` and sample: `--color-surface-900` labels ≥ 4.5:1 and the `--color-accent-700` Inbox dot ≥ 3:1 against the sampled glass; if either fails, switch `.bar` background to the opaque `--surface-raised` fallback and re-measure.
15. Run `/a11y-audit` after the step (one `main`, one exposed Primary nav per viewport, icon controls named, `aria-current`, focus order TopBar → content → BottomTabBar, no focusable content inside the closed gate sheet).

/// <reference types="@testing-library/jest-dom" />
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useContextStore from '@/features/context/stores/context-store';
import useShellStore from '@/features/shell/stores/shell-store';
import { ACCOUNT_MENU_ID, ACCOUNT_TRIGGER_ID } from '@/features/shell/constants';
import { getDashboardTitle } from '@/features/shell/config/routes';
import AccountMenu, { canAccessShopFeature } from '../index';

const testDir = path.dirname(fileURLToPath(import.meta.url));
const scss = readFileSync(path.join(testDir, '../account-menu.module.scss'), 'utf8');
const colorsScss = readFileSync(
  path.join(testDir, '../../../../../styles/variables/colors.scss'),
  'utf8',
);
const spacingScss = readFileSync(
  path.join(testDir, '../../../../../styles/variables/spacing.scss'),
  'utf8',
);

/** Resolves a token to its literal value, following one level of `var(--x)`
 * indirection (e.g. --surface-raised: var(--color-surface-200)) so callers get
 * a real hex colour or px length, not another custom-property name. */
function resolveToken(source: string, name: string): string {
  const match = source.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`--${name} not found`);
  const value = match[1].trim();
  const indirection = value.match(/^var\(--([\w-]+)\)$/);
  return indirection ? resolveToken(source, indirection[1]) : value;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16)) as [number, number, number];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two hex colours (e.g. '#f5eddf'). */
function contrastRatio(hexA: string, hexB: string): number {
  const lA = relativeLuminance(hexToRgb(hexA));
  const lB = relativeLuminance(hexToRgb(hexB));
  const [lighter, darker] = lA > lB ? [lA, lB] : [lB, lA];
  return (lighter + 0.05) / (darker + 0.05);
}

/** Brace-balanced extraction of the body following the first `literal {` in
 * `source` — unlike a naive `{([^}]*)}` regex, this doesn't stop at the first
 * nested rule's own closing brace (e.g. `.item { &:hover {...} &[...] {...} }`). */
function bodyAfter(source: string, literal: string): string {
  const idx = source.indexOf(literal);
  if (idx === -1) throw new Error(`Not found: ${literal}`);
  const braceStart = source.indexOf('{', idx);
  let depth = 0;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(braceStart + 1, i);
    }
  }
  throw new Error(`Unbalanced braces after: ${literal}`);
}

const itemBody = bodyAfter(scss, '.item {');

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
  nav.pathname = '/';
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
      '/help',
    ]);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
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
    // Orders: none — Sales and Payouts are closed to this role, so the menu hides both.
    expect(screen.queryByRole('link', { name: 'Sales' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Payouts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create a shop' })).not.toBeInTheDocument();
    // The role's permissions gate messaging: 'none', so Inbox must not appear —
    // matches SideNav's `requiredFeature: 'messaging'` gate on the same destination.
    expect(screen.queryByRole('link', { name: 'Inbox' })).not.toBeInTheDocument();
    // One meta line, its two facts joined by a middot that never starts a wrapped line.
    expect((await screen.findByText('Acting as Reel Deals')).closest('p')?.textContent).toBe(
      'Acting as Reel Deals ·Logged in as Alex Holloway',
    );
    expect(screen.getByRole('listbox', { name: 'Act as' })).toBeInTheDocument();
    expect(messagingUnread).not.toHaveBeenCalled();
  });

  it('shows Inbox in shop context once the messaging permission grants view access', async () => {
    shopService.getShopsByMember.mockResolvedValue([SHOP]);
    shopService.getMyShopRole.mockResolvedValue({
      shop_roles: {
        slug: 'manager',
        permissions: {
          listings: 'none',
          pricing: 'none',
          orders: 'none',
          messaging: 'view',
          shop_settings: 'none',
          members: 'none',
        },
      },
    });
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });
    useShellStore.getState().openAccountMenu();
    renderMenu();

    expect(await screen.findByRole('link', { name: 'Inbox' })).toHaveAttribute(
      'href',
      '/dashboard/messages',
    );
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

  it('does not close on a focusout with no relatedTarget (Chrome fires this for clicks inside the panel)', () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    const dialog = screen.getByRole('dialog', { name: 'Account' });

    fireEvent.focusOut(dialog, { relatedTarget: null });
    expect(useShellStore.getState().accountMenuOpen).toBe(true);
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

  it('Sign out flags signingOut, resets the context and calls the auth service', async () => {
    useContextStore.setState({
      activeContext: { type: 'shop', shopId: 'shop-1', shopName: 'Reel Deals' },
    });
    useShellStore.getState().openAccountMenu();
    renderMenu();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(useShellStore.getState().signingOut).toBe(true);
    expect(useContextStore.getState().activeContext).toEqual({ type: 'member' });
    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
  });

  it('marks Sign out busy while signing out and ignores a second click', async () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    const button = screen.getByRole('button', { name: 'Sign out' });

    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();

    // A disabled native button does not dispatch click to its handler — this is the
    // double-click protection, not a second guard in the handler itself.
    fireEvent.click(button);
    await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
  });

  it('closes itself when the session ends', () => {
    useShellStore.getState().openAccountMenu();
    const { rerenderMenu } = renderMenu();
    authState.user = null;
    rerenderMenu();
    expect(useShellStore.getState().accountMenuOpen).toBe(false);
  });

  it('marks the active destination with aria-current="page" using longest-prefix matching', async () => {
    nav.pathname = '/dashboard/orders';
    useShellStore.getState().openAccountMenu();
    renderMenu();

    await screen.findByRole('link', { name: 'Create a shop' });
    expect(screen.getByRole('link', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
    // '/dashboard' must not light up just because the pathname starts with it.
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('does not mark Dashboard current when the pathname is exactly /dashboard', async () => {
    nav.pathname = '/dashboard';
    useShellStore.getState().openAccountMenu();
    renderMenu();

    await screen.findByRole('link', { name: 'Create a shop' });
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  });

  it('moves focus between links with ArrowDown/ArrowUp/Home/End, wrapping at the ends', async () => {
    useShellStore.getState().openAccountMenu();
    renderMenu();
    await screen.findByRole('link', { name: 'Create a shop' });
    const links = screen.getAllByRole('link');
    const last = links[links.length - 1];

    links[0].focus();
    expect(fireEvent.keyDown(links[0], { key: 'ArrowDown' })).toBe(false);
    expect(document.activeElement).toBe(links[1]);

    fireEvent.keyDown(links[1], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(links[0]);

    fireEvent.keyDown(links[0], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(last, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(links[0]);

    fireEvent.keyDown(links[0], { key: 'End' });
    expect(document.activeElement).toBe(last);

    fireEvent.keyDown(last, { key: 'Home' });
    expect(document.activeElement).toBe(links[0]);
  });

  it('leaves arrow keys alone when focus is outside the link list (e.g. the ContextSwitcher listbox)', async () => {
    shopService.getShopsByMember.mockResolvedValue([SHOP]);
    useShellStore.getState().openAccountMenu();
    renderMenu();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(2));
    const [memberOption, shopOption] = screen.getAllByRole('option');

    memberOption.focus();
    fireEvent.keyDown(memberOption, { key: 'ArrowDown' });
    // ContextSwitcher's own handler moves focus to the next option — the menu-list
    // handler must not also act on a keydown it doesn't own (it checks defaultPrevented).
    expect(document.activeElement).toBe(shopOption);
  });

  it('labels every dashboard link against routes.ts DASHBOARD_TITLES itself, not a hardcoded copy — catches a menu label drifting from the page title/bottom tab it points at', async () => {
    getMember.mockResolvedValue({ ...MEMBER, is_seller: true });
    useShellStore.getState().openAccountMenu();
    renderMenu();
    await screen.findByRole('link', { name: 'Payouts' });

    for (const link of screen.getAllByRole('link')) {
      const href = link.getAttribute('href')!;
      // '/dashboard' is the intentional "hub" exception (see the code comment):
      // its own link label is 'Dashboard', not DASHBOARD_TITLES['/dashboard']
      // ('Account').
      if (href === '/dashboard' || href === '/help') continue; // '/help' is not a dashboard page
      const label = link.querySelector('span')?.textContent;
      expect(label, `${href} link label`).toBe(getDashboardTitle(href));
    }

    // Concretely, the two labels the previous round swapped in error:
    expect(screen.getByRole('link', { name: 'Saved' })).toHaveAttribute(
      'href',
      '/dashboard/watchlist',
    );
    expect(screen.queryByRole('link', { name: 'Watchlist' })).not.toBeInTheDocument();
  });

  it('hovering an inactive row never reads as more selected than the actual current page (equal --surface-raised wash), and the active row carries its own accent independent of hover', () => {
    // Both rules must resolve to the SAME background so a hover on the active row
    // is a no-op collision, never a downgrade or an upgrade past the other.
    const hoverBg = resolveToken(
      colorsScss,
      bodyAfter(itemBody, '&:hover {').match(/background:\s*var\(--([\w-]+)\)/)![1],
    );
    const activeBg = resolveToken(
      colorsScss,
      bodyAfter(itemBody, "&[aria-current='page'] {").match(/background:\s*var\(--([\w-]+)\)/)![1],
    );
    expect(hoverBg).toBe(activeBg);

    const panelBg = resolveToken(colorsScss, 'surface-overlay');
    expect(contrastRatio(hoverBg, panelBg)).toBeLessThan(1.5); // the weak wash both rely on

    // The active row's actual "you are here" signal is its accent bar, which must
    // live entirely in a property :hover never touches, so no declaration order
    // can make hovering an inactive row erase or outshine it.
    expect(bodyAfter(itemBody, '&:hover {')).not.toMatch(/box-shadow/);
    const activeBoxShadow = bodyAfter(itemBody, "&[aria-current='page'] {").match(
      /box-shadow:\s*inset\s+var\(--(spacing-\d+)\)\s+0\s+0\s+var\(--(color-[\w-]+)\)/,
    );
    expect(activeBoxShadow, 'active row must declare an inset accent box-shadow').not.toBeNull();
    const [, spacingToken, colorToken] = activeBoxShadow!;
    expect(Number(resolveToken(spacingScss, spacingToken).replace('px', ''))).toBeGreaterThan(0);
    // That accent colour must clear the WCAG 1.4.11 3:1 floor for a non-text UI
    // indicator against the panel it sits on.
    expect(contrastRatio(resolveToken(colorsScss, colorToken), panelBg)).toBeGreaterThanOrEqual(3);
  });
});

describe('canAccessShopFeature', () => {
  it('is false outside shop context even if the permissions object claims full access', () => {
    expect(canAccessShopFeature(false, false, { listings: 'full' }, 'listings')).toBe(false);
  });

  it('is false while permissions are still pending even if they claim full access', () => {
    expect(canAccessShopFeature(true, true, { listings: 'full' }, 'listings')).toBe(false);
  });

  it('is true only once in shop context, resolved, with real access', () => {
    expect(canAccessShopFeature(true, false, { listings: 'full' }, 'listings')).toBe(true);
  });

  it('is false in shop context, resolved, without access', () => {
    expect(canAccessShopFeature(true, false, { listings: 'none' }, 'listings')).toBe(false);
  });
});

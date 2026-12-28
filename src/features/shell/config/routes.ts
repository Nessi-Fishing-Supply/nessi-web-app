import type { IconType } from 'react-icons';
import {
  HiChatAlt2,
  HiHeart,
  HiHome,
  HiOutlineChatAlt2,
  HiOutlineHeart,
  HiOutlineHome,
  HiOutlineViewGrid,
  HiViewGrid,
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
  label: 'Home' | 'Browse' | 'Messages' | 'Saved';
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
    // A grid, not a magnifier: the search field already owns the magnifier, and two of them in
    // one bar read as two ways to search rather than "search" and "look around".
    icon: HiOutlineViewGrid,
    activeIcon: HiViewGrid,
    // `/shops` (the shops directory) is a way of browsing, like a category; a single shop's
    // page, `/shop/[slug]`, lights no tab.
    isActive: (pathname) =>
      pathname.startsWith('/search') || pathname.startsWith('/category/') || pathname === '/shops',
    auth: 'public',
  },
  {
    id: 'inbox',
    label: 'Messages',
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
  /**
   * The footer's "Got gear that deserves another season? Sell your gear" band. It is a pitch to
   * someone browsing, so it is off wherever the visitor is in the middle of something else — a
   * cart, a checkout, a legal page, the pages that already are the pitch (`/sell`) or its
   * buyer-side twin.
   */
  sellBand: boolean;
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
  sellBand: true,
};

export const DASHBOARD_TITLES: Record<string, string> = {
  '/dashboard': 'Account',
  '/dashboard/messages': 'Messages',
  '/dashboard/watchlist': 'Saved',
  '/dashboard/following': 'Following',
  '/dashboard/notifications': 'Notifications',
  '/dashboard/account': 'Account Settings',
  '/dashboard/account/blocked-members': 'Blocked Members',
  '/dashboard/orders': 'Orders',
  '/dashboard/sales': 'Sales',
  '/dashboard/listings': 'Listings',
  '/dashboard/payouts': 'Payouts',
  '/dashboard/shop/create': 'Create a Shop',
  '/dashboard/shop/settings': 'Shop Settings',
  '/dashboard/shop/roles': 'Roles & Permissions',
};

const NO_SELL_BAND: Partial<ShellConfig> = { sellBand: false };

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
  {
    match: { exact: '/sell' },
    specificity: 100,
    config: NO_SELL_BAND,
    note: 'The page is the sell pitch; the footer band would repeat it directly under it.',
  },
  { match: { exact: '/buying' }, specificity: 100, config: NO_SELL_BAND },
  { match: { exact: '/help' }, specificity: 100, config: NO_SELL_BAND },
  { match: { exact: '/terms' }, specificity: 100, config: NO_SELL_BAND },
  { match: { exact: '/privacy' }, specificity: 100, config: NO_SELL_BAND },
  { match: { prefix: '/member/' }, specificity: 20, config: {} },
  {
    match: { prefix: '/shop/transfer/' },
    specificity: 30,
    config: MINIMAL_FLOW,
    note: 'Linear ownership-transfer flow: logo link only, no pill. Exit = the flow itself.',
  },
  { match: { prefix: '/shop/' }, specificity: 20, config: {} },
  { match: { exact: '/shops' }, specificity: 100, config: { activeTab: 'browse' } },
  {
    match: { prefix: '/listing/' },
    specificity: 20,
    config: { bottomBar: false, backHref: '/search', backLabel: 'Back to Browse' },
    note: 'The listing page carries its own sticky buy bar; a tab bar under it stacked three layers of chrome on the fold. Below lg the top bar offers a Back to Browse link beside the logo, and keeps the cart and account; Sell stays in the footer and the account hub.',
  },
  {
    match: { exact: '/cart' },
    specificity: 100,
    config: {
      ...NO_SELL_BAND,
      bottomBar: false,
      backHref: '/search',
      backLabel: 'Continue Shopping',
    },
    note: 'A focused task page: its sticky Total / Checkout bar sat directly on the tab bar on landing, the same pile-up the listing page had. Below lg the top bar offers Continue Shopping beside the logo (which goes Home) and keeps the cart and account; the bar docks at the viewport bottom over the safe-area inset.',
  },
  {
    match: { prefix: '/checkout' },
    specificity: 20,
    config: { ...MINIMAL_FLOW, ...NO_SELL_BAND },
    note: 'Checkout and its confirmation: logo link only, no pill. The flow owns its bottom bar (total + the next action), and its exits are "Back to Cart" and the confirmation links (DS deviation).',
  },
  {
    match: { exact: '/dashboard' },
    specificity: 100,
    config: { topBar: 'detail', detailTitle: 'Account', backHref: '/', backLabel: 'Back to Home' },
  },
  {
    match: { exact: '/dashboard/messages' },
    specificity: 100,
    config: { activeTab: 'inbox', topBar: 'detail', detailTitle: 'Messages' },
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
    config: { topBar: 'detail', detailTitle: 'Account Settings' },
  },
  {
    match: { exact: '/dashboard/account/blocked-members' },
    specificity: 100,
    config: {
      topBar: 'detail',
      detailTitle: 'Blocked Members',
      backHref: '/dashboard/account',
      backLabel: 'Back to Account Settings',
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

/**
 * Does this route get the site footer?
 *
 * Derived from the top bar rather than carried as a per-row flag, because the two answer the same
 * question. The footer is public wayfinding — categories, the sell pitch, the legal links — and it
 * belongs to exactly the surfaces that wear the brand bar. A dashboard page carries a back-titled
 * `detail` bar because it is a private account surface; a wizard carries no bar at all because it
 * owns its own exits; an auth or invite flow carries `minimal` because everything but the flow is
 * a distraction. None of those wants a wall of links under it.
 *
 * A separate `footer` field on every row would say the same thing in twenty places and drift the
 * first time someone added a route and set only one of them.
 */
export function hasFooter(config: ShellConfig): boolean {
  return config.topBar === 'brand';
}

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
    config.backLabel ??= 'Back to Account';
  }
  return config;
}

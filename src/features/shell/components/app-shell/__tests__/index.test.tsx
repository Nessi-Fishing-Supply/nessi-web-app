/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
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
  // Stands in for the real icon-toggle + collapsible-row component: a search
  // landmark that is always exposed, with the toggle button composition tests
  // below look for.
  default: () => (
    <form role="search" aria-label="Site Search" data-testid="site-search">
      <button type="button" aria-label="Search">
        Search
      </button>
    </form>
  ),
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

function renderShell(children: ReactNode = <p>Page</p>, footer?: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AppShell footer={footer}>{children}</AppShell>
    </QueryClientProvider>,
  );
}

// A stand-in for the real SiteFooter: this test is about whether the slot renders, and on which
// routes — the footer's own contents have their own test.
const footerSlot = <footer data-testid="site-footer">Footer</footer>;

// PrimaryNav (lg+) and BottomTabBar (below lg) are both real, unmocked, and both carry
// aria-label="Primary" — CSS-toggled per breakpoint so exactly one is exposed at a time (see
// primary-nav.module.scss / bottom-tab-bar.module.scss). `getByRole('navigation')` is therefore
// ambiguous in this jsdom-less test env (no real stylesheet is loaded); target the bottom bar by
// its own `data-shell-bottom-bar` marker instead, exactly like the two overlay tests below do.
const bottomBar = () => document.querySelector('[data-shell-bottom-bar]') as HTMLElement;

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
  // Query-aware on purpose: useKeyboardOpen only treats a focus event as raising an on-screen
  // keyboard when (pointer: coarse) matches — a blanket `matches: false` stub would make the
  // fireEvent-driven keyboard test below silently no-op (this broke a test in step 6).
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('pointer: coarse'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('AppShell', () => {
  it('renders the single main landmark with the skip target id and tabIndex -1', () => {
    renderShell();
    const mains = document.querySelectorAll('main');
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute('id', MAIN_CONTENT_ID);
    expect(mains[0]).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('link', { name: 'Skip to Content' })).toHaveAttribute(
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
    expect(screen.getByRole('link', { name: 'Back to Account' })).toHaveAttribute(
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
    expect(screen.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/');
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

  // Drives the real useKeyboardOpen() subscription through an actual visualViewport resize,
  // so this fails if BottomTabBar's `hidden` prop stops reading the hook. A plain
  // useShellStore.setState({ keyboardOpen: true }) would not — that store value is only a
  // mirror the hook writes back through AppShell's effect, so setting it proves nothing.
  it('hides the bottom bar when the viewport actually collapses, keeping body.hasBottomBar', () => {
    const listeners = new Set<() => void>();
    const vv = {
      height: 800,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    };
    Object.defineProperty(window, 'visualViewport', {
      value: vv,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'innerHeight', {
      value: 800,
      configurable: true,
      writable: true,
    });

    renderShell(<input type="text" aria-label="Note" />);
    expect(bottomBar()).not.toHaveAttribute('hidden');

    // Focus alone must NOT hide it — the owner reported that twice, on desktop and mobile.
    act(() => {
      fireEvent.focusIn(screen.getByLabelText('Note'));
    });
    expect(bottomBar()).not.toHaveAttribute('hidden');

    // A real keyboard covering the bottom does hide it.
    act(() => {
      vv.height = 400;
      listeners.forEach((fn) => fn());
    });
    expect(bottomBar()).toHaveAttribute('hidden');
    expect(document.body.classList.contains(BODY_CLASS_BOTTOM_BAR)).toBe(true);
    expect(useShellStore.getState().keyboardOpen).toBe(true);

    act(() => {
      vv.height = 800;
      listeners.forEach((fn) => fn());
    });
    expect(bottomBar()).not.toHaveAttribute('hidden');
    expect(useShellStore.getState().keyboardOpen).toBe(false);
  });

  it('marks the bottom bar inert while a shell overlay is open', () => {
    useShellStore.setState({ searchOverlayOpen: true });
    renderShell();
    expect(document.querySelector('[data-shell-bottom-bar]')).toHaveAttribute('inert');
  });

  it('renders the footer slot after main on a public surface', () => {
    nav.pathname = '/';
    renderShell(<p>Page</p>, footerSlot);
    const main = document.getElementById(MAIN_CONTENT_ID) as HTMLElement;
    const footer = screen.getByTestId('site-footer');
    expect(main.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The footer is then the last in-flow element, so it — not <main> — owns the bottom-bar
    // clearance. This flag is what hands the inset over in app-shell.module.scss.
    expect(main).toHaveAttribute('data-footer', 'true');
  });

  it('withholds the footer from a private account surface', () => {
    nav.pathname = '/dashboard/orders';
    renderShell(<p>Page</p>, footerSlot);
    expect(screen.queryByTestId('site-footer')).not.toBeInTheDocument();
    expect(document.getElementById(MAIN_CONTENT_ID)).not.toHaveAttribute('data-footer');
  });

  it('renders no footer when the layout passes none', () => {
    nav.pathname = '/';
    renderShell();
    expect(document.querySelector('footer')).toBeNull();
  });
});
